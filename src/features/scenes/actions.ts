'use server';
import { refresh } from 'next/cache';
import { fail, ok, type ActionResult } from '@/core/action-result';
import { NotFound, ValidationError } from '@/core/errors';
import type { Prisma } from '@/generated/prisma/client';
import type { MediaType } from '@/generated/prisma/enums';
import { audit } from '@/server/audit';
import { assertCan } from '@/server/auth/guards';
import { assertMediaOfType } from '@/server/content/collections';
import { db, type DbClient } from '@/server/db';
import { syncMediaUsage } from '@/server/media/usage';
import { scenesCopy as t } from './copy';
import { toModelInfo, type ModelInfo } from './queries';
import { sceneDraftSchema } from './schema';

/**
 * Brouillon de la scène d'un chapitre (US-210 → US-214). Une scène est créée au premier enregistrement
 * (une par chapitre : `Scene3D.sectionId` unique) ; la publication passe par `publishOne({ type: 'Scene' })`,
 * qui exige modèle et rendu de secours (R12).
 */
async function checkMedia(tx: DbClient, id: string, types: MediaType[], field: string, message: string): Promise<void> {
  try {
    await assertMediaOfType(tx, id, types, field);
  } catch {
    throw new ValidationError({ [field]: [message] });
  }
}

export async function saveSceneDraft(raw: unknown): Promise<ActionResult<{ id: string }>> {
  try {
    const { user } = await assertCan('scenes');
    const { sectionId, ...draft } = sceneDraftSchema.parse(raw);
    const id = await db.$transaction(async (tx) => {
      const section = await tx.section.findUnique({ where: { id: sectionId }, select: { kind: true, scene: { select: { id: true, modelMediaId: true, fallbackMediaId: true } } } });
      if (!section) throw new NotFound('Chapitre introuvable', { id: sectionId });
      if (section.kind !== 'CHAPTER') throw new ValidationError({ sectionId: [t.notChapter] });
      // US-210 CA1, R13 : uniquement des GLB ; R12 : secours image ou vidéo.
      if (draft.modelMediaId) await checkMedia(tx, draft.modelMediaId, ['MODEL3D'], 'modelMediaId', t.modelType);
      if (draft.fallbackMediaId) await checkMedia(tx, draft.fallbackMediaId, ['IMAGE', 'VIDEO'], 'fallbackMediaId', t.fallbackType);

      const data = draft as unknown as Prisma.InputJsonValue;
      const scene = section.scene
        ? await tx.scene3D.update({ where: { id: section.scene.id }, data: { draftData: data } })
        : await tx.scene3D.create({ data: { sectionId, draftData: data, status: 'DRAFT' } });
      // Médias de la version publiée et du brouillon : aucun ne peut être supprimé tant qu'il sert.
      await syncMediaUsage(tx, 'Scene3D', scene.id, [
        { field: 'modelMediaId', mediaId: section.scene?.modelMediaId ?? null },
        { field: 'fallbackMediaId', mediaId: section.scene?.fallbackMediaId ?? null },
        { field: 'draft.modelMediaId', mediaId: draft.modelMediaId },
        { field: 'draft.fallbackMediaId', mediaId: draft.fallbackMediaId },
      ].filter((r): r is { field: string; mediaId: string } => Boolean(r.mediaId)));
      await audit(tx, { userId: user.id, action: section.scene ? 'DRAFT' : 'CREATE', entityType: 'Scene', entityId: scene.id, meta: { sectionId } });
      return scene.id;
    });
    refresh();
    return ok({ id });
  } catch (error) {
    return fail(error);
  }
}

/** Statistiques du modèle choisi (US-215) avant même l'enregistrement. */
export async function getModelInfo(raw: unknown): Promise<ActionResult<ModelInfo>> {
  try {
    await assertCan('scenes');
    const id = typeof raw === 'string' && raw.length <= 64 ? raw : '';
    const m = await db.media.findUnique({ where: { id }, select: { type: true, key: true, bytes: true, meta: true } });
    if (!m || m.type !== 'MODEL3D') throw new NotFound('Modèle introuvable', { id });
    return ok(toModelInfo(m));
  } catch (error) {
    return fail(error);
  }
}
