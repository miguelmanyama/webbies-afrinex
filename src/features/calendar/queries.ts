import 'server-only';
import { cmsRoutes } from '@/config/routes';
import { sectionKindLabels } from '@/config/site';
import { formatTime } from '@/core/utils/dates';
import { Prisma } from '@/generated/prisma/client';
import type { SectionKind } from '@/generated/prisma/enums';
import { db } from '@/server/db';
import { calendarCopy } from './copy';
import { dayKey, monthRange, type CalendarEvent, type EventMark, type MonthKey } from './rules';

/**
 * Source unique des événements datés (US-150, US-072) : débuts et fins de campagne,
 * publications et retraits programmés des sections, activations de thème, brouillons du jour.
 * À appeler après le contrôle d'accès (`calendar` ou `dashboard`).
 */

type Range = { from: Date; to?: Date };

const within = ({ from, to }: Range) => ({ gte: from, ...(to ? { lt: to } : {}) });

const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim().replace(/\*/g, '') : null);

/** « Chapitre · Vision » (US-080 CA1). */
export function sectionName(kind: SectionKind, data: unknown, draftData?: unknown): string {
  const o = ((draftData ?? data) && typeof (draftData ?? data) === 'object' ? (draftData ?? data) : {}) as Record<string, unknown>;
  const name = text(o.label) ?? text(o.title);
  const k = sectionKindLabels[kind];
  return name ? `${k} · ${name}` : k;
}

function event(e: Omit<CalendarEvent, 'day' | 'at' | 'time'> & { at: Date; withTime: boolean }): CalendarEvent {
  const { at, withTime, ...rest } = e;
  return { ...rest, at: at.toISOString(), day: dayKey(at), time: withTime ? formatTime(at) : null };
}

async function collect(range: Range, opts: { drafts: boolean }): Promise<CalendarEvent[]> {
  const when = within(range);
  const [campaigns, publishing, retiring, drafts, themes] = await Promise.all([
    db.campaign.findMany({
      where: { enabled: true, OR: [{ startsAt: when }, { endsAt: when }] },
      select: { id: true, name: true, startsAt: true, endsAt: true },
    }),
    db.section.findMany({ where: { publishAt: when }, select: { id: true, kind: true, data: true, draftData: true, publishAt: true } }),
    db.section.findMany({ where: { unpublishAt: when }, select: { id: true, kind: true, data: true, draftData: true, unpublishAt: true } }),
    opts.drafts
      ? db.section.findMany({
          where: { draftData: { not: Prisma.DbNull }, publishAt: null, updatedAt: when },
          select: { id: true, kind: true, data: true, draftData: true, updatedAt: true },
        })
      : Promise.resolve([]),
    db.theme.findMany({ where: { status: 'SCHEDULED', publishAt: when }, select: { id: true, name: true, publishAt: true } }),
  ]);

  const inRange = (d: Date) => d >= range.from && (!range.to || d < range.to);
  const events: CalendarEvent[] = [];

  for (const c of campaigns) {
    const href = `${cmsRoutes.campaigns}?campagne=${c.id}`;
    const base = { type: 'promo' as const, domain: 'campaigns' as const, href, withTime: false };
    if (inRange(c.startsAt)) events.push(event({ ...base, id: `campaign-start:${c.id}`, mark: 'start', label: c.name, at: c.startsAt }));
    if (inRange(c.endsAt)) events.push(event({ ...base, id: `campaign-end:${c.id}`, mark: 'end', label: calendarCopy.campaignEnd(c.name), at: c.endsAt }));
  }

  const section = (id: string, mark: EventMark, label: string, at: Date, withTime: boolean) =>
    event({ id: `section-${mark}:${id}`, type: 'content', mark, label, at, withTime, domain: 'content', href: cmsRoutes.section(id) });

  for (const s of publishing) if (s.publishAt) events.push(section(s.id, 'publish', sectionName(s.kind, s.data, s.draftData), s.publishAt, true));
  for (const s of retiring) if (s.unpublishAt) events.push(section(s.id, 'retire', calendarCopy.retireLabel(sectionName(s.kind, s.data)), s.unpublishAt, true));
  for (const s of drafts) events.push(section(s.id, 'draft', calendarCopy.draftLabel(sectionName(s.kind, s.data, s.draftData)), s.updatedAt, false));

  for (const t of themes) {
    if (!t.publishAt) continue;
    events.push(
      event({ id: `theme:${t.id}`, type: 'theme', mark: 'publish', label: calendarCopy.themeLabel(t.name), at: t.publishAt, withTime: true, domain: 'theme', href: cmsRoutes.theme }),
    );
  }

  return events.sort((a, b) => a.at.localeCompare(b.at));
}

/** Événements d'un mois (US-150). */
export const listMonthEvents = (month: MonthKey): Promise<CalendarEvent[]> => collect(monthRange(month), { drafts: true });

/** Prochains événements à partir de maintenant (tableau de bord, US-072 CA1). */
export async function upcomingEvents(limit: number, now = new Date()): Promise<CalendarEvent[]> {
  return (await collect({ from: now }, { drafts: false })).slice(0, limit);
}
