'use server';
import { refresh, updateTag } from 'next/cache';
import { cacheTags } from '@/config/routes';
import { fail, ok, type ActionResult } from '@/core/action-result';
import { Conflict, NotFound, ValidationError } from '@/core/errors';
import { sectionSchemas } from '@/features/site/schema';
import type { Prisma } from '@/generated/prisma/client';
import { audit } from '@/server/audit';
import { assertCan } from '@/server/auth/guards';
import { db, type DbClient } from '@/server/db';
import { clearMediaUsage, collectMediaRefs, syncMediaUsage } from '@/server/media/usage';
import { builderCopy as t } from './copy';
import { canDuplicate, copyData, insertAt, insertIndex, isFixedKind, orderError, type OrderItem } from './rules';
import { addTemplateSchema, reorderSchema, sectionRefSchema, visibilitySchema } from './schema';
import { templateData } from './templates';

/**
 * Constructeur de sections (US-220 → US-223). Ordre et visibilité vont dans `draftPosition` / `draftVisible`
 * (R4), publiés ensemble par `publishOne({ type: 'Layout' })`. Les sections ajoutées ou dupliquées
 * naissent en brouillon (statut DRAFT) : le visiteur ne les voit qu'après publication.
 */
const json = (v: unknown) => v as Prisma.InputJsonValue;
const orderSelect = { id: true, kind: true, position: true, draftPosition: true, visible: true, draftVisible: true, status: true } as const;
type Row = OrderItem & { position: number; draftPosition: number | null; visible: boolean; draftVisible: boolean | null; status: string };

async function currentOrder(tx: DbClient): Promise<Row[]> {
  const rows = await tx.section.findMany({ select: orderSelect });
  return rows.sort((a, b) => (a.draftPosition ?? a.position) - (b.draftPosition ?? b.position) || a.position - b.position || a.id.localeCompare(b.id));
}

/** Écrit l'ordre en brouillon ; identique au publié → brouillon effacé (rien à publier). */
async function writeOrder(tx: DbClient, ids: string[], rows: Row[]): Promise<void> {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const same = ids.every((id, i) => byId.get(id)?.position === i);
  for (const [i, id] of ids.entries()) {
    const want = same ? null : i;
    if (byId.get(id)?.draftPosition !== want) await tx.section.update({ where: { id }, data: { draftPosition: want } });
  }
}

/** US-220 : nouvel ordre complet ; Hero premier et Contact dernier (CA2). */
export async function reorderSections(raw: unknown): Promise<ActionResult> {
  try {
    const { user } = await assertCan('builder');
    const { ids } = reorderSchema.parse(raw);
    await db.$transaction(async (tx) => {
      const rows = await currentOrder(tx);
      const byId = new Map(rows.map((r) => [r.id, r]));
      if (ids.length !== rows.length || new Set(ids).size !== ids.length || ids.some((id) => !byId.has(id))) throw new ValidationError({ ids: [t.orderIncomplete] }, t.orderIncomplete);
      const err = orderError(ids.map((id) => byId.get(id)!));
      if (err) throw new ValidationError({ ids: [err] }, err);
      await writeOrder(tx, ids, rows);
      await audit(tx, { userId: user.id, action: 'REORDER', entityType: 'Layout', entityId: 'sections', meta: { order: ids } });
    });
    refresh();
    return ok(undefined);
  } catch (error) {
    return fail(error);
  }
}

/** US-221 : masquer ≠ supprimer (R17) ; Hero et Contact toujours visibles (CA4). */
export async function toggleVisibility(raw: unknown): Promise<ActionResult> {
  try {
    const { user } = await assertCan('builder');
    const { id, visible } = visibilitySchema.parse(raw);
    await db.$transaction(async (tx) => {
      const row = await tx.section.findUnique({ where: { id }, select: { kind: true, visible: true } });
      if (!row) throw new NotFound('Section introuvable', { id });
      if (isFixedKind(row.kind)) throw new Conflict(t.fixedVisible);
      await tx.section.update({ where: { id }, data: { draftVisible: visible === row.visible ? null : visible } });
      await audit(tx, { userId: user.id, action: 'DRAFT', entityType: 'Layout', entityId: 'sections', meta: { section: id, visible } });
    });
    refresh();
    return ok(undefined);
  } catch (error) {
    return fail(error);
  }
}

async function createSection(tx: DbClient, kind: Row['kind'], data: Record<string, unknown>, visible: boolean, afterId: string | null): Promise<string> {
  const rows = await currentOrder(tx);
  const maxPosition = rows.reduce((m, r) => Math.max(m, r.position), -1);
  const created = await tx.section.create({
    // Colonne `data` requise : elle reçoit le contenu d'exemple, invisible tant que la section est en brouillon.
    data: { kind, position: maxPosition + 1, visible, data: json(data), draftData: json(data), status: 'DRAFT' },
  });
  const index = insertIndex(rows, afterId);
  const ids = insertAt(
    rows.map((r) => r.id),
    index,
    created.id,
  );
  await writeOrder(tx, ids, [...rows, { id: created.id, kind, position: maxPosition + 1, draftPosition: null, visible, draftVisible: null, status: 'DRAFT' }]);
  await syncMediaUsage(tx, 'Section', created.id, collectMediaRefs(data));
  return created.id;
}

/** US-222 : modèle de la galerie, ajouté sous la section sélectionnée, en brouillon, avec un contenu d'exemple. */
export async function addFromTemplate(raw: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const { user } = await assertCan('builder');
    const { kind, afterId } = addTemplateSchema.parse(raw);
    const id = await db.$transaction(async (tx) => {
      const images =
        kind === 'GALLERY' ? (await tx.media.findMany({ where: { type: 'IMAGE' }, orderBy: { createdAt: 'desc' }, take: 3, select: { id: true } })).map((m) => m.id) : [];
      if (kind === 'GALLERY' && !images.length) throw new Conflict(t.galleryNeedsImages);
      const data = sectionSchemas[kind].parse(templateData(kind, images)) as Record<string, unknown>;
      const created = await createSection(tx, kind, data, true, afterId);
      await audit(tx, { userId: user.id, action: 'CREATE', entityType: 'Section', entityId: created, meta: { kind, template: true } });
      return created;
    });
    refresh();
    return ok({ id });
  } catch (error) {
    return fail(error);
  }
}

/** US-223 : copie juste en dessous, « [Nom] (copie) », masquée et en brouillon ; médias réutilisés, nouveaux usages. */
export async function duplicateSection(raw: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const { user } = await assertCan('builder');
    const { id } = sectionRefSchema.parse(raw);
    const copyId = await db.$transaction(async (tx) => {
      const row = await tx.section.findUnique({ where: { id }, select: { kind: true, data: true, draftData: true, animations: true } });
      if (!row) throw new NotFound('Section introuvable', { id });
      if (!canDuplicate(row.kind)) throw new Conflict(t.notDuplicable);
      const source = (row.draftData ?? row.data) as Record<string, unknown>;
      const data = copyData(row.kind, source);
      const created = await createSection(tx, row.kind, data, false, id);
      // Réglages d'animation publiés recopiés : la copie bouge comme l'original.
      if (row.animations.length) {
        await tx.animationSetting.createMany({
          data: row.animations.map((a) => ({ sectionId: created, elementKey: a.elementKey, preset: a.preset, params: json(a.params), enabled: a.enabled })),
        });
      }
      await audit(tx, { userId: user.id, action: 'CREATE', entityType: 'Section', entityId: created, meta: { duplicateOf: id } });
      return created;
    });
    refresh();
    return ok({ id: copyId });
  } catch (error) {
    return fail(error);
  }
}

/**
 * Suppression définitive, confirmée à part (US-221 CA3, R17). Jamais pour le Hero ni le Contact ;
 * une section en ligne doit d'abord être masquée et la mise en page publiée (le visiteur ne perd rien d'un coup).
 */
export async function deleteSection(raw: unknown): Promise<ActionResult> {
  try {
    const { user } = await assertCan('builder');
    const { id } = sectionRefSchema.parse(raw);
    const wasPublished = await db.$transaction(async (tx) => {
      const row = await tx.section.findUnique({ where: { id }, select: { kind: true, status: true, visible: true, scene: { select: { id: true } } } });
      if (!row) throw new NotFound('Section introuvable', { id });
      if (isFixedKind(row.kind)) throw new Conflict(t.fixedVisible);
      if (row.status === 'PUBLISHED' && row.visible) throw new Conflict(t.deleteRefused);
      await clearMediaUsage(tx, 'Section', id);
      if (row.scene) await clearMediaUsage(tx, 'Scene3D', row.scene.id);
      await tx.section.delete({ where: { id } }); // animations et scène : suppression en cascade
      await audit(tx, { userId: user.id, action: 'DELETE', entityType: 'Section', entityId: id, meta: { kind: row.kind } });
      return row.status === 'PUBLISHED';
    });
    if (wasPublished) updateTag(cacheTags.site);
    refresh();
    return ok(undefined);
  } catch (error) {
    return fail(error);
  }
}
