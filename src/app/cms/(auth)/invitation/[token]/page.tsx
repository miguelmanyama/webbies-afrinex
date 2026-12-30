import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AcceptInviteForm, InvitationExpired } from '@/features/users/components/AcceptInviteForm';
import { findUsableInvitation } from '@/features/users/queries';
import { FormFallback } from '../../form-fallback';

export const metadata: Metadata = { title: 'Invitation', robots: { index: false } };

/** US-022 : le jeton n'est jamais validé côté client ; l'email et le rôle viennent de l'invitation. */
async function InvitationGate({ params }: { params: PageProps<'/cms/invitation/[token]'>['params'] }) {
  const { token } = await params;
  const invitation = await findUsableInvitation(token);
  if (!invitation) return <InvitationExpired />;
  return <AcceptInviteForm token={token} email={invitation.email} role={invitation.role} />;
}

export default function InvitationPage({ params }: PageProps<'/cms/invitation/[token]'>) {
  return (
    <Suspense fallback={<FormFallback />}>
      <InvitationGate params={params} />
    </Suspense>
  );
}
