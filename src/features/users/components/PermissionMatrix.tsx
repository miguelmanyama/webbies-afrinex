import { Check, Minus } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { isTwoFactorRequired } from '@/config/auth';
import { groupAccess, permissionGroups, roleLabels, type GroupAccess, type Role } from '@/config/permissions';
import { usersCopy } from '../copy';

/** Colonnes dans l'ordre du wireframe 06. */
const columns: Role[] = ['EDITOR', 'DESIGNER', 'ADMIN'];

function AccessCell({ access }: { access: GroupAccess }) {
  if (access === 'none') {
    return (
      <span className="text-muted-foreground">
        <Minus className="mx-auto size-4" aria-hidden />
        <span className="sr-only">{usersCopy.denied}</span>
      </span>
    );
  }
  return (
    <span className={access === 'all' ? 'text-success' : 'text-warning'}>
      <Check className="mx-auto size-4" aria-hidden />
      <span className={access === 'all' ? 'sr-only' : 'mt-0.5 block text-[11px]'}>{access === 'all' ? usersCopy.allowed : usersCopy.partial}</span>
    </span>
  );
}

/**
 * US-026 : matrice des permissions, calculée depuis `config/permissions.ts` (`can`) et la règle 2FA
 * de `config/auth.ts` — les mêmes sources que les contrôles d'accès (CA3). Composant serveur.
 */
export function PermissionMatrix() {
  return (
    <section aria-labelledby="matrix-title">
      <h2 id="matrix-title" className="mb-3 text-lg font-semibold text-foreground">
        {usersCopy.matrixTitle}
      </h2>
      <div className="overflow-x-auto rounded-md border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead scope="col">{usersCopy.matrixDomain}</TableHead>
              {columns.map((role) => (
                <TableHead key={role} scope="col" className="text-center">
                  {roleLabels[role]}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {permissionGroups.map((group) => (
              <TableRow key={group.label}>
                <TableHead scope="row" className="font-normal text-foreground">
                  {group.label}
                </TableHead>
                {columns.map((role) => (
                  <TableCell key={role} className="text-center">
                    <AccessCell access={groupAccess(role, group.domains)} />
                  </TableCell>
                ))}
              </TableRow>
            ))}
            <TableRow>
              <TableHead scope="row" className="font-normal text-foreground">
                {usersCopy.twoFactorRow}
              </TableHead>
              {columns.map((role) => (
                <TableCell key={role} className="text-center text-xs">
                  {isTwoFactorRequired(role) ? (
                    <span className="text-accent-text">{usersCopy.twoFactorRequired}</span>
                  ) : (
                    <span className="text-muted-foreground">{usersCopy.twoFactorOffered}</span>
                  )}
                </TableCell>
              ))}
            </TableRow>
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
