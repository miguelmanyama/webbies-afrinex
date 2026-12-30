import type { Role } from '@/config/permissions';

/**
 * Règles pures de la gestion des comptes (testées unitairement).
 * Garde « dernier administrateur » (US-023 CA4, US-024 CA4) : une opération qui retire le dernier
 * administrateur actif est refusée.
 */
export type AccountState = { role: Role; banned: boolean };

/** Vrai si le compte compte parmi les administrateurs actifs. */
export const isActiveAdmin = (u: AccountState): boolean => u.role === 'ADMIN' && !u.banned;

/** Vrai si passer `target` à `next` ferait disparaître le dernier administrateur actif. */
export function removesLastAdmin(target: AccountState, next: AccountState, activeAdminCount: number): boolean {
  return isActiveAdmin(target) && !isActiveAdmin(next) && activeAdminCount <= 1;
}

export type InvitationState = { expiresAt: Date; acceptedAt: Date | null };

/** Une invitation n'est utilisable qu'une fois et pendant 72 h (US-022 CA4). */
export const isInvitationUsable = (inv: InvitationState, now: number): boolean => inv.acceptedAt === null && inv.expiresAt.getTime() > now;

export type UserStatus = 'ACTIVE' | 'INVITED' | 'EXPIRED' | 'DEACTIVATED';
