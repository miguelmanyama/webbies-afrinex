import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { cmsRoutes } from '@/config/routes';
import { TwoFactorSetup } from '@/features/auth/components/TwoFactorSetup';
import { needsTwoFactorSetup, requirePageSession } from '@/server/auth/guards';
import { FormFallback } from '../form-fallback';

export const metadata: Metadata = { title: 'Double authentification' };

/** US-012 : configuration de la 2FA (session requise ; seul écran accessible à un ADMIN sans 2FA). */
async function SetupGate() {
  const { user } = await requirePageSession({ allowTwoFactorSetup: true });
  if (user.twoFactorEnabled) redirect(cmsRoutes.dashboard);
  return <TwoFactorSetup required={needsTwoFactorSetup(user)} />;
}

export default function SetupTwoFactorPage() {
  return (
    <Suspense fallback={<FormFallback />}>
      <SetupGate />
    </Suspense>
  );
}
