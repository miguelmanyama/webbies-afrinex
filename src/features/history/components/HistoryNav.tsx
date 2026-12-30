import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { cn } from '@/core/utils/cn';
import { historyCopy } from '../copy';
import { historyTabs, type HistoryTab } from '../schema';

/** Onglets Versions / Journal d'activité (wireframe 06), conservés dans l'URL (`?onglet=journal`). */
export function HistoryTabs({ tab, hrefOf }: { tab: HistoryTab; hrefOf: (tab: HistoryTab) => string }) {
  return (
    <nav aria-label={historyCopy.tabsLabel} className="mb-6">
      <ul className="flex gap-1">
        {historyTabs.map((t) => (
          <li key={t}>
            <Link
              href={hrefOf(t)}
              scroll={false}
              aria-current={t === tab ? 'page' : undefined}
              className={cn(
                'inline-flex h-8 items-center rounded-full border px-3 text-[13px] whitespace-nowrap transition-colors',
                t === tab ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:border-border-strong hover:text-foreground',
              )}
            >
              {historyCopy.tabs[t]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Pagination par liens : la page courante reste dans l'URL. */
export function HistoryPagination({ page, pageCount, hrefOf }: { page: number; pageCount: number; hrefOf: (page: number) => string }) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Pagination" className="flex items-center justify-end gap-3 text-xs text-muted-foreground">
      <span>{historyCopy.page(page, pageCount)}</span>
      {page > 1 && (
        <Button asChild variant="outline" size="xs">
          <Link href={hrefOf(page - 1)} scroll={false}>{historyCopy.previous}</Link>
        </Button>
      )}
      {page < pageCount && (
        <Button asChild variant="outline" size="xs">
          <Link href={hrefOf(page + 1)} scroll={false}>{historyCopy.next}</Link>
        </Button>
      )}
    </nav>
  );
}
