import Link from 'next/link';
import type { ReactNode } from 'react';
import { can, type Role } from '@/config/permissions';
import { cmsRoutes } from '@/config/routes';
import { formatDayMonth } from '@/core/utils/dates';
import { dashboardCopy } from '../copy';
import type { DashboardData } from '../queries';
import { barHeights } from '../rules';

function Tile({ href, label, value, detail, children }: { href: string; label: string; value?: ReactNode; detail: string; children?: ReactNode }) {
  return (
    <Link
      href={href}
      className="group flex flex-col gap-2 rounded-md border border-border bg-surface p-4 transition-colors hover:border-border-strong focus-visible:outline-2 focus-visible:outline-primary"
    >
      <span className="eyebrow">{label}</span>
      {value !== undefined && <span className="display text-4xl text-foreground tabular-nums">{value}</span>}
      {children}
      <span className="text-xs text-muted-foreground group-hover:text-foreground">{detail}</span>
    </Link>
  );
}

/**
 * US-070 : quatre tuiles, chacune menant à sa page (CA2). Les tuiles des demandes ne sont rendues
 * que pour les rôles autorisés (CA3) ; un rôle sans accès aux promotions est conduit au calendrier.
 */
export function StatTiles({ data, role }: { data: DashboardData; role: Role }) {
  const { requests, campaigns, scheduled } = data;
  const next = scheduled.next;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {requests && (
        <Tile href={cmsRoutes.requests} label={dashboardCopy.newRequests} value={requests.newCount} detail={dashboardCopy.sinceMorning(requests.sinceMorning)} />
      )}
      <Tile
        href={can(role, 'campaigns') ? cmsRoutes.campaigns : `${cmsRoutes.calendar}?type=promo`}
        label={dashboardCopy.activeCampaigns}
        value={campaigns.activeCount}
        detail={campaigns.next ? dashboardCopy.campaignEnds(campaigns.next.name, formatDayMonth(campaigns.next.endsAt)) : dashboardCopy.noCampaign}
      />
      <Tile
        href={cmsRoutes.calendar}
        label={dashboardCopy.scheduled}
        value={scheduled.count}
        detail={next ? dashboardCopy.nextScheduled(`${formatDayMonth(next.at)}${next.time ? ` ${next.time}` : ''}`) : dashboardCopy.noScheduled}
      />
      {requests && (
        <Tile href={cmsRoutes.requests} label={dashboardCopy.weekly} detail={dashboardCopy.thisWeek(requests.weekly.at(-1) ?? 0)}>
          <span role="img" aria-label={dashboardCopy.histogram(requests.weekly)} className="flex h-12 items-end gap-1">
            {barHeights(requests.weekly).map((h, i) => (
              <span
                key={i}
                aria-hidden
                className={i === requests.weekly.length - 1 ? 'flex-1 rounded-sm bg-primary' : 'flex-1 rounded-sm bg-primary/35'}
                style={{ height: `${Math.max(h, 4)}%` }}
              />
            ))}
          </span>
        </Tile>
      )}
    </div>
  );
}
