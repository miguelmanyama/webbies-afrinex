import Link from 'next/link';
import { can, type Role } from '@/config/permissions';
import { cmsRoutes } from '@/config/routes';
import { cn } from '@/core/utils/cn';
import { formatDayMonth } from '@/core/utils/dates';
import { eventTone } from '@/features/calendar/components/EventChip';
import { calendarCopy } from '@/features/calendar/copy';
import type { CalendarEvent } from '@/features/calendar/rules';
import { dashboardCopy } from '../copy';

/**
 * US-072 : 3 prochains événements (même source que le calendrier) avec badge de type,
 * nombre de brouillons non publiés et lien vers la prévisualisation, lien « Calendrier ».
 */
export function Upcoming({ events, drafts, role }: { events: CalendarEvent[]; drafts: number; role: Role }) {
  return (
    <section className="flex flex-col gap-3 rounded-md border border-border bg-surface p-4" aria-labelledby="upcoming">
      <header className="flex items-center justify-between">
        <h2 id="upcoming" className="text-sm font-semibold text-foreground">
          {dashboardCopy.upcomingTitle}
        </h2>
        <Link href={cmsRoutes.calendar} className="text-xs text-accent-text hover:underline">
          {dashboardCopy.calendar}
        </Link>
      </header>
      {events.length ? (
        <ul className="flex flex-col divide-y divide-border">
          {events.map((e) => {
            const body = (
              <>
                <span className="w-12 shrink-0 font-mono text-xs text-muted-foreground tabular-nums">{formatDayMonth(e.at)}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-foreground">{e.label}</span>
                <span className={cn('shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px] tracking-wider uppercase', eventTone[e.type].chip)}>
                  {calendarCopy.typeBadges[e.type]}
                </span>
              </>
            );
            return (
              <li key={e.id}>
                {can(role, e.domain) ? (
                  <Link href={e.href} className="flex items-center gap-3 py-2.5 hover:bg-surface-2">
                    {body}
                  </Link>
                ) : (
                  <span className="flex items-center gap-3 py-2.5">{body}</span>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="py-4 text-center text-sm text-muted-foreground">{dashboardCopy.noUpcoming}</p>
      )}
      <p className="flex items-center justify-between border-t border-border pt-3 text-sm text-muted-foreground">
        {dashboardCopy.drafts(drafts)}
        {drafts > 0 && (
          <Link href={cmsRoutes.preview} className="text-xs text-accent-text hover:underline">
            {dashboardCopy.openPreview}
          </Link>
        )}
      </p>
    </section>
  );
}
