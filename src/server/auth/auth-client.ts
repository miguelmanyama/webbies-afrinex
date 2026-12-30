'use client';
import { adminClient, twoFactorClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';
import { ac, authRoles } from '@/config/auth';

/**
 * Client Better Auth pour les composants client (formulaires d'authentification).
 * Même origine que l'application : pas de `baseURL` à configurer.
 * Pas d'import `server-only` : ce module est destiné au navigateur.
 */
export const authClient = createAuthClient({
  plugins: [twoFactorClient(), adminClient({ ac, roles: authRoles })],
});
