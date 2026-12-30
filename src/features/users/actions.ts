'use server';
import { generateId } from 'better-auth';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { roleLabels, type Role } from '@/config/permissions';
import { cmsRoutes } from '@/config/routes';
import { fail, ok, type ActionResult } from '@/core/action-result';
import { env } from '@/core/env';
import { Conflict, NotFound } from '@/core/errors';
import { audit } from '@/server/audit';
import { auth } from '@/server/auth/auth';
import { assertCan } from '@/server/auth/guards';
import { db, type DbClient } from '@/server/db';
import { sendMail } from '@/server/mail/mailer';
import { invitationEmail } from '@/server/mail/templates';
import { usersCopy } from './copy';
import { isInvitationUsable, removesLastAdmin } from './rules';
import { acceptSchema, changeRoleSchema, INVITATION_TTL_MS, invitationIdSchema, inviteSchema, userIdSchema } from './schema';
import { createInvitationToken, hashInvitationToken } from './token';

/**
 * Gestion des comptes (US-020 → US-025, R3, R18). Chaque action d'administration commence par
 * `assertCan('users')` (refus sans aucune écriture, US-025 CA3) et écrit le journal d'activité.
 */

const invitationUrl = (token: string) => `${env.BETTER_AUTH_URL.replace(/\/+$/, '')}${cmsRoutes.invitation(token)}`;

/** Envoie l'email d'invitation ; un échec SMTP n'annule pas l'invitation (« Renvoyer » reste possible). */
async function sendInvitation(input: { email: string; role: Role; token: string; expiresAt: Date; inviterName: string }) {
  const mail = invitationEmail({
    inviterName: input.inviterName,
    roleLabel: roleLabels[input.role],
    url: invitationUrl(input.token),
    expiresAt: input.expiresAt,
  });
  const result = await sendMail({ to: input.email, ...mail });
  if (!result.ok) console.error(`[users] invitation ${input.email} non envoyée : ${result.error}`);
  return result.ok;
}

const countActiveAdmins = (client: DbClient) => client.user.count({ where: { role: 'ADMIN', banned: false } });

// ── US-021 : inviter ────────────────────────────────────────────

export async function inviteUser(raw: unknown): Promise<ActionResult<{ mailSent: boolean }>> {
  try {
    const { user: inviter } = await assertCan('users');
    const { email, role } = inviteSchema.parse(raw);

    const existing = await db.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } }, select: { banned: true } });
    if (existing) {
      throw new Conflict(existing.banned ? usersCopy.emailTakenDeactivated : usersCopy.emailTaken, { field: 'email' });
    }

    const { token, tokenHash } = createInvitationToken();
    const expiresAt = new Date(Date.now() + INVITATION_TTL_MS);
    await db.$transaction(async (tx) => {
      // Une seule invitation valable par email : les liens précédents cessent de fonctionner.
      await tx.invitation.deleteMany({ where: { email: { equals: email, mode: 'insensitive' }, acceptedAt: null } });
      const created = await tx.invitation.create({ data: { email, role, tokenHash, expiresAt, invitedById: inviter.id } });
      await audit(tx, { userId: inviter.id, action: 'USER_INVITE', entityType: 'Invitation', entityId: created.id, meta: { email, role } });
    });

    const mailSent = await sendInvitation({ email, role, token, expiresAt, inviterName: inviter.name });
    revalidatePath(cmsRoutes.users);
    return ok({ mailSent });
  } catch (error) {
    return fail(error);
  }
}

/** US-021 CA4 : nouveau lien, l'ancien est invalidé (empreinte remplacée), délai de 72 h relancé. */
export async function resendInvitation(raw: unknown): Promise<ActionResult<{ mailSent: boolean }>> {
  try {
    const { user: inviter } = await assertCan('users');
    const { invitationId } = invitationIdSchema.parse(raw);

    const { token, tokenHash } = createInvitationToken();
    const expiresAt = new Date(Date.now() + INVITATION_TTL_MS);
    const invitation = await db.$transaction(async (tx) => {
      const inv = await tx.invitation.findUnique({ where: { id: invitationId } });
      if (!inv || inv.acceptedAt) throw new NotFound(usersCopy.invitationNotFound);
      const updated = await tx.invitation.update({ where: { id: inv.id }, data: { tokenHash, expiresAt, invitedById: inviter.id } });
      await audit(tx, {
        userId: inviter.id,
        action: 'USER_INVITE',
        entityType: 'Invitation',
        entityId: inv.id,
        meta: { email: inv.email, role: inv.role, resend: true },
      });
      return updated;
    });

    const mailSent = await sendInvitation({ email: invitation.email, role: invitation.role, token, expiresAt, inviterName: inviter.name });
    revalidatePath(cmsRoutes.users);
    return ok({ mailSent });
  } catch (error) {
    return fail(error);
  }
}

// ── US-022 : accepter (action publique, protégée par le jeton) ──

/**
 * Crée le compte avec le rôle fixé par l'invitation (jamais lu depuis le formulaire, CA5), dans une
 * transaction qui consomme l'invitation : un lien ne sert qu'une fois, même en cas de double envoi.
 * Puis ouvre la session et dirige vers la 2FA (obligatoire pour ADMIN, proposée sinon — CA3).
 */
export async function acceptInvitation(raw: unknown): Promise<ActionResult<never>> {
  let email: string;
  let password: string;
  try {
    const input = acceptSchema.parse(raw);
    password = input.password;
    const tokenHash = hashInvitationToken(input.token);

    const inv = await db.invitation.findUnique({ where: { tokenHash } });
    if (!inv || !isInvitationUsable(inv, Date.now())) throw new Conflict(usersCopy.expired, { expired: true });
    email = inv.email.toLowerCase();

    const ctx = await auth.$context;
    const hash = await ctx.password.hash(password);

    await db.$transaction(async (tx) => {
      const consumed = await tx.invitation.updateMany({
        where: { id: inv.id, acceptedAt: null, expiresAt: { gt: new Date() } },
        data: { acceptedAt: new Date() },
      });
      if (consumed.count !== 1) throw new Conflict(usersCopy.expired, { expired: true });
      const taken = await tx.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } }, select: { id: true } });
      if (taken) throw new Conflict(usersCopy.emailTaken);

      const userId = generateId();
      await tx.user.create({
        data: {
          id: userId,
          name: input.name,
          email,
          emailVerified: true, // l'adresse est prouvée par la réception du lien
          role: inv.role,
          accounts: { create: { id: generateId(), accountId: userId, providerId: 'credential', password: hash } },
        },
      });
      await audit(tx, { userId, action: 'USER_ACCEPT', entityType: 'User', entityId: userId, meta: { invitationId: inv.id, role: inv.role } });
    });
  } catch (error) {
    return fail(error);
  }

  // Connexion immédiate (cookie posé par le plugin nextCookies). En cas d'échec, l'écran de connexion prend le relais.
  try {
    await auth.api.signInEmail({ body: { email, password }, headers: await headers() });
  } catch (error) {
    console.error('[users] connexion après acceptation impossible', error);
    redirect(cmsRoutes.login);
  }
  redirect(cmsRoutes.setup2fa);
}

// ── US-023 : changer le rôle ────────────────────────────────────

export async function changeRole(raw: unknown): Promise<ActionResult> {
  try {
    const { user: actor } = await assertCan('users');
    const { userId, role } = changeRoleSchema.parse(raw);
    if (userId === actor.id) throw new Conflict(usersCopy.notYourself);

    await db.$transaction(
      async (tx) => {
        const target = await tx.user.findUnique({ where: { id: userId }, select: { role: true, banned: true } });
        if (!target) throw new NotFound(usersCopy.userNotFound);
        if (target.role === role) return;
        if (removesLastAdmin(target, { ...target, role }, await countActiveAdmins(tx))) throw new Conflict(usersCopy.lastAdmin);

        await tx.user.update({ where: { id: userId }, data: { role } });
        // Promotion ADMIN : nouvelle connexion exigée → plafond 12 h et 2FA imposée (CA3, R2).
        if (role === 'ADMIN') await tx.session.deleteMany({ where: { userId } });
        await audit(tx, { userId: actor.id, action: 'USER_ROLE', entityType: 'User', entityId: userId, meta: { from: target.role, to: role } });
      },
      { isolationLevel: 'Serializable' },
    );

    revalidatePath(cmsRoutes.users);
    return ok();
  } catch (error) {
    return fail(error);
  }
}

// ── US-024 : désactiver / réactiver ─────────────────────────────

export async function deactivateUser(raw: unknown): Promise<ActionResult> {
  try {
    const { user: actor } = await assertCan('users');
    const { userId } = userIdSchema.parse(raw);
    if (userId === actor.id) throw new Conflict(usersCopy.notYourself);

    await db.$transaction(
      async (tx) => {
        const target = await tx.user.findUnique({ where: { id: userId }, select: { role: true, banned: true, email: true } });
        if (!target) throw new NotFound(usersCopy.userNotFound);
        if (target.banned) return;
        if (removesLastAdmin(target, { ...target, banned: true }, await countActiveAdmins(tx))) throw new Conflict(usersCopy.lastAdmin);

        // `banned` : refus à la connexion par le plugin admin ; sessions supprimées = déconnexion immédiate (CA2).
        await tx.user.update({ where: { id: userId }, data: { banned: true, banReason: 'Désactivé par un administrateur', banExpires: null } });
        await tx.session.deleteMany({ where: { userId } });
        await audit(tx, { userId: actor.id, action: 'USER_DEACTIVATE', entityType: 'User', entityId: userId, meta: { email: target.email } });
      },
      { isolationLevel: 'Serializable' },
    );

    revalidatePath(cmsRoutes.users);
    return ok();
  } catch (error) {
    return fail(error);
  }
}

export async function reactivateUser(raw: unknown): Promise<ActionResult> {
  try {
    const { user: actor } = await assertCan('users');
    const { userId } = userIdSchema.parse(raw);

    await db.$transaction(async (tx) => {
      const target = await tx.user.findUnique({ where: { id: userId }, select: { banned: true, email: true } });
      if (!target) throw new NotFound(usersCopy.userNotFound);
      if (!target.banned) return;
      await tx.user.update({ where: { id: userId }, data: { banned: false, banReason: null, banExpires: null } });
      await audit(tx, { userId: actor.id, action: 'USER_REACTIVATE', entityType: 'User', entityId: userId, meta: { email: target.email } });
    });

    revalidatePath(cmsRoutes.users);
    return ok();
  } catch (error) {
    return fail(error);
  }
}
