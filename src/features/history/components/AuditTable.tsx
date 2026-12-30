import { Bot } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/core/utils/cn';
import { formatDateTime } from '@/core/utils/dates';
import { historyCopy } from '../copy';
import type { AuditPage } from '../queries';
import type { AuditTone } from '../rules';

const toneCls: Record<AuditTone, string> = {
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  info: 'bg-primary/10 text-accent-text',
  danger: 'bg-destructive/10 text-destructive',
  neutral: 'bg-surface-3 text-muted-foreground',
};

/**
 * US-233 : date, utilisateur, action et élément concerné (CA1). Lecture seule (CA4) : aucune
 * action de modification ni de suppression — la table est de plus protégée par un trigger SQL.
 */
export function AuditTable({ items }: { items: AuditPage['items'] }) {
  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <Table aria-label={historyCopy.auditLabel}>
        <TableHeader>
          <TableRow>
            <TableHead>{historyCopy.columns.date}</TableHead>
            <TableHead>{historyCopy.columns.user}</TableHead>
            <TableHead>{historyCopy.columns.action}</TableHead>
            <TableHead>{historyCopy.columns.target}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.length ? (
            items.map((e) => (
              <TableRow key={e.id}>
                <TableCell className="font-mono text-xs whitespace-nowrap tabular-nums">
                  <time dateTime={e.createdAt}>{formatDateTime(e.createdAt)}</time>
                </TableCell>
                <TableCell>
                  <span className="flex items-center gap-2 text-sm whitespace-nowrap">
                    <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-3 text-[10px] font-semibold text-foreground">
                      {e.isSystem ? <Bot className="size-3.5" /> : e.userInitials}
                    </span>
                    {e.user}
                  </span>
                </TableCell>
                <TableCell>
                  <span className={cn('inline-flex h-5 items-center rounded-full px-2 text-[11px] font-medium whitespace-nowrap', toneCls[e.tone])}>{e.actionLabel}</span>
                </TableCell>
                <TableCell className="text-sm">{e.target}</TableCell>
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={4} className="py-10 text-center text-muted-foreground">
                {historyCopy.noAudit}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
