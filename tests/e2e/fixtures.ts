/** Comptes de test créés par `tests/e2e/seed-e2e.ts` (une adresse par rôle, domaine réservé `.test`). */
export const E2E_PASSWORD = process.env.E2E_PASSWORD ?? 'Afrinex-e2e-2026!';

export const accounts = {
  admin: { email: 'admin@e2e.afrinex.test', role: 'ADMIN' },
  editor: { email: 'editor@e2e.afrinex.test', role: 'EDITOR' },
  designer: { email: 'designer@e2e.afrinex.test', role: 'DESIGNER' },
} as const;

export type RoleKey = keyof typeof accounts;
export const roles = Object.keys(accounts) as RoleKey[];
export const storageOf = (role: RoleKey) => `tests/e2e/.auth/${role}.json`;
