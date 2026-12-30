import 'server-only';
import { db } from '@/server/db';
import { publishEntities, unpublishSection } from './publish';

/**
 * Applique les publications programmées échues (US-240, US-241). Appelé par
 * `POST /api/cron/tick` (EventBridge, toutes les 5 min).
 * - Chaque élément est traité dans sa propre transaction : un échec n'arrête pas les autres.
 * - Idempotent : un élément déjà traité (ou traité par un tick concurrent) est ignoré.
 * - L'appelant invalide le cache du site si `changed` est vrai.
 */
export type SchedulerReport = {
  published: string[];
  unpublished: string[];
  themes: string[];
  campaignsChanged: number;
  errors: Array<{ entity: string; id: string; message: string }>;
  changed: boolean;
};

/** Fenêtre de détection des débuts / fins de campagne (période du tick + marge). */
export const CAMPAIGN_WINDOW_MS = 10 * 60 * 1000;

export async function runScheduler(now = new Date()): Promise<SchedulerReport> {
  const report: SchedulerReport = { published: [], unpublished: [], themes: [], campaignsChanged: 0, errors: [], changed: false };

  const record = (entity: string, id: string, error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[scheduler] ${entity} ${id} : ${message}`);
    report.errors.push({ entity, id, message });
  };

  const [dueSections, expiredSections, dueThemes] = await Promise.all([
    // Une section programmée peut être déjà en ligne (modification programmée) : seul `publishAt` compte.
    db.section.findMany({ where: { publishAt: { lte: now } }, select: { id: true } }),
    db.section.findMany({ where: { status: 'PUBLISHED', unpublishAt: { lte: now } }, select: { id: true } }),
    db.theme.findMany({ where: { status: 'SCHEDULED', publishAt: { lte: now } }, select: { id: true } }),
  ]);

  for (const { id } of dueSections) {
    try {
      const res = await publishEntities([{ type: 'Section', id }], { userId: null, summary: 'Publication programmée', onlyIfScheduledBefore: now });
      if (res) report.published.push(id);
    } catch (error) {
      record('Section', id, error);
    }
  }

  for (const { id } of expiredSections) {
    try {
      const res = await unpublishSection(id, { userId: null, summary: 'Fin de publication programmée', onlyIfExpiredBefore: now });
      if (res) report.unpublished.push(id);
    } catch (error) {
      record('Section', id, error);
    }
  }

  for (const { id } of dueThemes) {
    try {
      const res = await publishEntities([{ type: 'Theme', id }], { userId: null, summary: 'Activation programmée du thème', onlyIfScheduledBefore: now });
      if (res) report.themes.push(id);
    } catch (error) {
      record('Theme', id, error);
    }
  }

  // Campagnes : leur affichage dépend déjà des dates ; on signale seulement un début ou une fin
  // récents pour que le cache du site soit régénéré à l'heure (US-241).
  const since = new Date(now.getTime() - CAMPAIGN_WINDOW_MS);
  report.campaignsChanged = await db.campaign.count({
    where: { enabled: true, OR: [{ startsAt: { gt: since, lte: now } }, { endsAt: { gt: since, lte: now } }] },
  });

  report.changed =
    report.published.length + report.unpublished.length + report.themes.length + report.campaignsChanged > 0;
  return report;
}
