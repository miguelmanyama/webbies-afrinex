import type { Metadata } from 'next';
import { AfxPageHeader } from '@/components/cms/AfxPageHeader';
import { CalendarFilters } from '@/features/calendar/components/CalendarFilters';
import { MonthGrid } from '@/features/calendar/components/MonthGrid';
import { calendarCopy } from '@/features/calendar/copy';
import { listMonthEvents } from '@/features/calendar/queries';
import { buildMonthGrid, groupByDay, parseCalendarFilters } from '@/features/calendar/rules';
import { assertCanOrRedirect } from '@/server/auth/guards';

export const metadata: Metadata = { title: 'Calendrier' };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Page CMS #10 — Calendrier de publication (US-150 → US-152) : mois et filtre conservés dans l'URL. */
export default async function CalendarPage({ searchParams }: PageProps<'/cms/calendrier'>) {
  const { user } = await assertCanOrRedirect('calendar');
  const sp = await searchParams;
  const filters = parseCalendarFilters({ mois: first(sp.mois), type: first(sp.type) });
  const events = await listMonthEvents(filters.month);
  const byDay = groupByDay(events, filters.type);

  return (
    <div className="flex flex-col">
      <AfxPageHeader eyebrow="Commercial" title={calendarCopy.title} description={calendarCopy.description} />
      <CalendarFilters filters={filters} />
      <MonthGrid weeks={buildMonthGrid(filters.month)} events={byDay} role={user.role} />
      {byDay.size === 0 && <p className="mt-4 text-center text-sm text-muted-foreground">{calendarCopy.empty}</p>}
    </div>
  );
}
