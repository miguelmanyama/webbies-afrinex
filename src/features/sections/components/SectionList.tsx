'use client';
import { EyeOff } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AfxStatusBadge } from '@/components/cms/AfxStatusBadge';
import { cmsRoutes } from '@/config/routes';
import { cn } from '@/core/utils/cn';
import { sectionsCopy } from '../copy';
import type { SectionListItem } from '../queries';

/**
 * US-080 : blocs de la page d'accueil dans l'ordre, avec numéro, nom, statut et mention « Masquée ».
 * Rendue par le layout : elle reste en place (sans rechargement) quand on ouvre un autre bloc (CA3) ;
 * le bloc ouvert est repéré par l'URL (CA2).
 */
export function SectionList({ items }: { items: SectionListItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label={sectionsCopy.listLabel} className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <p className="eyebrow">{sectionsCopy.listTitle}</p>
        <span className="font-mono text-[11px] text-subtle-foreground">{sectionsCopy.blockCount(items.length)}</span>
      </div>
      {items.length === 0 ? (
        <p className="px-1 text-sm text-muted-foreground">{sectionsCopy.empty}</p>
      ) : (
        <ol className="flex flex-col gap-1">
          {items.map((item) => {
            const href = cmsRoutes.section(item.id);
            const current = pathname === href;
            return (
              <li key={item.id}>
                <Link
                  href={href}
                  aria-current={current ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-3 rounded-md border px-3 py-2.5 text-sm transition-colors',
                    current
                      ? 'border-primary/60 bg-primary/10 text-foreground'
                      : 'border-transparent text-muted-foreground hover:border-border hover:bg-surface-2 hover:text-foreground',
                    !item.visible && 'opacity-70',
                  )}
                >
                  <span className="font-mono text-[11px] text-subtle-foreground tabular-nums">{item.number}</span>
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {!item.visible && (
                    <span className="inline-flex items-center gap-1 font-mono text-[10.5px] tracking-wider text-subtle-foreground uppercase">
                      <EyeOff className="size-3" aria-hidden />
                      {sectionsCopy.hidden}
                    </span>
                  )}
                  <AfxStatusBadge status={item.status} />

                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </nav>
  );
}
