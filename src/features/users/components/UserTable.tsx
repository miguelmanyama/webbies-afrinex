'use client';
import { MoreHorizontal, ShieldCheck } from 'lucide-react';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { AfxConfirmDialog } from '@/components/cms/AfxConfirmDialog';
import { AfxDataTable, type AfxColumnDef } from '@/components/cms/AfxDataTable';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { isRole, roleLabels, roles, type Role } from '@/config/permissions';
import { cn } from '@/core/utils/cn';
import { formatDateTime } from '@/core/utils/dates';
import { initials } from '@/core/utils/initials';
import { changeRole, deactivateUser, reactivateUser, resendInvitation } from '../actions';
import { usersCopy } from '../copy';
import type { UserRow } from '../queries';
import type { UserStatus } from '../rules';

const roleTone: Record<Role, string> = {
  ADMIN: 'border-primary/40 bg-primary/10 text-primary',
  DESIGNER: 'border-success/40 bg-success/10 text-success',
  EDITOR: 'border-accent-text/40 bg-accent-text/10 text-accent-text',
};

const statusTone: Record<UserStatus, string> = {
  ACTIVE: 'border-success/30 text-success',
  INVITED: 'border-border-strong text-muted-foreground',
  EXPIRED: 'border-warning/40 text-warning',
  DEACTIVATED: 'border-destructive/30 text-destructive',
};

const pill = 'inline-flex h-6 items-center rounded-full border px-2.5 text-xs font-medium whitespace-nowrap';

function RoleBadge({ role }: { role: Role }) {
  return <span className={cn(pill, roleTone[role])}>{roleLabels[role]}</span>;
}

/** Résultat d'action → toast ; renvoie `true` si l'action a réussi. */
function report(result: { ok: true } | { ok: false; error: { message: string } }, success: string): boolean {
  if (result.ok) toast.success(success);
  else toast.error(result.error.message);
  return result.ok;
}

function RowActions({ row, currentUserId }: { row: UserRow; currentUserId: string }) {
  const [pending, startTransition] = useTransition();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const label = row.name ?? row.email;

  if (row.kind === 'invitation') {
    return (
      <Button
        variant="link"
        size="xs"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await resendInvitation({ invitationId: row.id });
            if (result.ok && !result.data.mailSent) toast.warning(usersCopy.mailFailed);
            else report(result, usersCopy.resent(row.email));
          })
        }
      >
        {usersCopy.resend}
      </Button>
    );
  }

  // Son propre compte ne se gère pas d'ici (aucun risque de se retirer ses droits par erreur).
  if (row.id === currentUserId) return null;

  const deactivated = row.status === 'DEACTIVATED';
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={usersCopy.rowMenu(label)} disabled={pending}>
            <MoreHorizontal aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>{usersCopy.changeRole}</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={row.role}
            onValueChange={(value) => {
              if (!isRole(value) || value === row.role) return;
              startTransition(async () => {
                report(await changeRole({ userId: row.id, role: value }), usersCopy.roleChanged(label, roleLabels[value]));
              });
            }}
          >
            {roles.map((role) => (
              <DropdownMenuRadioItem key={role} value={role}>
                {roleLabels[role]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          {deactivated ? (
            <DropdownMenuItem
              onSelect={() =>
                startTransition(async () => {
                  report(await reactivateUser({ userId: row.id }), usersCopy.reactivated(label));
                })
              }
            >
              {usersCopy.reactivate}
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem variant="destructive" onSelect={() => setConfirmOpen(true)}>
              {usersCopy.deactivate}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* US-024 CA1 : confirmation nominative. */}
      <AfxConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        tone="destructive"
        title={usersCopy.deactivateTitle(label)}
        description={usersCopy.deactivateText}
        confirmText={label}
        confirmLabel={usersCopy.deactivate}
        onConfirm={async () => report(await deactivateUser({ userId: row.id }), usersCopy.deactivated(label))}
      />
    </>
  );
}

function columns(currentUserId: string): AfxColumnDef<UserRow>[] {
  return [
    {
      id: 'user',
      header: usersCopy.colUser,
      accessorFn: (row) => `${row.name ?? ''} ${row.email}`,
      cell: ({ row: { original: u } }) => (
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-3 font-mono text-[11px] text-foreground"
          >
            {initials(u.name ?? u.email)}
          </span>
          <div className="min-w-0">
            <div className="truncate font-semibold text-foreground">
              {u.name ?? u.email}
              {u.id === currentUserId && <span className="ml-1.5 font-normal text-muted-foreground">({usersCopy.you})</span>}
            </div>
            {u.name && <div className="truncate text-xs text-muted-foreground">{u.email}</div>}
          </div>
        </div>
      ),
    },
    { id: 'role', header: usersCopy.colRole, accessorFn: (row) => roleLabels[row.role], cell: ({ row }) => <RoleBadge role={row.original.role} /> },
    {
      id: 'twoFactor',
      header: usersCopy.col2fa,
      accessorFn: (row) => (row.twoFactorEnabled ? 1 : 0),
      enableGlobalFilter: false,
      cell: ({ row }) =>
        row.original.kind === 'invitation' ? (
          <span className="text-muted-foreground">—</span>
        ) : row.original.twoFactorEnabled ? (
          <span className="inline-flex items-center gap-1.5 text-success">
            <ShieldCheck className="size-4" aria-hidden /> {usersCopy.twoFactorOn}
          </span>
        ) : (
          <span className="text-muted-foreground">{usersCopy.twoFactorOff}</span>
        ),
    },
    {
      id: 'lastLogin',
      header: usersCopy.colLastLogin,
      accessorFn: (row) => row.lastLoginAt ?? '',
      enableGlobalFilter: false,
      cell: ({ row }) => (
        <span className={cn('whitespace-nowrap', !row.original.lastLoginAt && 'text-muted-foreground')}>
          {row.original.lastLoginAt ? formatDateTime(row.original.lastLoginAt) : usersCopy.never}
        </span>
      ),
    },
    {
      id: 'status',
      header: usersCopy.colStatus,
      accessorFn: (row) => usersCopy.status[row.status],
      cell: ({ row }) => <span className={cn(pill, statusTone[row.original.status])}>{usersCopy.status[row.original.status]}</span>,
    },
    {
      id: 'actions',
      header: () => <span className="sr-only">{usersCopy.colActions}</span>,
      enableSorting: false,
      enableGlobalFilter: false,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <RowActions row={row.original} currentUserId={currentUserId} />
        </div>
      ),
    },
  ];
}

/** US-020 : comptes et invitations ; US-023 / US-024 : menu « … » par ligne. */
export function UserTable({ rows, currentUserId }: { rows: UserRow[]; currentUserId: string }) {
  return (
    <AfxDataTable
      aria-label={usersCopy.title}
      data={rows}
      columns={columns(currentUserId)}
      getRowId={(row) => `${row.kind}-${row.id}`}
      searchPlaceholder={usersCopy.search}
      rowClassName={(row) => (row.status === 'DEACTIVATED' ? 'opacity-60' : undefined)}
    />
  );
}
