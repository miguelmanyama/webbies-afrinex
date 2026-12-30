import { can, type Role } from '@/config/permissions';
import { cn } from '@/core/utils/cn';
import { calendarCopy } from '../copy';
import type { CalendarEvent, GridDay } from '../rules';
import { EventChip } from './EventChip';

type Props = { weeks: GridDay[][]; events: Map<string, CalendarEvent[]>; role: Role };

/** Grille mensuelle lundi → dimanche, jour courant mis en évidence (US-150 CA1, CA3). */
export function MonthGrid({ weeks, events, role }: Props) {
  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <table className="w-full min-w-[720px] table-fixed border-collapse">
        <thead>
          <tr>
            {calendarCopy.weekdays.map((d) => (
              <th key={d} scope="col" className="border-b border-border px-2 py-2 text-left font-mono text-[11px] font-normal tracking-wider text-muted-foreground uppercase">
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0].key}>
              {week.map((day) => {
                const list = events.get(day.key) ?? [];
                return (
                  <td
                    key={day.key}
                    aria-current={day.today ? 'date' : undefined}
                    className={cn(
                      'h-28 border-r border-b border-border p-1.5 align-top last:border-r-0',
                      !day.inMonth && 'bg-surface/40 text-subtle-foreground',
                      day.today && 'bg-primary/5',
                    )}
                  >
                    <span
                      className={cn(
                        'mb-1 inline-flex size-6 items-center justify-center rounded-full font-mono text-xs tabular-nums',
                        day.today ? 'bg-primary text-primary-foreground' : day.inMonth ? 'text-foreground' : 'text-subtle-foreground',
                      )}
                    >
                      {day.day}
                    </span>
                    {list.length > 0 && (
                      <ul className="flex flex-col gap-1">
                        {list.map((e) => (
                          <li key={e.id}>
                            <EventChip event={e} canOpen={can(role, e.domain)} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
