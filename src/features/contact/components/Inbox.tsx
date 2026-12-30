'use client';
import { Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cmsRoutes } from '@/config/routes';
import { cn } from '@/core/utils/cn';
import { initials } from '@/core/utils/initials';
import { inboxCopy } from '../inbox-copy';
import { inboxHref, receivedLabel, requestStatuses, type InboxFilters } from '../inbox-schema';
import type { InboxPage } from '../queries';

type Props = { data: InboxPage; filters: InboxFilters; rawQuery: string; now: string };

/**
 * US-160 : onglets Nouveau / Traité / Archivé avec leur nombre, recherche (nom, entreprise, email,
 * dès 2 caractères), liste paginée par 25. Filtres et demande ouverte conservés dans l'URL.
 */
export function Inbox({ data, filters, rawQuery, now }: Props) {
  const router = useRouter();
  const [q, setQ] = useState(rawQuery);
  const applied = useRef(rawQuery.trim().length >= 2 ? rawQuery.trim() : '');
  const nowDate = new Date(now);

  useEffect(() => {
    const value = q.trim();
    const effective = value.length >= 2 ? value : '';
    if (effective === applied.current) return;
    const t = setTimeout(() => {
      applied.current = effective;
      router.replace(inboxHref(cmsRoutes.requests, filters, { q: effective || null, page: null }), { scroll: false });
    }, 300);
    return () => clearTimeout(t);
  }, [q, filters, router]);

  const tooShort = q.trim().length > 0 && q.trim().length < 2;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input type="search" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={inboxCopy.search} aria-label={inboxCopy.search} />
        {tooShort && <p className="mt-1 text-[11px] text-subtle-foreground">{inboxCopy.searchMin}</p>}
      </div>

      <nav aria-label={inboxCopy.tabsLabel}>
        <ul className="flex gap-1">
          {requestStatuses.map((s) => (
            <li key={s}>
              <Link
                href={inboxHref(cmsRoutes.requests, filters, { status: s, page: null, selected: null })}
                scroll={false}
                aria-current={filters.status === s ? 'page' : undefined}
                className={cn(
                  'inline-flex h-8 items-center gap-2 rounded-full border px-3 text-[13px] whitespace-nowrap transition-colors',
                  filters.status === s ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:border-border-strong hover:text-foreground',
                )}
              >
                {inboxCopy.status[s]}
                <span className="font-mono text-[11px] text-subtle-foreground tabular-nums">{data.counts[s]}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {data.items.length ? (
        <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-md border border-border">
          {data.items.map((r) => {
            const selected = r.id === filters.selected;
            return (
              <li key={r.id}>
                <Link
                  href={inboxHref(cmsRoutes.requests, filters, { selected: r.id })}
                  scroll={false}
                  aria-current={selected ? 'true' : undefined}
                  className={cn('flex gap-3 px-3 py-3 transition-colors hover:bg-surface-2', selected && 'bg-primary/10')}
                >
                  <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-3 text-xs font-semibold text-foreground">
                    {initials(r.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={cn('truncate text-sm', r.status === 'NEW' ? 'font-semibold text-foreground' : 'text-foreground')}>{r.name}</span>
                      <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">{receivedLabel(r.createdAt, nowDate, inboxCopy.yesterday)}</span>
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">{r.company}</span>
                    <span className="block truncate text-xs text-subtle-foreground">{r.excerpt}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-md border border-dashed border-border-strong py-10 text-center text-sm text-muted-foreground">
          {filters.q ? inboxCopy.noMatch : inboxCopy.emptyTab}
        </p>
      )}

      {data.pageCount > 1 && (
        <nav aria-label="Pagination" className="flex items-center justify-end gap-3 text-xs text-muted-foreground">
          <span>{inboxCopy.page(data.page, data.pageCount)}</span>
          {data.page > 1 && (
            <Button asChild variant="outline" size="xs">
              <Link href={inboxHref(cmsRoutes.requests, filters, { page: data.page - 1, selected: null })}>{inboxCopy.previous}</Link>
            </Button>
          )}
          {data.page < data.pageCount && (
            <Button asChild variant="outline" size="xs">
              <Link href={inboxHref(cmsRoutes.requests, filters, { page: data.page + 1, selected: null })}>{inboxCopy.next}</Link>
            </Button>
          )}
        </nav>
      )}
    </div>
  );
}
