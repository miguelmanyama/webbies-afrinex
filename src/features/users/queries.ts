import 'server-only';
import type { Role } from '@/config/permissions';
import { db } from '@/server/db';
import { isInvitationUsable, type UserStatus } from './rules';
import { invitationTokenSchema } from './schema';
import { hashInvitationToken } from './token';

/** Ligne du tableau « Utilisateurs » (US-020 CA1) : un compte ou une invitation en attente. */
export type UserRow = {
  /** Identifiant du compte, ou de l'invitation pour une ligne `INVITED` / `EXPIRED`. */
  id: string;
  kind: 'user' | 'invitation';
  name: string | null;
  email: string;
  role: Role;
  twoFactorEnabled: boolean;
  /** ISO, `null` = jamais connecté. */
  lastLoginAt: string | null;
  status: UserStatus;
};

/**
 * Comptes + invitations non acceptées (US-020). La dernière connexion vient du journal (`LOGIN`),
 * conservé même après la fin des sessions. Lecture dynamique : à appeler après le contrôle d'accès.
 */
export async function listUsers(): Promise<UserRow[]> {
  const [users, invitations, logins] = await Promise.all([
    db.user.findMany({
      orderBy: [{ banned: 'asc' }, { createdAt: 'asc' }],
      select: { id: true, name: true, email: true, role: true, twoFactorEnabled: true, banned: true },
    }),
    db.invitation.findMany({ where: { acceptedAt: null }, orderBy: { createdAt: 'desc' } }),
    db.auditLog.groupBy({ by: ['userId'], where: { action: 'LOGIN', userId: { not: null } }, _max: { createdAt: true } }),
  ]);

  const lastLogin = new Map(logins.map((l) => [l.userId, l._max.createdAt]));
  const known = new Set(users.map((u) => u.email.toLowerCase()));
  const now = Date.now();

  const rows: UserRow[] = users.map((u) => ({
    id: u.id,
    kind: 'user',
    name: u.name,
    email: u.email,
    role: u.role,
    twoFactorEnabled: u.twoFactorEnabled,
    lastLoginAt: lastLogin.get(u.id)?.toISOString() ?? null,
    status: u.banned ? 'DEACTIVATED' : 'ACTIVE',
  }));

  // Une seule ligne par email (la plus récente), et aucune pour un email qui a déjà un compte.
  const seen = new Set<string>();
  for (const inv of invitations) {
    const email = inv.email.toLowerCase();
    if (known.has(email) || seen.has(email)) continue;
    seen.add(email);
    rows.push({
      id: inv.id,
      kind: 'invitation',
      name: null,
      email: inv.email,
      role: inv.role,
      twoFactorEnabled: false,
      lastLoginAt: null,
      status: isInvitationUsable(inv, now) ? 'INVITED' : 'EXPIRED',
    });
  }
  return rows;
}

/** Invitation encore utilisable pour ce jeton (US-022 CA1, CA4), sinon `null`. */
export async function findUsableInvitation(token: string): Promise<{ id: string; email: string; role: Role } | null> {
  if (!invitationTokenSchema.safeParse(token).success) return null;
  const inv = await db.invitation.findUnique({ where: { tokenHash: hashInvitationToken(token) } });
  if (!inv || !isInvitationUsable(inv, Date.now())) return null;
  return { id: inv.id, email: inv.email, role: inv.role };
}
