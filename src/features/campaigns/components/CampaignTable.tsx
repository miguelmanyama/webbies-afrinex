'use client';
import { AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import { useOptimistic, useTransition } from 'react';
import { toast } from 'sonner';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/core/utils/cn';
import { formatDayMonth } from '@/core/utils/dates';
import { toggleCampaign } from '../actions';
import { campaignsCopy } from '../copy';
import type { CampaignRow } from '../queries';
import { campaignHref, type CampaignStatus } from '../rules';
import { campaignTabs, type CampaignTab } from '../schema';

const statusTone: Record<CampaignStatus, string> = {
  ACTIVE: 'bg-success/10 text-success',
  SCHEDULED: 'bg-primary/10 text-accent-text',
  DRAFT: 'bg-warning/10 text-warning',
  ENDED: 'bg-surface-3 text-muted-foreground',
};

export function CampaignStatusBadge({ status }: { status: CampaignStatus }) {
  return (
    <span className={cn('inline-flex h-5 items-center gap-1.5 rounded-full px-2 font-mono text-[10.5px] tracking-wider whitespace-nowrap uppercase', statusTone[status])}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {campaignsCopy.status[status]}
    </span>
  );
}

/** US-145 : interrupteur de ligne, appliqué tout de suite (optimiste) puis confirmé par le serveur. */
function EnabledSwitch({ row }: { row: CampaignRow }) {
  const [pending, startTransition] = useTransition();
  const [enabled, setEnabled] = useOptimistic(row.enabled);
  return (
    <Switch
      checked={enabled}
      disabled={pending || row.status === 'ENDED'}
      aria-label={campaignsCopy.toggleLabel(row.name)}
      onCheckedChange={(next) =>
        startTransition(async () => {
          setEnabled(next);
          const result = await toggleCampaign({ id: row.id, enabled: next });
          if (result.ok) toast.success(next ? campaignsCopy.enabledOn(row.name) : campaignsCopy.enabledOff(row.name));
          else toast.error(result.error.message);
        })
      }
    />
  );
}

type Props = { rows: CampaignRow[]; counts: Record<CampaignTab, number>; tab: CampaignTab; selectedId: string | null };

/** US-140 : onglets avec leur nombre, période (en rouge si incohérente), format, statut, interrupteur. */
export function CampaignTable({ rows, counts, tab, selectedId }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="Statut des campagnes" className="-mx-1 overflow-x-auto">
        <ul className="flex gap-1 px-1">
          {campaignTabs.map((t) => (
            <li key={t}>
              <Link
                href={campaignHref(t)}
                scroll={false}
                aria-current={t === tab ? 'page' : undefined}
                className={cn(
                  'inline-flex h-8 items-center gap-2 rounded-full border px-3 text-[13px] whitespace-nowrap transition-colors',
                  t === tab ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:border-border-strong hover:text-foreground',
                )}
              >
                {campaignsCopy.tabs[t]}
                <span className="font-mono text-[11px] text-subtle-foreground tabular-nums">{counts[t]}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="overflow-x-auto rounded-md border border-border">
        <Table aria-label={campaignsCopy.title}>
          <TableHeader>
            <TableRow>
              <TableHead>{campaignsCopy.columns.name}</TableHead>
              <TableHead>{campaignsCopy.columns.period}</TableHead>
              <TableHead>{campaignsCopy.columns.format}</TableHead>
              <TableHead>{campaignsCopy.columns.status}</TableHead>
              <TableHead className="text-right">{campaignsCopy.columns.enabled}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length ? (
              rows.map((row) => (
                <TableRow key={row.id} data-state={row.id === selectedId ? 'selected' : undefined}>
                  <TableCell>
                    <Link href={campaignHref(tab, row.id)} scroll={false} className="font-medium text-foreground hover:underline">
                      {row.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">{row.summary}</p>
                  </TableCell>
                  <TableCell className={cn('font-mono text-xs tabular-nums whitespace-nowrap', row.incoherent && 'text-destructive')}>
                    {formatDayMonth(row.startsAt)} → {formatDayMonth(row.endsAt)}
                    {row.incoherent && (
                      <span className="mt-0.5 flex items-center gap-1 font-sans">
                        <AlertTriangle className="size-3" aria-hidden />
                        {campaignsCopy.incoherent}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-sm">{campaignsCopy.formats[row.format]}</TableCell>
                  <TableCell>
                    <CampaignStatusBadge status={row.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <EnabledSwitch row={row} />
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                  {campaignsCopy.emptyTab}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
