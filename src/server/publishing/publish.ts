import 'server-only';
import { Prisma } from '@/generated/prisma/client';
import { Conflict, NotFound } from '@/core/errors';
import { audit } from '@/server/audit';
import { db, type DbClient } from '@/server/db';
import { clearMediaUsage, collectMediaRefs, syncMediaUsage } from '@/server/media/usage';
import type { PageWeight } from '@/server/perf-budget';
import { createVersion } from './snapshot';

/**
 * Seul endroit qui écrit les champs « publiés » (architecture §2.4) : brouillon → publié,
 * en transaction avec une nouvelle `Version` et le journal. L'invalidation du cache
 * (`updateTag` / `revalidateTag`) reste à la charge de l'appelant ; la validation des
 * brouillons (schémas zod, aperçu de secours…) aussi (`features/preview/pending.ts`).
 *
 * Cible `Order` : applique l'ordre en brouillon d'une collection (`id` = nom de la collection).
 * Cibles du design (domaines distincts du contenu, R3) :
 * - `Animation` (`id` = section) : réglages d'animation en brouillon de la section (US-201, US-204) ;
 * - `Scene` (`id` = scène) : scène 3D en brouillon (US-210 → US-214) ;
 * - `Layout` (`id` = `sections`) : ordre et visibilité des sections du constructeur (US-220, US-221).
 */
export type CollectionType = 'Product' | 'Project' | 'Partner' | 'Reason';
export type PublishableType = 'Section' | CollectionType | 'Theme' | 'Order' | 'Animation' | 'Scene' | 'Layout';
export const LAYOUT_ID = 'sections';
export type PublishTarget = { type: PublishableType; id: string };

export const collectionTypes: readonly CollectionType[] = ['Product', 'Project', 'Partner', 'Reason'];
export const isCollectionType = (v: unknown): v is CollectionType => collectionTypes.includes(v as CollectionType);

export type PublishResult = {
  versionId: number;
  published: PublishTarget[];
  pageBytes: number;
  overBudget: boolean;
  heaviest: PageWeight['heaviest'];
};

type ApplyOptions = {
  /** Tâche planifiée : ne publie que si l'élément est toujours « Programmé » et échu (idempotence). */
  onlyIfScheduledBefore?: Date;
};

/** Résultat d'application : publié, supprimé (suppression demandée), ou ignoré (déjà traité). */
export type ApplyOutcome = 'published' | 'deleted' | false;

const TX_OPTIONS = { timeout: 20_000, maxWait: 10_000 } as const;

const json = (v: unknown) => v as Prisma.InputJsonValue;
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);

/** Supprime définitivement un élément de collection (la version précédente le conserve — US-092 CA4). */
async function deleteCollectionItem(tx: DbClient, type: CollectionType, id: string): Promise<void> {
  await clearMediaUsage(tx, type, id);
  switch (type) {
    case 'Product':
      await tx.product.delete({ where: { id } }); // CampaignBadge : suppression en cascade (US-092 CA2)
      return;
    case 'Project':
      await tx.project.delete({ where: { id } });
      return;
    case 'Partner':
      await tx.partner.delete({ where: { id } });
      return;
    case 'Reason':
      await tx.reason.delete({ where: { id } });
      return;
  }
}

/** Ordre en brouillon → positions publiées, renumérotées 0…n-1 (US-093 CA4, US-107 CA2). */
async function applyOrder(tx: DbClient, collection: CollectionType): Promise<boolean> {
  const select = { id: true, position: true, draftPosition: true } as const;
  const rows =
    collection === 'Product'
      ? await tx.product.findMany({ select })
      : collection === 'Project'
        ? await tx.project.findMany({ select })
        : collection === 'Partner'
          ? await tx.partner.findMany({ select })
          : await tx.reason.findMany({ select });
  if (!rows.some((r) => r.draftPosition !== null)) return false;

  const ordered = [...rows].sort((a, b) => (a.draftPosition ?? a.position) - (b.draftPosition ?? b.position) || a.position - b.position);
  for (const [position, row] of ordered.entries()) {
    if (row.position === position && row.draftPosition === null) continue;
    const args = { where: { id: row.id }, data: { position, draftPosition: null } };
    if (collection === 'Product') await tx.product.update(args);
    else if (collection === 'Project') await tx.project.update(args);
    else if (collection === 'Partner') await tx.partner.update(args);
    else await tx.reason.update(args);
  }
  return true;
}

/** Applique le brouillon d'un élément. */
export async function applyDraft(tx: DbClient, target: PublishTarget, opts: ApplyOptions = {}): Promise<ApplyOutcome> {
  const { id } = target;
  const scheduledBefore = opts.onlyIfScheduledBefore;

  switch (target.type) {
    case 'Section': {
      if (scheduledBefore) {
        // Une section est programmée par `publishAt` (elle peut être déjà en ligne : sa version publiée
        // reste visible jusqu'à l'échéance). Verrou de ligne : un second tick concurrent ne la trouvera plus.
        const claimed = await tx.section.updateMany({
          where: { id, publishAt: { lte: scheduledBefore } },
          data: { publishAt: null },
        });
        if (!claimed.count) return false;
      }
      const row = await tx.section.findUnique({ where: { id } });
      if (!row) throw new NotFound('Section introuvable', { id });
      const data = json(row.draftData ?? row.data);
      await tx.section.update({
        where: { id },
        data: { data, draftData: Prisma.DbNull, status: 'PUBLISHED', publishAt: null },
      });
      await syncMediaUsage(tx, 'Section', id, collectMediaRefs(data));
      return 'published';
    }
    case 'Product': {
      const row = await tx.product.findUnique({ where: { id } });
      if (!row) throw new NotFound('Produit introuvable', { id });
      if (row.pendingDelete) {
        await deleteCollectionItem(tx, 'Product', id);
        return 'deleted';
      }
      const data = json(row.draftData ?? row.data);
      await tx.product.update({ where: { id }, data: { data, draftData: Prisma.DbNull, status: 'PUBLISHED' } });
      await syncMediaUsage(tx, 'Product', id, collectMediaRefs(data));
      return 'published';
    }
    case 'Project': {
      const row = await tx.project.findUnique({ where: { id } });
      if (!row) throw new NotFound('Projet introuvable', { id });
      if (row.pendingDelete) {
        await deleteCollectionItem(tx, 'Project', id);
        return 'deleted';
      }
      // Le brouillon porte aussi l'aperçu de secours et le mode d'aperçu (R4) : rien ne change en ligne avant publication.
      const { fallbackMediaId: draftFallback, previewMode: draftMode, ...draftFields } = obj(row.draftData);
      const fallbackMediaId = row.draftData ? (str(draftFallback) ?? null) : row.fallbackMediaId;
      const previewMode = draftMode === 'LIVE' || draftMode === 'FALLBACK' ? draftMode : row.previewMode;
      // R15 / US-112 : un projet sans aperçu de secours ne peut pas être publié.
      if (!fallbackMediaId) throw new Conflict('Ajoutez un aperçu de secours avant de publier ce projet', { id });
      const data = row.draftData ? json(draftFields) : json(row.data);
      await tx.project.update({
        where: { id },
        data: { data, draftData: Prisma.DbNull, status: 'PUBLISHED', fallbackMediaId, previewMode },
      });
      await syncMediaUsage(tx, 'Project', id, [...collectMediaRefs(data), { field: 'fallbackMediaId', mediaId: fallbackMediaId }]);
      return 'published';
    }
    case 'Partner': {
      const row = await tx.partner.findUnique({ where: { id } });
      if (!row) throw new NotFound('Partenaire introuvable', { id });
      if (row.pendingDelete) {
        await deleteCollectionItem(tx, 'Partner', id);
        return 'deleted';
      }
      const d = obj(row.draftData);
      const logoId = str(d.logoId) ?? row.logoId;
      await tx.partner.update({
        where: { id },
        data: {
          name: str(d.name) ?? row.name,
          url: row.draftData ? (str(d.url) ?? null) : row.url,
          logoId,
          draftData: Prisma.DbNull,
          status: 'PUBLISHED',
        },
      });
      await syncMediaUsage(tx, 'Partner', id, [{ field: 'logoId', mediaId: logoId }]);
      return 'published';
    }
    case 'Reason': {
      const row = await tx.reason.findUnique({ where: { id } });
      if (!row) throw new NotFound('Argument introuvable', { id });
      if (row.pendingDelete) {
        await deleteCollectionItem(tx, 'Reason', id);
        return 'deleted';
      }
      const d = obj(row.draftData);
      await tx.reason.update({
        where: { id },
        data: { icon: str(d.icon) ?? row.icon, title: str(d.title) ?? row.title, text: str(d.text) ?? row.text, draftData: Prisma.DbNull, status: 'PUBLISHED' },
      });
      await syncMediaUsage(tx, 'Reason', id, collectMediaRefs({ icon: str(d.icon) ?? row.icon }));
      return 'published';
    }
    case 'Theme': {
      if (scheduledBefore) {
        const claimed = await tx.theme.updateMany({
          where: { id, status: 'SCHEDULED', publishAt: { lte: scheduledBefore } },
          data: { status: 'PUBLISHED' },
        });
        if (!claimed.count) return false;
      }
      const exists = await tx.theme.count({ where: { id } });
      if (!exists) throw new NotFound('Thème introuvable', { id });
      // Un seul thème actif (index unique partiel) : désactiver avant d'activer.
      await tx.theme.updateMany({ where: { isActive: true, NOT: { id } }, data: { isActive: false } });
      await tx.theme.update({ where: { id }, data: { status: 'PUBLISHED', isActive: true, publishAt: null } });
      return 'published';
    }
    case 'Order': {
      if (!isCollectionType(id)) throw new NotFound('Collection inconnue', { id });
      return (await applyOrder(tx, id)) ? 'published' : false;
    }
    case 'Animation':
      return (await applyAnimations(tx, id)) ? 'published' : false;
    case 'Scene':
      return applyScene(tx, id);
    case 'Layout':
      return (await applyLayout(tx)) ? 'published' : false;
  }
}

/** Réglages d'animation en brouillon → publiés (US-201 CA3, US-204). */
async function applyAnimations(tx: DbClient, sectionId: string): Promise<boolean> {
  const section = await tx.section.findUnique({ where: { id: sectionId }, select: { draftAnimationsEnabled: true } });
  if (!section) throw new NotFound('Section introuvable', { id: sectionId });
  const rows = await tx.animationSetting.findMany({ where: { sectionId, draft: { not: Prisma.DbNull } } });
  for (const row of rows) {
    const d = obj(row.draft);
    await tx.animationSetting.update({
      where: { id: row.id },
      data: {
        preset: str(d.preset) ?? row.preset,
        params: json(d.params ?? row.params),
        enabled: typeof d.enabled === 'boolean' ? d.enabled : row.enabled,
        draft: Prisma.DbNull,
      },
    });
  }
  if (section.draftAnimationsEnabled !== null) {
    await tx.section.update({ where: { id: sectionId }, data: { animationsEnabled: section.draftAnimationsEnabled, draftAnimationsEnabled: null } });
  }
  return rows.length > 0 || section.draftAnimationsEnabled !== null;
}

/** Scène 3D en brouillon → publiée ; refusée sans modèle ni rendu de secours (R12, US-214 CA2). */
async function applyScene(tx: DbClient, id: string): Promise<ApplyOutcome> {
  const row = await tx.scene3D.findUnique({ where: { id } });
  if (!row) throw new NotFound('Scène introuvable', { id });
  if (row.draftData == null && row.status === 'PUBLISHED') return false;
  const d = row.draftData == null ? {} : obj(row.draftData);
  const has = (k: string) => row.draftData != null && k in d;
  const modelMediaId = has('modelMediaId') ? (str(d.modelMediaId) ?? null) : row.modelMediaId;
  const fallbackMediaId = has('fallbackMediaId') ? (str(d.fallbackMediaId) ?? null) : row.fallbackMediaId;
  if (!fallbackMediaId) throw new Conflict('Ajoutez un rendu de secours avant de publier', { id });
  if (!modelMediaId) throw new Conflict('Choisissez un modèle 3D avant de publier', { id });
  const lighting = d.lighting === 'DAWN' || d.lighting === 'NOON' || d.lighting === 'DUSK' ? d.lighting : row.lighting;
  await tx.scene3D.update({
    where: { id },
    data: {
      modelMediaId,
      fallbackMediaId,
      lighting,
      cameras: json(has('cameras') ? d.cameras : row.cameras),
      followPointer: typeof d.followPointer === 'boolean' ? d.followPointer : row.followPointer,
      deviceTilt: typeof d.deviceTilt === 'boolean' ? d.deviceTilt : row.deviceTilt,
      draftData: Prisma.DbNull,
      status: 'PUBLISHED',
    },
  });
  await syncMediaUsage(tx, 'Scene3D', id, [
    { field: 'modelMediaId', mediaId: modelMediaId },
    { field: 'fallbackMediaId', mediaId: fallbackMediaId },
  ]);
  return 'published';
}

/** Ordre et visibilité du constructeur → publiés, positions renumérotées 0…n-1 (US-220, US-221). */
async function applyLayout(tx: DbClient): Promise<boolean> {
  const rows = await tx.section.findMany({ select: { id: true, position: true, draftPosition: true, visible: true, draftVisible: true } });
  if (!rows.some((r) => r.draftPosition !== null || r.draftVisible !== null)) return false;
  const ordered = [...rows].sort((a, b) => (a.draftPosition ?? a.position) - (b.draftPosition ?? b.position) || a.position - b.position);
  for (const [position, r] of ordered.entries()) {
    const visible = r.draftVisible ?? r.visible;
    if (r.position === position && r.visible === visible && r.draftPosition === null && r.draftVisible === null) continue;
    await tx.section.update({ where: { id: r.id }, data: { position, visible, draftPosition: null, draftVisible: null } });
  }
  return true;
}

/**
 * Publie un ou plusieurs éléments en **une seule version** (US-132, US-133).
 * Renvoie `null` si tous les éléments ont été ignorés (tâche planifiée déjà passée, rien à appliquer).
 * Le dépassement du budget de poids n'empêche pas la publication (US-242) : il est signalé.
 */
export async function publishEntities(
  targets: PublishTarget[],
  input: { userId: string | null; summary: string } & ApplyOptions,
): Promise<PublishResult | null> {
  if (!targets.length) throw new Conflict('Aucun élément à publier');
  // Les suppressions et contenus d'abord, l'ordre ensuite (les éléments supprimés ne sont pas renumérotés).
  const sorted = [...targets].sort((a, b) => Number(a.type === 'Order') - Number(b.type === 'Order'));
  return db.$transaction(async (tx) => {
    const applied: Array<{ target: PublishTarget; outcome: Exclude<ApplyOutcome, false> }> = [];
    for (const target of sorted) {
      const outcome = await applyDraft(tx, target, input);
      if (outcome) applied.push({ target, outcome });
    }
    if (!applied.length) return null;

    const { versionId, weight } = await createVersion(tx, { summary: input.summary, authorId: input.userId });
    for (const { target, outcome } of applied) {
      await audit(tx, {
        userId: input.userId,
        action: outcome === 'deleted' ? 'DELETE' : target.type === 'Order' ? 'REORDER' : 'PUBLISH',
        entityType: target.type,
        entityId: target.id,
        meta: { version: versionId },
      });
    }
    return {
      versionId,
      published: applied.map((a) => a.target),
      pageBytes: weight.pageBytes,
      overBudget: weight.overBudget,
      heaviest: weight.heaviest,
    };
  }, TX_OPTIONS);
}

export const publishEntity = (target: PublishTarget, input: { userId: string | null; summary: string }) =>
  publishEntities([target], input);

/**
 * Abandonne le brouillon d'un élément (US-134) : le contenu publié reste intact (aucune invalidation).
 * Annule aussi une suppression demandée ou un ordre en brouillon. Renvoie `false` s'il n'y avait rien à annuler.
 */
export async function discardDraft(target: PublishTarget, userId: string): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const { id } = target;
    const reset = { draftData: Prisma.DbNull, pendingDelete: false };
    let count = 0;
    switch (target.type) {
      case 'Section': {
        const row = await tx.section.findUnique({ where: { id }, select: { data: true, status: true } });
        if (!row) throw new NotFound('Section introuvable', { id });
        // Une programmation porte sur le brouillon : elle est abandonnée avec lui.
        const res = await tx.section.updateMany({
          where: { id, OR: [{ draftData: { not: Prisma.DbNull } }, { publishAt: { not: null } }] },
          data: { draftData: Prisma.DbNull, publishAt: null, ...(row.status === 'SCHEDULED' ? { status: 'DRAFT' } : {}) },
        });
        count = res.count;
        if (count) await syncMediaUsage(tx, 'Section', id, collectMediaRefs(row.data));
        break;
      }
      case 'Product': {
        const row = await tx.product.findUnique({ where: { id }, select: { data: true } });
        if (!row) throw new NotFound('Produit introuvable', { id });
        count = (await tx.product.updateMany({ where: { id, OR: [{ draftData: { not: Prisma.DbNull } }, { pendingDelete: true }] }, data: reset })).count;
        if (count) await syncMediaUsage(tx, 'Product', id, collectMediaRefs(row.data));
        break;
      }
      case 'Project': {
        const row = await tx.project.findUnique({ where: { id }, select: { data: true, fallbackMediaId: true } });
        if (!row) throw new NotFound('Projet introuvable', { id });
        count = (await tx.project.updateMany({ where: { id, OR: [{ draftData: { not: Prisma.DbNull } }, { pendingDelete: true }] }, data: reset })).count;
        if (count) {
          await syncMediaUsage(tx, 'Project', id, [
            ...collectMediaRefs(row.data),
            ...(row.fallbackMediaId ? [{ field: 'fallbackMediaId', mediaId: row.fallbackMediaId }] : []),
          ]);
        }
        break;
      }
      case 'Partner': {
        const row = await tx.partner.findUnique({ where: { id }, select: { logoId: true } });
        if (!row) throw new NotFound('Partenaire introuvable', { id });
        count = (await tx.partner.updateMany({ where: { id, OR: [{ draftData: { not: Prisma.DbNull } }, { pendingDelete: true }] }, data: reset })).count;
        if (count) await syncMediaUsage(tx, 'Partner', id, [{ field: 'logoId', mediaId: row.logoId }]);
        break;
      }
      case 'Reason': {
        const row = await tx.reason.findUnique({ where: { id }, select: { icon: true } });
        if (!row) throw new NotFound('Argument introuvable', { id });
        count = (await tx.reason.updateMany({ where: { id, OR: [{ draftData: { not: Prisma.DbNull } }, { pendingDelete: true }] }, data: reset })).count;
        if (count) await syncMediaUsage(tx, 'Reason', id, collectMediaRefs({ icon: row.icon }));
        break;
      }
      case 'Order': {
        if (!isCollectionType(id)) throw new NotFound('Collection inconnue', { id });
        const where = { draftPosition: { not: null } };
        const data = { draftPosition: null };
        count =
          id === 'Product'
            ? (await tx.product.updateMany({ where, data })).count
            : id === 'Project'
              ? (await tx.project.updateMany({ where, data })).count
              : id === 'Partner'
                ? (await tx.partner.updateMany({ where, data })).count
                : (await tx.reason.updateMany({ where, data })).count;
        break;
      }
      case 'Theme':
        throw new Conflict('Le brouillon de thème se gère depuis l’éditeur de thème');
      case 'Animation': {
        const a = await tx.animationSetting.updateMany({ where: { sectionId: id, draft: { not: Prisma.DbNull } }, data: { draft: Prisma.DbNull } });
        const s = await tx.section.updateMany({ where: { id, draftAnimationsEnabled: { not: null } }, data: { draftAnimationsEnabled: null } });
        count = a.count + s.count;
        break;
      }
      case 'Scene': {
        const row = await tx.scene3D.findUnique({ where: { id }, select: { status: true, modelMediaId: true, fallbackMediaId: true } });
        if (!row) throw new NotFound('Scène introuvable', { id });
        if (row.status !== 'PUBLISHED') {
          // Jamais publiée : abandonner le brouillon revient à retirer la scène.
          await clearMediaUsage(tx, 'Scene3D', id);
          await tx.scene3D.delete({ where: { id } });
          count = 1;
        } else {
          count = (await tx.scene3D.updateMany({ where: { id, draftData: { not: Prisma.DbNull } }, data: { draftData: Prisma.DbNull } })).count;
          if (count) {
            await syncMediaUsage(tx, 'Scene3D', id, [
              ...(row.modelMediaId ? [{ field: 'modelMediaId', mediaId: row.modelMediaId }] : []),
              ...(row.fallbackMediaId ? [{ field: 'fallbackMediaId', mediaId: row.fallbackMediaId }] : []),
            ]);
          }
        }
        break;
      }
      case 'Layout':
        count = (
          await tx.section.updateMany({
            where: { OR: [{ draftPosition: { not: null } }, { draftVisible: { not: null } }] },
            data: { draftPosition: null, draftVisible: null },
          })
        ).count;
        break;
    }
    if (count) await audit(tx, { userId, action: 'DISCARD', entityType: target.type, entityId: id });
    return count > 0;
  });
}

/** Retire une section du site (statut Brouillon, contenu conservé) avec version et journal. */
export async function unpublishSection(
  id: string,
  input: { userId: string | null; summary: string; onlyIfExpiredBefore?: Date },
): Promise<PublishResult | null> {
  return db.$transaction(async (tx) => {
    const res = await tx.section.updateMany({
      where: {
        id,
        status: 'PUBLISHED',
        ...(input.onlyIfExpiredBefore ? { unpublishAt: { lte: input.onlyIfExpiredBefore } } : {}),
      },
      data: { status: 'DRAFT', unpublishAt: null },
    });
    if (!res.count) return null;
    const { versionId, weight } = await createVersion(tx, { summary: input.summary, authorId: input.userId });
    await audit(tx, { userId: input.userId, action: 'UNPUBLISH', entityType: 'Section', entityId: id, meta: { version: versionId } });
    return {
      versionId,
      published: [],
      pageBytes: weight.pageBytes,
      overBudget: weight.overBudget,
      heaviest: weight.heaviest,
    };
  }, TX_OPTIONS);
}
