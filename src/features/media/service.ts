import 'server-only';
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { formatBytes, posterLimits, uploadLimits, type UploadKind } from '@/config/budgets';
import { ValidationError } from '@/core/errors';
import type { Prisma } from '@/generated/prisma/client';
import type { MediaType } from '@/generated/prisma/enums';
import { audit } from '@/server/audit';
import { db } from '@/server/db';
import { detectMime, inspectFile, type InspectResult } from '@/server/media/inspect';
import { matchesAspectRatio, processImage } from '@/server/media/process-image';
import { sanitizeSvg } from '@/server/media/sanitize-svg';
import { cdnUrl } from '@/server/storage/cdn';
import { extensionForMime, mediaKey, mediaPrefix, tmpUploadKey, type MediaKind } from '@/server/storage/keys';
import { deleteObject, deletePrefix, getObject, moveObject, putObject } from '@/server/storage/s3';
import { mediaCopy } from './copy';
import { cleanFileName, mediaTypeOfKind } from './rules';
import type { FinalizeMediaInput } from './schema';

/**
 * Finalisation d'un upload (architecture §3.2, étapes 4–5) : relit les objets déposés sous
 * `uploads/tmp/`, vérifie le vrai format, convertit, range sous `media/…` puis crée la ligne `Media`.
 * Tout refus supprime les objets temporaires (US-120 CA4) et les fichiers déjà écrits.
 */

export const newUploadId = (): string => randomBytes(16).toString('hex');
export const newMediaId = (): string => `m${randomBytes(12).toString('hex')}`;

const invalid = (message: string) => new ValidationError({ file: [message] }, message);

type Variants = Record<string, { key: string; bytes: number }>;

export type FinalizedMedia = {
  id: string;
  type: MediaType;
  name: string;
  alt: string;
  thumbUrl: string | null;
  /** Images : poids avant / après optimisation (US-121 CA3). */
  optimization: { beforeBytes: number; afterBytes: number; savedPercent: number } | null;
};

async function readTmp(uploadId: string): Promise<Buffer> {
  try {
    return await getObject(tmpUploadKey(uploadId));
  } catch (error) {
    const name = (error as { name?: string }).name;
    if (name === 'NoSuchKey' || name === 'NotFound') throw invalid(mediaCopy.uploadMissing);
    throw error;
  }
}

/** Contrôle d'un fichier ; les erreurs de format d'un modèle 3D reprennent le message de US-126 CA1. */
function inspect(buf: Buffer, kind: UploadKind): InspectResult {
  try {
    return inspectFile(buf, kind);
  } catch (error) {
    if (kind === 'MODEL3D' && error instanceof ValidationError && /format/i.test(error.message)) throw invalid(mediaCopy.model3dOnly);
    throw error;
  }
}

/** Poster extrait dans le navigateur : revérifié puis réencodé en WebP (≤ 1920 px, métadonnées retirées). */
async function processPoster(buf: Buffer): Promise<Buffer> {
  const mime = detectMime(buf);
  if (!mime || !(posterLimits.mimes as readonly string[]).includes(mime) || buf.length > posterLimits.maxBytes) {
    throw invalid('Image d’attente invalide');
  }
  return sharp(buf, { limitInputPixels: 50_000_000 }).rotate().resize({ width: 1920, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
}

function assertLottie(buf: Buffer, mime: string): void {
  if (mime !== 'application/json') return; // .lottie (zip) : lu par le lecteur dotLottie
  try {
    const json = JSON.parse(buf.toString('utf8')) as { v?: unknown; layers?: unknown };
    if (typeof json.v !== 'string' || !Array.isArray(json.layers)) throw new Error('lottie');
  } catch {
    throw invalid(mediaCopy.invalidLottie);
  }
}

export async function finalizeMedia(input: FinalizeMediaInput, userId: string): Promise<FinalizedMedia> {
  const { kind } = input;
  const type = mediaTypeOfKind[kind];
  if (kind === 'VIDEO_MOBILE') throw invalid(mediaCopy.badType);
  if (kind === 'VIDEO_DESKTOP' && !input.mobileUploadId) throw invalid(mediaCopy.mobileRequired);

  const id = newMediaId();
  const createdAt = new Date();
  const storageKind: MediaKind = type;
  const name = cleanFileName(input.name);
  const tmpIds = [input.uploadId, input.posterUploadId, input.mobileUploadId].filter((v): v is string => Boolean(v));
  let wrote = false;

  try {
    const buf = await readTmp(input.uploadId);
    const inspected = inspect(buf, kind);
    const { mime } = inspected;
    const key = (variant?: string) => mediaKey(storageKind, id, createdAt, variant);

    let record: Omit<Prisma.MediaUncheckedCreateInput, 'id' | 'type' | 'name' | 'uploadedById' | 'createdAt'>;
    let optimization: FinalizedMedia['optimization'] = null;
    let thumbKey: string | null = null;

    switch (type) {
      case 'IMAGE': {
        const processed = await processImage(buf);
        if (kind === 'PROJECT_FALLBACK_IMAGE' && !matchesAspectRatio(processed.width, processed.height, uploadLimits.PROJECT_FALLBACK_IMAGE.aspectRatio)) {
          throw invalid(mediaCopy.notFallbackRatio);
        }
        const originalKey = key(`original.${extensionForMime[mime] ?? 'bin'}`);
        wrote = true;
        await moveObject(tmpUploadKey(input.uploadId), originalKey, mime);
        const variants: Variants = {};
        await Promise.all(
          processed.variants.map(async (v) => {
            const k = key(v.name);
            await putObject(k, v.buffer, `image/${v.format}`);
            variants[v.name] = { key: k, bytes: v.bytes };
          }),
        );
        const reference = variants['1280w.webp']?.bytes ?? buf.length;
        optimization = { beforeBytes: buf.length, afterBytes: reference, savedPercent: processed.savedPercent };
        record = { key: originalKey, mime, bytes: buf.length, width: processed.width, height: processed.height, variants };
        thumbKey = originalKey;
        break;
      }

      case 'VIDEO': {
        const variants: Variants = {};
        const ext = extensionForMime[mime] ?? 'mp4';
        const desktopKey = key(`desktop.${ext}`);

        let mobile: { buf: Buffer; mime: string } | null = null;
        if (input.mobileUploadId) {
          const mobileBuf = await readTmp(input.mobileUploadId);
          mobile = { buf: mobileBuf, mime: inspect(mobileBuf, 'VIDEO_MOBILE').mime };
        }
        const poster = input.posterUploadId ? await processPoster(await readTmp(input.posterUploadId)) : null;

        wrote = true;
        await moveObject(tmpUploadKey(input.uploadId), desktopKey, mime);
        variants.desktop = { key: desktopKey, bytes: buf.length };
        if (mobile && input.mobileUploadId) {
          const mobileKey = key(`mobile.${extensionForMime[mobile.mime] ?? 'mp4'}`);
          await moveObject(tmpUploadKey(input.mobileUploadId), mobileKey, mobile.mime);
          variants.mobile = { key: mobileKey, bytes: mobile.buf.length };
        }
        let posterKey: string | null = null;
        if (poster) {
          posterKey = key('poster.webp');
          await putObject(posterKey, poster, 'image/webp');
          variants.poster = { key: posterKey, bytes: poster.length };
        }
        record = {
          key: desktopKey,
          mime,
          bytes: buf.length,
          durationMs: inspected.durationMs ?? input.durationMs ?? null,
          width: input.width ?? null,
          height: input.height ?? null,
          variants,
          posterKey,
        };
        thumbKey = posterKey;
        break;
      }

      case 'ICON': {
        const clean = sanitizeSvg(buf.toString('utf8'));
        const iconKey = key();
        wrote = true;
        await putObject(iconKey, clean, 'image/svg+xml');
        record = { key: iconKey, mime, bytes: Buffer.byteLength(clean), variants: {} };
        thumbKey = iconKey;
        break;
      }

      case 'ANIMATION': {
        assertLottie(buf, mime);
        const animKey = key();
        wrote = true;
        await moveObject(tmpUploadKey(input.uploadId), animKey, mime);
        record = { key: animKey, mime, bytes: buf.length, variants: {} };
        break;
      }

      case 'MODEL3D': {
        const modelKey = key();
        wrote = true;
        await moveObject(tmpUploadKey(input.uploadId), modelKey, mime);
        record = { key: modelKey, mime, bytes: buf.length, variants: {}, meta: inspected.meta ?? undefined };
        break;
      }
    }

    await db.$transaction(async (tx) => {
      await tx.media.create({ data: { id, type, name, uploadedById: userId, createdAt, ...record } });
      await audit(tx, { userId, action: 'MEDIA_UPLOAD', entityType: 'Media', entityId: id, meta: { type, name, bytes: record.bytes } });
    });

    // Objets temporaires restants (déjà déplacés pour la plupart).
    await Promise.allSettled(tmpIds.map((u) => deleteObject(tmpUploadKey(u))));
    return { id, type, name, alt: '', thumbUrl: thumbKey ? cdnUrl(thumbKey) : null, optimization };
  } catch (error) {
    await Promise.allSettled(tmpIds.map((u) => deleteObject(tmpUploadKey(u))));
    if (wrote) await deletePrefix(mediaPrefix(storageKind, id, createdAt)).catch(() => undefined);
    throw error;
  }
}

/** Message de refus d'un upload déclaré trop lourd (avant l'envoi, US-120 CA2). */
export const tooLargeMessage = (maxBytes: number) => mediaCopy.tooLarge(formatBytes(maxBytes));
