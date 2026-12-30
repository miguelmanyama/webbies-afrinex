import type { Metadata } from 'next';
import { AfxPageHeader } from '@/components/cms/AfxPageHeader';
import { InviteDialog } from '@/features/users/components/InviteDialog';
import { PermissionMatrix } from '@/features/users/components/PermissionMatrix';
import { UserTable } from '@/features/users/components/UserTable';
import { usersCopy } from '@/features/users/copy';
import { listUsers } from '@/features/users/queries';
import { assertCanOrRedirect } from '@/server/auth/guards';

export const metadata: Metadata = { title: 'Utilisateurs et rôles' };

/** Page CMS #18 — Utilisateurs et rôles (US-020 → US-026), réservée à l'administrateur (R3). */
export default async function UsersPage() {
  const { user } = await assertCanOrRedirect('users');
  const rows = await listUsers();
  return (
    <div className="flex flex-col gap-10">
      <AfxPageHeader eyebrow="Administration" title={usersCopy.title} description={usersCopy.description} actions={<InviteDialog />} />
      <UserTable rows={rows} currentUserId={user.id} />
      <PermissionMatrix />
    </div>
  );
}
