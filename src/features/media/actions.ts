'use server';
import { revalidatePath } from 'next/cache';
import type { MediaPickerItem } from '@/components/cms/AfxMediaPicker';
import type { UploadTicket } from '@/components/cms/AfxUploader';
import { cmsRoutes } from '@/config/routes';
import { fail, ok, type ActionResult } from '@/core/action-result';
import { Conflict, NotFound, ValidationError } from '@/core/errors';
import { audit } from '@/server/audit';
import { assertCan } from '@/server/auth/guards';
import { db } from '@/server/db';
import { mediaPrefix, tmpUploadKey } from '@/server/storage/keys';
import { deletePrefix, presignPut } from '@/server/storage/s3';
import { mediaCopy } from './copy';
import { searchPickerMedia } from './queries';
import { uploadLimitFor } from './rules';
import { altSchema, finalizeSchema, mediaRefSchema, pickerQuerySchema, uploadRequestSchema } from './schema';
import { finalizeMedia, newUploadId, tooLargeMessage, type FinalizedMedia } from './service';

/**
 * Médiathèque (US-120 → US-127). Chaque action commence par `assertCan('media')`
 * (refus sans écriture), puis valide son entrée avec zod.
 */

const invalid = (message: string) => new ValidationError({ file: [message] }, message);

/** Étapes 1–2 : contrôle du type et du poids déclarés, puis URL PUT présignée de 5 min vers `uploads/tmp/`. */
export async function createUpload(raw: unknown): Promise<ActionResult<UploadTicket>> {
  try {
    await assertCan('media');
    const req = uploadRequestSchema.parse(raw);
    const limit = uploadLimitFor(req.kind, req.role);
    if (!limit) throw invalid(mediaCopy.badType);
    if (!limit.mimes.includes(req.type)) throw invalid(req.kind === 'MODEL3D' ? mediaCopy.model3dOnly : mediaCopy.badType);
    if (req.size > limit.maxBytes) throw invalid(tooLargeMessage(limit.maxBytes));

    const uploadId = newUploadId();
    const url = await presignPut(tmpUploadKey(uploadId), { contentType: req.type, contentLength: req.size });
    return ok({ uploadId, url });
  } catch (error) {
    return fail(error);
  }
}

/** Étapes 4–5 : inspection, conversion, rangement et création du média. */
export async function finalizeUpload(raw: unknown): Promise<ActionResult<FinalizedMedia>> {
  try {
    const { user } = await assertCan('media');
    const input = finalizeSchema.parse(raw);
    const media = await finalizeMedia(input, user.id);
    revalidatePath(cmsRoutes.media);
    return ok(media);
  } catch (error) {
    if (!(error instanceof ValidationError)) console.error('[media] finalisation impossible', error);
    return fail(error);
  }
}

/** US-124 CA1 : texte alternatif modifiable (s'applique partout où le média est utilisé). */
export async function updateAlt(raw: unknown): Promise<ActionResult> {
  try {
    const { user } = await assertCan('media');
    const { mediaId, alt } = altSchema.parse(raw);
    await db.$transaction(async (tx) => {
      const res = await tx.media.updateMany({ where: { id: mediaId }, data: { alt } });
      if (!res.count) throw new NotFound(mediaCopy.notFound);
      await audit(tx, { userId: user.id, action: 'UPDATE', entityType: 'Media', entityId: mediaId, meta: { field: 'alt' } });
    });
    revalidatePath(cmsRoutes.media);
    return ok();
  } catch (error) {
    return fail(error);
  }
}

/**
 * US-125 : refus tant que `MediaUsage` référence le média ; sinon suppression de la ligne,
 * puis de tous ses objets S3 (original et variantes), et inscription au journal.
 */
export async function deleteMedia(raw: unknown): Promise<ActionResult> {
  try {
    const { user } = await assertCan('media');
    const { mediaId } = mediaRefSchema.parse(raw);
    const media = await db.$transaction(async (tx) => {
      const m = await tx.media.findUnique({ where: { id: mediaId }, select: { id: true, type: true, name: true, createdAt: true, _count: { select: { usages: true } } } });
      if (!m) throw new NotFound(mediaCopy.notFound);
      if (m._count.usages > 0) throw new Conflict(mediaCopy.inUse(m._count.usages), { usages: m._count.usages });
      await tx.media.delete({ where: { id: mediaId } });
      await audit(tx, { userId: user.id, action: 'MEDIA_DELETE', entityType: 'Media', entityId: mediaId, meta: { name: m.name, type: m.type } });
      return m;
    });
    // Après validation de la suppression en base : un objet orphelin est préférable à une ligne sans fichier.
    await deletePrefix(mediaPrefix(media.type, media.id, media.createdAt)).catch((error) => {
      console.error(`[media] fichiers du média ${media.id} non supprimés`, error);
    });
    revalidatePath(cmsRoutes.media);
    return ok();
  } catch (error) {
    return fail(error);
  }
}

/** Sélecteur de médias (US-127), utilisé par tous les formulaires du CMS. */
export async function searchMedia(raw: unknown): Promise<ActionResult<MediaPickerItem[]>> {
  try {
    await assertCan('media');
    return ok(await searchPickerMedia(pickerQuerySchema.parse(raw ?? {})));
  } catch (error) {
    return fail(error);
  }
}
