import { createAccessControl } from 'better-auth/plugins/access';
import { adminAc, defaultStatements } from 'better-auth/plugins/admin/access';

/** Politique d'authentification (architecture §9.1, US-010 → US-016). Partagée client / serveur. */
export const PASSWORD_MIN = 12;
export const SESSION_MAX_AGE_S = 7 * 24 * 60 * 60; // 7 j glissants
export const ADMIN_SESSION_MAX_AGE_S = 12 * 60 * 60; // 12 h pour ADMIN
export const TRUST_DEVICE_S = 30 * 24 * 60 * 60; // appareil de confiance 30 j
export const LOGIN_LOCK = { max: 5, windowS: 15 * 60 } as const; // 5 échecs / 15 min
export const RESEND_DELAY_S = 60; // bouton « Renvoyer » (US-014 CA4)

/** R2 / US-012 : la 2FA est obligatoire pour ces rôles, proposée aux autres (source de la matrice US-026). */
export const isTwoFactorRequired = (role: string): boolean => role === 'ADMIN';

/**
 * Rôles pour le plugin `admin` de Better Auth. Seul ADMIN détient les droits de gestion des
 * comptes (bannir, révoquer, changer de rôle) ; les droits métier restent dans config/permissions.ts.
 */
export const ac = createAccessControl(defaultStatements);
export const authRoles = {
  ADMIN: adminAc,
  EDITOR: ac.newRole({ user: [], session: [] }),
  DESIGNER: ac.newRole({ user: [], session: [] }),
};

/** Score de robustesse 0–4 pour la jauge (US-015 CA1) — indicatif, la règle bloquante reste la longueur. */
export function passwordStrength(password: string): 0 | 1 | 2 | 3 | 4 {
  if (password.length < PASSWORD_MIN) return password.length ? 1 : 0;
  let score = 1;
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;
  if (classes >= 3) score++;
  if (password.length >= 16) score++;
  if (classes === 4 && password.length >= 14) score++;
  return Math.min(score, 4) as 0 | 1 | 2 | 3 | 4;
}
