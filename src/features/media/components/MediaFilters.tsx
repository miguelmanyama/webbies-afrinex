'use client';
import { Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { cmsRoutes } from '@/config/routes';
import { cn } from '@/core/utils/cn';
import type { MediaType } from '@/generated/prisma/enums';
import { mediaCopy } from '../copy';
import { mediaHref } from '../rules';
import { mediaTypes, SEARCH_MIN, type MediaFilters as Filters } from '../schema';

type Props = { filters: Filters; counts: Record<MediaType | 'ALL', number>; rawQuery: string };

/**
 * US-123 : filtres par type avec leur nombre et recherche (dès 2 caractères), combinés et
 * conservés dans l'URL — la page serveur relit `searchParams`.
 */
export function MediaFilters({ filters, counts, rawQuery }: Props) {
  const router = useRouter();
  const [q, setQ] = useState(rawQuery);
  const applied = useRef(rawQuery);

  useEffect(() => {
    const value = q.trim();
    const effective = value.length >= SEARCH_MIN ? value : '';
    if (effective === (applied.current.length >= SEARCH_MIN ? applied.current : '')) return;
    const t = setTimeout(() => {
      applied.current = effective;
      router.replace(mediaHref(cmsRoutes.media, filters, { q: effective || null, page: null, media: null }), { scroll: false });
    }, 300);
    return () => clearTimeout(t);
  }, [q, filters, router]);

  const tabs: Array<{ key: MediaType | 'ALL'; type: MediaType | null }> = [{ key: 'ALL', type: null }, ...mediaTypes.map((t) => ({ key: t, type: t }))];
  const tooShort = q.trim().length > 0 && q.trim().length < SEARCH_MIN;

  return (
    <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <nav aria-label="Types de médias" className="-mx-1 overflow-x-auto">
        <ul className="flex gap-1 px-1">
          {tabs.map(({ key, type }) => {
            const active = (filters.type ?? null) === type;
            return (
              <li key={key}>
                <Link
                  href={mediaHref(cmsRoutes.media, filters, { type, page: null, media: null })}
                  scroll={false}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-flex h-8 items-center gap-2 rounded-full border px-3 text-[13px] whitespace-nowrap transition-colors',
                    active ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:border-border-strong hover:text-foreground',
                  )}
                >
                  {mediaCopy.filterLabels[key]}
                  <span className="font-mono text-[11px] text-subtle-foreground tabular-nums">{counts[key]}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="relative w-full lg:max-w-xs">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          className="pl-9"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={mediaCopy.search}
          aria-label={mediaCopy.search}
          aria-describedby={tooShort ? 'media-search-hint' : undefined}
        />
        {tooShort && (
          <p id="media-search-hint" className="absolute mt-1 text-[11px] text-subtle-foreground">
            {mediaCopy.searchMin}
          </p>
        )}
      </div>
    </div>
  );
}
