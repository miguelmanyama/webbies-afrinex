import { AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import { formatBytes } from '@/config/budgets';
import { cmsRoutes } from '@/config/routes';
import { cn } from '@/core/utils/cn';
import { mediaCopy } from '../copy';
import type { MediaCard } from '../queries';
import { mediaHref } from '../rules';
import type { MediaFilters } from '../schema';
import { MediaThumb } from './MediaThumb';

/** US-120 CA5 : grille des médias (nom, type, poids, usages) ; un clic ouvre le détail (`?media=`). */
export function MediaGrid({ items, filters }: { items: MediaCard[]; filters: MediaFilters }) {
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
      {items.map((m) => {
        const selected = filters.media === m.id;
        return (
          <li key={m.id}>
            <Link
              href={mediaHref(cmsRoutes.media, filters, { media: m.id })}
              scroll={false}
              aria-current={selected ? 'true' : undefined}
              className={cn(
                'group flex flex-col gap-2 rounded-md border bg-surface p-2 transition-colors hover:border-border-strong focus-visible:outline-2 focus-visible:outline-focus',
                selected ? 'border-primary' : 'border-border',
                m.overBudget && 'border-destructive/50',
              )}
            >
              <MediaThumb type={m.type} thumbUrl={m.thumbUrl} alt={m.alt || m.name} />
              <span className="truncate px-0.5 text-sm text-foreground" title={m.name}>
                {m.name}
              </span>
              <span className="flex items-center gap-2 px-0.5 font-mono text-[11px] text-muted-foreground">
                <span>{mediaCopy.typeLabels[m.type]}</span>
                <span aria-hidden>·</span>
                <span className="tabular-nums">{formatBytes(m.bytes)}</span>
                {m.overBudget && (
                  <span className="ml-auto inline-flex items-center gap-1 text-destructive" title={mediaCopy.overBudget}>
                    <AlertTriangle className="size-3" aria-hidden />
                    <span className="sr-only">{mediaCopy.overBudget}</span>
                  </span>
                )}
              </span>
              <span className={cn('px-0.5 text-[11px]', m.usageCount ? 'text-accent-text' : 'text-subtle-foreground')}>{mediaCopy.usedIn(m.usageCount)}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
