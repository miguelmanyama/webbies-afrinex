import { ChevronLeft, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { cmsRoutes } from '@/config/routes';
import { cn } from '@/core/utils/cn';
import { calendarCopy } from '../copy';
import { calendarHref, eventTypes, monthTitle, shiftMonth, type CalendarFilters as Filters, type EventType } from '../rules';
import { eventTone } from './EventChip';

/**
 * Navigation entre les mois, « Aujourd'hui », et filtres Tout / Promotions / Contenus / Thème :
 * un seul filtre actif, conservé au changement de mois (US-150 CA3, US-151).
 */
export function CalendarFilters({ filters }: { filters: Filters }) {
  const { month, type } = filters;
  const options: Array<{ key: EventType | null; label: string }> = [
    { key: null, label: calendarCopy.all },
    ...eventTypes.map((t) => ({ key: t, label: calendarCopy.types[t] })),
  ];
  return (
    <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex items-center gap-2">
        <Button asChild variant="outline" size="icon-sm">
          <Link href={calendarHref(cmsRoutes.calendar, shiftMonth(month, -1), type)} aria-label={calendarCopy.previous} scroll={false}>
            <ChevronLeft aria-hidden />
          </Link>
        </Button>
        <h2 className="min-w-44 text-center text-lg font-semibold text-foreground" aria-live="polite">
          {monthTitle(month)}
        </h2>
        <Button asChild variant="outline" size="icon-sm">
          <Link href={calendarHref(cmsRoutes.calendar, shiftMonth(month, 1), type)} aria-label={calendarCopy.next} scroll={false}>
            <ChevronRight aria-hidden />
          </Link>
        </Button>
        <Button asChild variant="secondary" size="sm">
          <Link href={calendarHref(cmsRoutes.calendar, null, type)} scroll={false}>
            {calendarCopy.today}
          </Link>
        </Button>
      </div>
      <nav aria-label={calendarCopy.filters}>
        <ul className="flex flex-wrap gap-1">
          {options.map(({ key, label }) => {
            const active = type === key;
            return (
              <li key={key ?? 'all'}>
                <Link
                  href={calendarHref(cmsRoutes.calendar, month, key)}
                  scroll={false}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-flex h-8 items-center gap-2 rounded-full border px-3 text-[13px] whitespace-nowrap transition-colors',
                    active ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:border-border-strong hover:text-foreground',
                  )}
                >
                  {key && <span aria-hidden className={cn('size-2 rounded-full', eventTone[key].dot)} />}
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
