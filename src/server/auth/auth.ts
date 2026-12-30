import 'server-only';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { APIError, createAuthMiddleware, getSessionFromCtx, isAPIError } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { admin, haveIBeenPwned, twoFactor } from 'better-auth/plugins';
import { env } from '@/core/env';
import { site } from '@/config/site';
import { audit } from '@/server/audit';
import { db } from '@/server/db';
import { sendMail } from '@/server/mail/mailer';
import { resetPasswordEmail } from '@/server/mail/templates';
import { hitRateLimit, prismaRateLimitStore } from '@/server/rate-limit';
import { ac, ADMIN_SESSION_MAX_AGE_S, authRoles, LOGIN_LOCK, PASSWORD_MIN, SESSION_MAX_AGE_S, TRUST_DEVICE_S } from '@/config/auth';
import { authCopy } from '@/features/auth/copy';

/**
 * Configuration Better Auth (architecture §9.1).
 * - Comptes par invitation uniquement (`disableSignUp`), mot de passe ≥ 12 caractères.
 * - 2FA TOTP + 10 codes de secours, appareil de confiance 30 j ; obligatoire pour ADMIN (guards.ts).
 * - Limitation en base (serverless) : 5 / 15 min sur connexion et 2FA (par IP), 3 / h sur la réinitialisation ;
 *   plus un verrou par compte (5 échecs / 15 min) via les hooks ci-dessous (US-010 CA4).
 * - Sessions : 7 j glissants ; 12 h au plus pour un administrateur.
 */
const loginKey = (email: string) => `login:${email.trim().toLowerCase()}`;

export const auth = betterAuth({
  appName: site.name,
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: prismaAdapter(db, { provider: 'postgresql' }),

  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: PASSWORD_MIN,
    maxPasswordLength: 128,
    resetPasswordTokenExpiresIn: 30 * 60, // US-014 CA3
    revokeSessionsOnPasswordReset: true, // US-015 CA5
    sendResetPassword: async ({ user, url }) => {
      const mail = resetPasswordEmail({ name: user.name, url });
      // Ne pas attendre l'envoi : temps de réponse identique que le compte existe ou non (US-014 CA2).
      void sendMail({ to: user.email, ...mail });
    },
  },

  session: {
    expiresIn: SESSION_MAX_AGE_S,
    updateAge: 24 * 60 * 60,
  },

  rateLimit: {
    enabled: env.NODE_ENV !== 'test',
    storage: 'database',
    window: 60,
    max: 100,
    customRules: {
      '/sign-in/email': { window: LOGIN_LOCK.windowS, max: LOGIN_LOCK.max },
      '/two-factor/verify-totp': { window: LOGIN_LOCK.windowS, max: LOGIN_LOCK.max },
      '/two-factor/verify-backup-code': { window: LOGIN_LOCK.windowS, max: LOGIN_LOCK.max },
      '/request-password-reset': { window: 60 * 60, max: 3 },
    },
  },

  advanced: {
    cookiePrefix: 'afx',
    ipAddress: { ipAddressHeaders: ['x-forwarded-for'] },
  },

  databaseHooks: {
    session: {
      create: {
        // Session ADMIN plafonnée à 12 h (le garde vérifie aussi l'âge absolu).
        before: async (session) => {
          const user = await db.user.findUnique({ where: { id: session.userId }, select: { role: true } });
          if (user?.role !== 'ADMIN') return;
          const cap = new Date(Date.now() + ADMIN_SESSION_MAX_AGE_S * 1000);
          if (new Date(session.expiresAt) > cap) return { data: { ...session, expiresAt: cap } };
        },
        after: async (session) => {
          await audit(db, { userId: session.userId, action: 'LOGIN', entityType: 'User', entityId: session.userId }).catch(
            (e: unknown) => console.error('[audit] LOGIN', e),
          );
        },
      },
    },
  },

  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      // US-010 CA4 : verrou par compte, en plus de la limite par IP.
      if (ctx.path === '/sign-in/email') {
        const email = typeof ctx.body?.email === 'string' ? ctx.body.email : '';
        if (!email) return;
        const store = await prismaRateLimitStore();
        const since = new Date(Date.now() - LOGIN_LOCK.windowS * 1000);
        if ((await store.countSince(loginKey(email), since)) >= LOGIN_LOCK.max) {
          throw new APIError('TOO_MANY_REQUESTS', { message: authCopy.locked });
        }
      }
      // US-012 CA2 : un administrateur ne peut pas désactiver sa 2FA.
      if (ctx.path === '/two-factor/disable') {
        const session = await getSessionFromCtx(ctx);
        if ((session?.user as { role?: string } | undefined)?.role === 'ADMIN') {
          throw new APIError('FORBIDDEN', { message: authCopy.adminCannotDisable2fa });
        }
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== '/sign-in/email') return;
      const email = typeof ctx.body?.email === 'string' ? ctx.body.email : '';
      if (!email) return;
      const returned = ctx.context.returned;
      const store = await prismaRateLimitStore();
      if (isAPIError(returned) && returned.statusCode === 401) {
        await hitRateLimit(store, { key: loginKey(email), limit: Number.MAX_SAFE_INTEGER, windowMs: LOGIN_LOCK.windowS * 1000 });
      } else if (!isAPIError(returned)) {
        await store.purgeBefore(loginKey(email), new Date()); // succès : compteur remis à zéro
      }
    }),
  },

  plugins: [
    twoFactor({
      issuer: 'Afrinex CMS',
      backupCodeOptions: { amount: 10, length: 10 },
      trustDeviceMaxAge: TRUST_DEVICE_S,
      accountLockout: { enabled: true, maxFailedAttempts: LOGIN_LOCK.max, durationSeconds: LOGIN_LOCK.windowS },
    }),
    admin({
      ac,
      roles: authRoles,
      defaultRole: 'EDITOR',
      adminRoles: ['ADMIN'],
      bannedUserMessage: authCopy.deactivated,
    }),
    // Vérification k-anonyme des mots de passe connus (seuls 5 caractères du SHA-1 sortent).
    // Désactivée hors production : le service externe n'est pas joignable en CI.
    haveIBeenPwned({ enabled: env.NODE_ENV === 'production', customPasswordCompromisedMessage: authCopy.passwordCompromised }),
    nextCookies(), // doit rester le dernier plugin
  ],
});

export type AuthSession = typeof auth.$Infer.Session;
