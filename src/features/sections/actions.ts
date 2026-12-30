'use server';
import { refresh } from 'next/cache';
import { fail, ok, type ActionResult } from '@/core/action-result';
import { NotFound, ValidationError } from '@/core/errors';
import { validateTarget } from '@/features/preview/pending';
import { changedFields, stableJson } from '@/features/preview/rules';
import { Prisma } from '@/generated/prisma/client';
import { audit } from '@/server/audit';
import { assertCan } from '@/server/auth/guards';
import { db } from '@/server/db';
import { collectMediaRefs, syncMediaUsage } from '@/server/media/usage';
import { sectionsCopy } from './copy';
import { scheduleErrors, statusAfterSchedule } from './rules';
import { cmsSectionSchemas, parseSectionData, saveDraftSchema, scheduleSchema, sectionIdSchema } from './schema';

/**
 * Sections et chapitres (US-081 → US-084). Chaque action commence par `assertCan('content')`.
 * Les écritures ne touchent que le brouillon et la planification : aucune invalidation du cache
 * du site (US-243 CA3) ; la publication passe par `features/preview/actions.ts` (US-132).
 */

/** US-081, US-083 : enregistre le brouillon (autosauvegarde ou bouton). Un brouillon identique au publié est effacé. */
export async function saveSectionDraft(raw: unknown): Promise<ActionResult<{ savedAt: string; hasDraft: boolean }>> {
  try {
    const { user } = await assertCan('content');
    const { id, data } = saveDraftSchema.parse(raw);
    const row = await db.section.findUnique({ where: { id }, select: { kind: true, data: true, draftData: true } });
    if (!row) throw new NotFound(sectionsCopy.notFound);

    const draft = parseSectionData(row.kind, data); // US-081 CA4 : champ fautif signalé (fieldErrors)
    // Comparaison sur le publié normalisé (valeurs par défaut appliquées), pas sur le JSON brut.
    const publishedNorm = cmsSectionSchemas[row.kind].safeParse(row.data);
    const sameAsPublished = stableJson(draft) === stableJson(publishedNorm.success ? publishedNorm.data : row.data);
    const hadDraft = row.draftData !== null;

    await db.$transaction(async (tx) => {
      await tx.section.update({
        where: { id },
        data: { draftData: sameAsPublished ? Prisma.DbNull : (draft as Prisma.InputJsonValue) },
      });
      // US-082 CA4 : l'ancien média reste utilisé par la version publiée jusqu'à publication.
      await syncMediaUsage(tx, 'Section', id, [...collectMediaRefs(row.data), ...(sameAsPublished ? [] : collectMediaRefs(draft))]);
      await audit(tx, {
        userId: user.id,
        action: 'DRAFT',
        entityType: 'Section',
        entityId: id,
        meta: { fields: changedFields(row.draftData ?? row.data, draft) },
      });
    });

    // Statut de la liste (« Brouillon ») : rafraîchi seulement s'il change, sans invalider le cache du site.
    if (hadDraft === sameAsPublished) refresh();
    return ok({ savedAt: new Date().toISOString(), hasDraft: !sameAsPublished });
  } catch (error) {
    return fail(error);
  }
}

/** US-084 : programme la publication du brouillon et / ou le retrait de la section (heure de Douala côté client). */
export async function scheduleSection(raw: unknown): Promise<ActionResult> {
  try {
    const { user } = await assertCan('content');
    const { id, publishAt, unpublishAt } = scheduleSchema.parse(raw);
    const row = await db.section.findUnique({ where: { id }, select: { status: true, publishAt: true, unpublishAt: true } });
    if (!row) throw new NotFound(sectionsCopy.notFound);

    const errors = scheduleErrors(
      { publishAt, unpublishAt },
      { now: new Date(), published: row.status === 'PUBLISHED', previous: { publishAt: row.publishAt, unpublishAt: row.unpublishAt } },
    );
    if (Object.keys(errors).length) throw new ValidationError(errors, Object.values(errors)[0]?.[0]);

    // Une publication programmée d'un contenu invalide échouerait au tick : refusée dès maintenant (US-132 CA4).
    if (publishAt) {
      const reason = await validateTarget({ type: 'Section', id });
      if (reason) throw new ValidationError({ publishAt: [sectionsCopy.scheduleInvalid(reason)] }, sectionsCopy.scheduleInvalid(reason));
    }

    await db.$transaction(async (tx) => {
      await tx.section.update({ where: { id }, data: { publishAt, unpublishAt, status: statusAfterSchedule(row.status, publishAt) } });
      await audit(tx, {
        userId: user.id,
        action: 'SCHEDULE',
        entityType: 'Section',
        entityId: id,
        meta: { publishAt: publishAt?.toISOString() ?? null, unpublishAt: unpublishAt?.toISOString() ?? null },
      });
    });
    refresh();
    return ok();
  } catch (error) {
    return fail(error);
  }
}

/** Supprime la planification d'une section (le brouillon est conservé). */
export async function clearSectionSchedule(raw: unknown): Promise<ActionResult> {
  try {
    const { user } = await assertCan('content');
    const { id } = sectionIdSchema.parse(raw);
    await db.$transaction(async (tx) => {
      const row = await tx.section.findUnique({ where: { id }, select: { status: true } });
      if (!row) throw new NotFound(sectionsCopy.notFound);
      await tx.section.update({ where: { id }, data: { publishAt: null, unpublishAt: null, status: statusAfterSchedule(row.status, null) } });
      await audit(tx, { userId: user.id, action: 'SCHEDULE', entityType: 'Section', entityId: id, meta: { cleared: true } });
    });
    refresh();
    return ok();
  } catch (error) {
    return fail(error);
  }
}
