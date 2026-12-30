import { describe, expect, it } from 'vitest';
import { buildMonthGrid, calendarHref, dayKey, groupByDay, monthRange, monthTitle, parseCalendarFilters, shiftMonth, type CalendarEvent } from './rules';

const ev = (over: Partial<CalendarEvent>): CalendarEvent => ({
  id: 'x',
  type: 'promo',
  mark: 'start',
  at: '2027-01-01T08:00:00.000Z',
  day: '2027-01-01',
  time: null,
  label: 'Stock',
  domain: 'campaigns',
  href: '/cms/promotions',
  ...over,
});

describe('calendrier', () => {
  it('construit une grille lundi → dimanche couvrant tout le mois (janvier 2027)', () => {
    const weeks = buildMonthGrid({ year: 2027, month: 1 }, new Date('2027-01-14T10:00:00Z'));
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    // 1er janvier 2027 = vendredi → précédé de lun 28, mar 29, mer 30, jeu 31 décembre
    expect(weeks[0].map((d) => d.day)).toEqual([28, 29, 30, 31, 1, 2, 3]);
    expect(weeks[0][0].inMonth).toBe(false);
    expect(weeks.at(-1)!.at(-1)!.key).toBe('2027-01-31');
    const today = weeks.flat().filter((d) => d.today);
    expect(today.map((d) => d.key)).toEqual(['2027-01-14']);
  });

  it('range un instant dans le jour de Douala (UTC+1)', () => {
    expect(dayKey('2027-01-31T23:30:00Z')).toBe('2027-02-01');
    const { from, to } = monthRange({ year: 2027, month: 1 });
    expect(from.toISOString()).toBe('2026-12-31T23:00:00.000Z');
    expect(to.toISOString()).toBe('2027-01-31T23:00:00.000Z');
  });

  it('navigue entre les mois et l’année', () => {
    expect(shiftMonth({ year: 2027, month: 1 }, -1)).toEqual({ year: 2026, month: 12 });
    expect(shiftMonth({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(monthTitle({ year: 2027, month: 1 })).toBe('Janvier 2027');
  });

  it('lit les filtres de l’URL et ignore les valeurs invalides (US-151)', () => {
    const now = new Date('2027-03-10T10:00:00Z');
    expect(parseCalendarFilters({ mois: '2027-01', type: 'theme' }, now)).toEqual({ month: { year: 2027, month: 1 }, type: 'theme' });
    expect(parseCalendarFilters({ mois: '2027-13', type: 'x' }, now)).toEqual({ month: { year: 2027, month: 3 }, type: null });
  });

  it('conserve le filtre dans les liens de navigation (US-151 CA3)', () => {
    expect(calendarHref('/cms/calendrier', { year: 2027, month: 2 }, 'promo')).toBe('/cms/calendrier?mois=2027-02&type=promo');
    expect(calendarHref('/cms/calendrier', null, null)).toBe('/cms/calendrier');
  });

  it('groupe par jour, trie par heure et applique un seul filtre (US-151 CA2)', () => {
    const events = [
      ev({ id: 'b', at: '2027-01-05T10:00:00Z', day: '2027-01-05', type: 'content' }),
      ev({ id: 'a', at: '2027-01-05T08:00:00Z', day: '2027-01-05' }),
      ev({ id: 'c', at: '2027-01-06T08:00:00Z', day: '2027-01-06', type: 'theme' }),
    ];
    expect(groupByDay(events, null).get('2027-01-05')!.map((e) => e.id)).toEqual(['a', 'b']);
    const promos = groupByDay(events, 'promo');
    expect([...promos.keys()]).toEqual(['2027-01-05']);
    expect(promos.get('2027-01-05')!.map((e) => e.id)).toEqual(['a']);
  });
});
