'use server';
import { draftMode, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cmsRoutes } from '@/config/routes';
import { audit } from '@/server/audit';
import { auth } from '@/server/auth/auth';
import { getCmsSession } from '@/server/auth/guards';
import { db } from '@/server/db';

/**
 * US-013 : déconnexion. La session est supprimée en base (pas seulement le cookie),
 * puis redirection vers la connexion. `no-store` (proxy) empêche le retour arrière.
 */
export async function signOutAction(): Promise<void> {
  const session = await getCmsSession();
  const h = await headers();
  await auth.api.signOut({ headers: h }).catch(() => undefined);
  // US-130 CA4 : la prévisualisation ne survit pas à la déconnexion.
  (await draftMode()).disable();
  if (session) {
    await audit(db, { userId: session.user.id, action: 'LOGOUT', entityType: 'User', entityId: session.user.id }).catch(() => undefined);
  }
  redirect(cmsRoutes.login);
}
