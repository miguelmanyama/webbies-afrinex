import { AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { formatBytes } from '@/config/budgets';
import { cmsRoutes } from '@/config/routes';
import { dashboardCopy } from '../copy';
import type { PerfAlertData } from '../queries';

/** US-073 : alerte en tête du tableau de bord quand la dernière version dépasse le budget de poids (R19). */
export function PerfAlert({ alert }: { alert: PerfAlertData }) {
  const { heaviest } = alert;
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 sm:flex-row sm:items-center">
      <AlertTriangle className="size-5 shrink-0 text-destructive" aria-hidden />
      <p className="flex-1 text-sm text-foreground">
        <strong className="font-semibold text-destructive">{dashboardCopy.perfTitle}</strong> —{' '}
        {heaviest
          ? dashboardCopy.perfBody(heaviest.name, formatBytes(heaviest.bytes), heaviest.share, formatBytes(alert.pageBytes), formatBytes(alert.budgetBytes))
          : dashboardCopy.perfBodyNoMedia(formatBytes(alert.pageBytes), formatBytes(alert.budgetBytes))}
      </p>
      {heaviest && (
        <Button asChild size="sm" variant="outline">
          <Link href={`${cmsRoutes.media}?media=${encodeURIComponent(heaviest.mediaId)}`}>{dashboardCopy.viewMedia}</Link>
        </Button>
      )}
    </div>
  );
}
