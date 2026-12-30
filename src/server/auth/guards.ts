import 'server-only';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { ADMIN_SESSION_MAX_AGE_S, isTwoFactorRequired } from '@/config/auth';
import { can, isRole, type Domain, type Role } from '@/config/permissions';
import { cmsRoutes } from '@/config/routes';
import { Forbidden, Unauthorized } from '@/core/errors';
import { auth } from './auth';

/**
 * Point unique de contrôle d'accès (architecture §2.4, R1, US-016, US-025).
 * - Pages : `requirePageSession()` / `assertCanOrRedirect()` → redirection.
 * - Server Actions : `requireSession()` / `assertCan()` → erreur typée, convertie en ActionResult.
 * Le proxy ne fait qu'un filtre rapide sur la présence du cookie : le vrai contrôle est ici.
 */
export type CmsUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  twoFactorEnabled: boolean;
};

export type CmsSession = { user: CmsUser; sessionId: string; createdAt: Date };

/** En-tête posé par le proxy : chemin demandé, pour revenir à la page après connexion (US-016 CA3). */
export const PATHNAME_HEADER = 'x-afx-pathname';

/** Session courante, lue une fois par requête. `null` si absente, expirée ou invalide. */
export const getCmsSession = cache(async (): Promise<CmsSession | null> => {
  const h = await headers();
  const result = await auth.api.getSession({ headers: h });
  if (!result) return null;

  const { user, session } = result;
  const role = (user as { role?: unknown }).role;
  if (!isRole(role)) return null;

  // R2 : session ADMIN limitée à 12 h depuis la connexion, même si elle a été prolongée.
  const createdAt = new Date(session.createdAt);
  if (role === 'ADMIN' && Date.now() - createdAt.getTime() > ADMIN_SESSION_MAX_AGE_S * 1000) {
    await auth.api.revokeSession({ headers: h, body: { token: session.token } }).catch(() => undefined);
    return null;
  }

  return {
    sessionId: session.id,
    createdAt,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role,
      twoFactorEnabled: Boolean((user as { twoFactorEnabled?: boolean | null }).twoFactorEnabled),
    },
  };
});

/** ADMIN sans 2FA : n'a accès qu'à l'écran de configuration (US-012 CA1). */
export const needsTwoFactorSetup = (user: CmsUser): boolean => isTwoFactorRequired(user.role) && !user.twoFactorEnabled;

// ── Server Actions ──────────────────────────────────────────────

export async function requireSession(): Promise<CmsSession> {
  const session = await getCmsSession();
  if (!session) throw new Unauthorized('Non authentifié'); // US-016 CA2
  if (needsTwoFactorSetup(session.user)) throw new Forbidden(undefined, 'Configurez la double authentification pour continuer');
  return session;
}

export async function assertCan(domain: Domain): Promise<CmsSession> {
  const session = await requireSession();
  if (!can(session.user.role, domain)) throw new Forbidden(domain);
  return session;
}

// ── Pages ───────────────────────────────────────────────────────

async function loginUrl(): Promise<string> {
  const pathname = (await headers()).get(PATHNAME_HEADER);
  const next = pathname && pathname.startsWith('/cms') && !pathname.startsWith(cmsRoutes.login) ? pathname : null;
  return next ? `${cmsRoutes.login}?next=${encodeURIComponent(next)}` : cmsRoutes.login;
}

export async function requirePageSession(opts: { allowTwoFactorSetup?: boolean } = {}): Promise<CmsSession> {
  const session = await getCmsSession();
  if (!session) redirect(await loginUrl());
  if (!opts.allowTwoFactorSetup && needsTwoFactorSetup(session.user)) redirect(cmsRoutes.setup2fa);
  return session;
}

export async function assertCanOrRedirect(domain: Domain): Promise<CmsSession> {
  const session = await requirePageSession();
  if (!can(session.user.role, domain)) redirect(cmsRoutes.forbidden);
  return session;
}
