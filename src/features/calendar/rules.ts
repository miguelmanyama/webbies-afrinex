import { TZDate } from '@date-fns/tz';
import { addDays, format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { z } from 'zod';
import type { Domain } from '@/config/permissions';
import { inDouala, TIME_ZONE } from '@/core/utils/dates';

/** Règles pures du calendrier de publication (US-150 → US-152), testées. */

export const eventTypes = ['promo', 'content', 'theme'] as const;
export type EventType = (typeof eventTypes)[number];

/** Marqueur affiché devant l'événement : ▶ début de campagne, ■ fin, sinon heure ou rien. */
export type EventMark = 'start' | 'end' | 'retire' | 'draft' | 'publish';

export type CalendarEvent = {
  id: string;
  type: EventType;
  mark: EventMark;
  /** Instant (ISO). */
  at: string;
  /** Jour dans le fuseau de Douala (`yyyy-MM-dd`). */
  day: string;
  /** « 08:00 » pour une publication programmée ; `null` sinon. */
  time: string | null;
  label: string;
  domain: Domain;
  href: string;
};

export type MonthKey = { year: number; month: number }; // month : 1 → 12

/** Jour d'un instant dans le fuseau de Douala. */
export const dayKey = (date: Date | string | number): string => format(inDouala(date), 'yyyy-MM-dd');

export const monthParam = ({ year, month }: MonthKey): string => `${year}-${String(month).padStart(2, '0')}`;

export function currentMonth(now = new Date()): MonthKey {
  const d = inDouala(now);
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

export function shiftMonth({ year, month }: MonthKey, delta: number): MonthKey {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** Début et fin (exclue) du mois, en instants UTC, pour la requête. */
export function monthRange({ year, month }: MonthKey): { from: Date; to: Date } {
  const next = shiftMonth({ year, month }, 1);
  return {
    from: new Date(new TZDate(year, month - 1, 1, TIME_ZONE).getTime()),
    to: new Date(new TZDate(next.year, next.month - 1, 1, TIME_ZONE).getTime()),
  };
}

/** « Janvier 2027 » */
export function monthTitle({ year, month }: MonthKey): string {
  const label = format(new TZDate(year, month - 1, 1, TIME_ZONE), 'LLLL yyyy', { locale: fr });
  return label.charAt(0).toLocaleUpperCase('fr-FR') + label.slice(1);
}

export type GridDay = { key: string; day: number; inMonth: boolean; today: boolean };

/** Grille mensuelle lundi → dimanche (US-150 CA1), complétée par les jours des mois voisins. */
export function buildMonthGrid(m: MonthKey, now = new Date()): GridDay[][] {
  const first = new TZDate(m.year, m.month - 1, 1, 12, 0, TIME_ZONE); // midi : aucun risque de bascule de jour
  const offset = (first.getDay() + 6) % 7; // lundi = 0
  const today = dayKey(now);
  const weeks: GridDay[][] = [];
  let cursor = addDays(first, -offset);
  do {
    const week: GridDay[] = [];
    for (let i = 0; i < 7; i++) {
      const key = format(cursor, 'yyyy-MM-dd');
      week.push({ key, day: cursor.getDate(), inMonth: cursor.getMonth() === m.month - 1, today: key === today });
      cursor = addDays(cursor, 1);
    }
    weeks.push(week);
  } while (cursor.getMonth() === m.month - 1);
  return weeks;
}

/** Filtres lus dans l'URL (US-151 CA3 : conservés au changement de mois) ; valeur invalide → défaut. */
export const calendarFiltersSchema = z.object({
  mois: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .optional()
    .catch(undefined),
  type: z.enum(eventTypes).optional().catch(undefined),
});

export type CalendarFilters = { month: MonthKey; type: EventType | null };

export function parseCalendarFilters(raw: { mois?: unknown; type?: unknown }, now = new Date()): CalendarFilters {
  const parsed = calendarFiltersSchema.parse({ mois: raw.mois, type: raw.type });
  const month = parsed.mois ? { year: Number(parsed.mois.slice(0, 4)), month: Number(parsed.mois.slice(5, 7)) } : currentMonth(now);
  return { month, type: parsed.type ?? null };
}

/** URL du calendrier : le filtre suit toujours la navigation (US-151 CA3). */
export function calendarHref(base: string, month: MonthKey | null, type: EventType | null): string {
  const params = new URLSearchParams();
  if (month) params.set('mois', monthParam(month));
  if (type) params.set('type', type);
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

/** Événements groupés par jour, triés par heure ; filtre de type appliqué (US-151 CA2). */
export function groupByDay(events: CalendarEvent[], type: EventType | null): Map<string, CalendarEvent[]> {
  const map = new Map<string, CalendarEvent[]>();
  for (const e of [...events].sort((a, b) => a.at.localeCompare(b.at))) {
    if (type && e.type !== type) continue;
    const list = map.get(e.day) ?? [];
    list.push(e);
    map.set(e.day, list);
  }
  return map;
}
