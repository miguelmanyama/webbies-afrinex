import Link from 'next/link';
import { cn } from '@/core/utils/cn';
import { formatDateTime } from '@/core/utils/dates';
import { historyCopy } from '../copy';
import type { VersionListItem } from '../queries';

type Props = { items: VersionListItem[]; selectedId: number | null; hrefOf: (id: number) => string };

/**
 * US-230 : numéro, date (heure de Douala), auteur et résumé de chaque version ; la version en ligne
 * est marquée « Actuelle » (CA2). La sélection ouvre la comparaison avec la version en ligne.
 */
export function VersionList({ items, selectedId, hrefOf }: Props) {
  return (
    <ul aria-label={historyCopy.versionsLabel} className="flex flex-col divide-y divide-border overflow-hidden rounded-md border border-border">
      {items.map((v) => {
        const selected = v.id === selectedId;
        return (
          <li key={v.id}>
            <Link
              href={hrefOf(v.id)}
              scroll={false}
              aria-current={selected ? 'true' : undefined}
              className={cn('flex gap-3 px-4 py-3 transition-colors hover:bg-surface-2', selected && 'bg-primary/10')}
            >
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className={cn('text-sm text-foreground', (selected || v.isCurrent) && 'font-semibold')}>{historyCopy.version(v.id)}</span>
                  {v.isCurrent && (
                    <span className="inline-flex h-5 items-center gap-1.5 rounded-full bg-success/10 px-2 font-mono text-[10.5px] tracking-wider text-success uppercase">
                      <span aria-hidden className="size-1.5 rounded-full bg-current" />
                      {historyCopy.current}
                    </span>
                  )}
                </span>
                <span className="block text-xs text-muted-foreground">
                  <time dateTime={v.createdAt}>{formatDateTime(v.createdAt)}</time> · {v.author}
                </span>
                <span className="mt-1 block text-xs text-foreground/80">{v.restoredFrom ? historyCopy.restoredFrom(v.restoredFrom) : v.summary}</span>
                {v.types.length > 0 && (
                  <span className="mt-1.5 flex flex-wrap gap-1">
                    {v.types.map((t) => (
                      <span key={t} className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
                        {historyCopy.contentTypes[t]}
                      </span>
                    ))}
                  </span>
                )}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
