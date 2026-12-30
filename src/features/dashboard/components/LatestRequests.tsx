import Link from 'next/link';
import { cmsRoutes } from '@/config/routes';
import { initials } from '@/core/utils/initials';
import { RequestStatusBadge } from '@/features/contact/components/RequestDetail';
import { inboxCopy } from '@/features/contact/inbox-copy';
import { receivedLabel } from '@/features/contact/inbox-schema';
import type { RequestListItem } from '@/features/contact/queries';
import { dashboardCopy } from '../copy';

/** US-071 : les 3 dernières demandes ; un clic ouvre le détail (CA2), « Tout voir » la boîte de réception (CA3). */
export function LatestRequests({ items, now }: { items: RequestListItem[]; now: Date }) {
  return (
    <section className="flex flex-col gap-3 rounded-md border border-border bg-surface p-4" aria-labelledby="latest-requests">
      <header className="flex items-center justify-between">
        <h2 id="latest-requests" className="text-sm font-semibold text-foreground">
          {dashboardCopy.latestTitle}
        </h2>
        <Link href={cmsRoutes.requests} className="text-xs text-accent-text hover:underline">
          {dashboardCopy.seeAll}
        </Link>
      </header>
      {items.length ? (
        <ul className="flex flex-col divide-y divide-border">
          {items.map((r) => (
            <li key={r.id}>
              <Link href={cmsRoutes.request(r.id)} className="flex items-center gap-3 py-2.5 hover:bg-surface-2">
                <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-3 text-[11px] font-semibold">
                  {initials(r.name)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-foreground">
                    {r.name} · <span className="text-muted-foreground">{r.company}</span>
                  </span>
                  <span className="block truncate text-xs text-subtle-foreground">« {r.excerpt} »</span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <RequestStatusBadge status={r.status} />
                  <span className="font-mono text-[11px] text-muted-foreground">{receivedLabel(r.createdAt, now, inboxCopy.yesterday)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-6 text-center text-sm text-muted-foreground">{dashboardCopy.noRequest}</p>
      )}
    </section>
  );
}
