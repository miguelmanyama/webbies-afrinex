import 'server-only';
import { TZDate } from '@date-fns/tz';
import { budgets } from '@/config/budgets';
import { can, type Role } from '@/config/permissions';
import { inDouala, TIME_ZONE } from '@/core/utils/dates';
import { upcomingEvents } from '@/features/calendar/queries';
import type { CalendarEvent } from '@/features/calendar/rules';
import { latestRequests, type RequestListItem } from '@/features/contact/queries';
import { listPendingChanges } from '@/features/preview/pending';
import { db } from '@/server/db';
import { snapshotWeight, type SiteSnapshot } from '@/server/publishing/snapshot';
import { weeklyBuckets } from './rules';

/**
 * Tableau de bord (US-070 → US-073) : valeurs lues au chargement (CA4), filtrées par rôle (R3).
 * Les sources sont partagées avec les pages concernées (calendrier, demandes, prévisualisation).
 */

export type DashboardData = {
  requests: { newCount: number; sinceMorning: number; weekly: number[] } | null;
  campaigns: { activeCount: number; next: { name: string; endsAt: string } | null };
  scheduled: { count: number; next: CalendarEvent | null };
  latest: RequestListItem[] | null;
  upcoming: CalendarEvent[];
  drafts: number;
  perf: PerfAlertData | null;
};

export type PerfAlertData = {
  versionId: number;
  pageBytes: number;
  budgetBytes: number;
  heaviest: { mediaId: string; name: string; bytes: number; share: number } | null;
};

const WEEKS = 8;

function startOfDoualaDay(now: Date): Date {
  const d = inDouala(now);
  return new Date(new TZDate(d.getFullYear(), d.getMonth(), d.getDate(), TIME_ZONE).getTime());
}

/** US-073 / US-242 : dernière version publiée au-delà du budget, avec le média le plus lourd. */
export async function getPerfAlert(): Promise<PerfAlertData | null> {
  const version = await db.version.findFirst({ orderBy: { id: 'desc' }, select: { id: true, pageBytes: true, snapshot: true } });
  if (!version || version.pageBytes <= budgets.pageBytes) return null; // CA4 : disparaît sous le budget
  const weight = await snapshotWeight(db, version.snapshot as unknown as SiteSnapshot);
  const heaviest = weight.heaviest;
  const media = heaviest ? await db.media.findUnique({ where: { id: heaviest.mediaId }, select: { name: true } }) : null;
  return {
    versionId: version.id,
    pageBytes: version.pageBytes,
    budgetBytes: budgets.pageBytes,
    heaviest: heaviest ? { mediaId: heaviest.mediaId, name: media?.name || heaviest.mediaId, bytes: heaviest.bytes, share: heaviest.share } : null,
  };
}

export async function getDashboard(role: Role, now = new Date()): Promise<DashboardData> {
  const seesRequests = can(role, 'requests');
  const since = new Date(now.getTime() - WEEKS * 7 * 86_400_000);
  const active = { enabled: true, startsAt: { lte: now }, endsAt: { gt: now } };

  const [newCount, sinceMorning, recent, activeCount, nextCampaign, sectionsScheduled, themesScheduled, events, latest, pending, perf] = await Promise.all([
    seesRequests ? db.contactRequest.count({ where: { status: 'NEW' } }) : 0,
    seesRequests ? db.contactRequest.count({ where: { status: 'NEW', createdAt: { gte: startOfDoualaDay(now) } } }) : 0,
    seesRequests ? db.contactRequest.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }) : [],
    db.campaign.count({ where: active }),
    db.campaign.findFirst({ where: active, orderBy: { endsAt: 'asc' }, select: { name: true, endsAt: true } }),
    db.section.count({ where: { OR: [{ publishAt: { gte: now } }, { unpublishAt: { gte: now } }] } }),
    db.theme.count({ where: { status: 'SCHEDULED', publishAt: { gte: now } } }),
    upcomingEvents(20, now),
    seesRequests ? latestRequests(3) : null,
    listPendingChanges(role),
    getPerfAlert(),
  ]);

  return {
    requests: seesRequests ? { newCount, sinceMorning, weekly: weeklyBuckets(recent.map((r) => r.createdAt), now, WEEKS) } : null,
    campaigns: { activeCount, next: nextCampaign ? { name: nextCampaign.name, endsAt: nextCampaign.endsAt.toISOString() } : null },
    scheduled: { count: sectionsScheduled + themesScheduled, next: events.find((e) => e.type !== 'promo') ?? null },
    latest,
    upcoming: events.slice(0, 3),
    drafts: pending.length,
    perf,
  };
}
