import { describe, expect, it } from 'vitest';
import { isTwoFactorRequired } from '@/config/auth';
import { groupAccess, permissionGroups, roles } from '@/config/permissions';
import { initials } from '@/core/utils/initials';
import { isInvitationUsable, removesLastAdmin } from './rules';
import { acceptSchema, INVITATION_TTL_MS, inviteSchema } from './schema';
import { createInvitationToken, hashInvitationToken } from './token';

describe('garde « dernier administrateur » (US-023 CA4, US-024 CA4)', () => {
  const admin = { role: 'ADMIN' as const, banned: false };

  it('refuse de rétrograder ou désactiver le dernier administrateur actif', () => {
    expect(removesLastAdmin(admin, { ...admin, role: 'EDITOR' }, 1)).toBe(true);
    expect(removesLastAdmin(admin, { ...admin, banned: true }, 1)).toBe(true);
  });

  it('autorise dès qu’un autre administrateur actif existe', () => {
    expect(removesLastAdmin(admin, { ...admin, role: 'EDITOR' }, 2)).toBe(false);
  });

  it('ne concerne ni les autres rôles, ni un administrateur déjà désactivé', () => {
    expect(removesLastAdmin({ role: 'EDITOR', banned: false }, { role: 'DESIGNER', banned: false }, 1)).toBe(false);
    expect(removesLastAdmin({ role: 'ADMIN', banned: true }, { role: 'EDITOR', banned: true }, 1)).toBe(false);
  });
});

describe('invitation (US-021, US-022)', () => {
  it('valable 72 h, une seule fois', () => {
    const now = Date.UTC(2027, 0, 1);
    const expiresAt = new Date(now + INVITATION_TTL_MS);
    expect(INVITATION_TTL_MS).toBe(72 * 3600 * 1000);
    expect(isInvitationUsable({ expiresAt, acceptedAt: null }, now)).toBe(true);
    expect(isInvitationUsable({ expiresAt, acceptedAt: null }, expiresAt.getTime())).toBe(false);
    expect(isInvitationUsable({ expiresAt, acceptedAt: new Date(now) }, now)).toBe(false);
  });

  it('jeton de 32 octets, seule l’empreinte SHA-256 est stockée', () => {
    const { token, tokenHash } = createInvitationToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashInvitationToken(token)).toBe(tokenHash);
    expect(createInvitationToken().token).not.toBe(token);
  });

  it('email normalisé, rôle parmi les 3 rôles', () => {
    expect(inviteSchema.parse({ email: ' Samuel.Tchoua@Afrinex.cm ', role: 'EDITOR' }).email).toBe('samuel.tchoua@afrinex.cm');
    expect(inviteSchema.safeParse({ email: 'samuel@afrinex.cm', role: 'OWNER' }).success).toBe(false);
  });

  it('acceptation : nom, mot de passe de 12 caractères confirmé, jeton bien formé', () => {
    const token = createInvitationToken().token;
    const ok = { token, name: 'Samuel Tchoua', password: 'un-mot-de-passe-long', confirm: 'un-mot-de-passe-long' };
    expect(acceptSchema.safeParse(ok).success).toBe(true);
    expect(acceptSchema.safeParse({ ...ok, password: 'court', confirm: 'court' }).success).toBe(false);
    expect(acceptSchema.safeParse({ ...ok, confirm: 'autre-mot-de-passe' }).success).toBe(false);
    expect(acceptSchema.safeParse({ ...ok, token: 'abc' }).success).toBe(false);
    // Le rôle n'est jamais lu depuis le formulaire (US-022 CA5).
    expect(acceptSchema.parse({ ...ok, role: 'ADMIN' })).not.toHaveProperty('role');
  });
});

describe('matrice des permissions (US-026)', () => {
  it('générée depuis config/permissions.ts', () => {
    expect(permissionGroups.flatMap((g) => g.domains.map((d) => [g.label, d]))).toMatchSnapshot();
    const grid = roles.map((role) => [role, permissionGroups.map((g) => groupAccess(role, g.domains))]);
    expect(Object.fromEntries(grid)).toEqual({
      ADMIN: ['all', 'all', 'all', 'all', 'all'],
      EDITOR: ['all', 'all', 'all', 'none', 'none'],
      DESIGNER: ['none', 'all', 'none', 'all', 'none'],
    });
  });

  it('2FA obligatoire pour l’administrateur seulement', () => {
    expect(roles.filter(isTwoFactorRequired)).toEqual(['ADMIN']);
  });
});

describe('initials', () => {
  it('avatar', () => {
    expect(initials('Jean Mbarga')).toBe('JM');
    expect(initials('aïcha')).toBe('AÏ');
    expect(initials('  ')).toBe('?');
  });
});
