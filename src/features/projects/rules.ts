import { formatBytes, uploadLimits } from '@/config/budgets';
import type { MediaType } from '@/generated/prisma/enums';

/** Règles pures des projets (testées) : aperçu de secours (US-112, R15) et vérification d'intégration (US-111). */

export type FallbackCandidate = { type: MediaType; mime: string; bytes: number; width: number | null; height: number | null; durationMs: number | null };

const IMG = uploadLimits.PROJECT_FALLBACK_IMAGE;
const VID = uploadLimits.PROJECT_FALLBACK_VIDEO;

/** Même tolérance que l'import (`server/media/process-image.ts`) : ±2 %. */
const isRatio = (w: number, h: number, ratio: number) => h > 0 && Math.abs(w / h - ratio) / ratio <= 0.02;

/**
 * Raison du refus d'un média comme aperçu de secours, ou `null` s'il convient (US-112 CA1, CA3) :
 * image 16:9 (JPG, PNG, WebP, AVIF) ou vidéo MP4 de 10 s au plus, 5 Mo au plus dans les deux cas.
 * S'applique aussi à un média déjà présent dans la médiathèque.
 */
export function fallbackProblem(m: FallbackCandidate): string | null {
  if (m.type === 'IMAGE') {
    if (m.bytes > IMG.maxBytes) return `Aperçu trop lourd (maximum ${formatBytes(IMG.maxBytes)})`;
    if (!m.width || !m.height || !isRatio(m.width, m.height, IMG.aspectRatio)) return 'L’aperçu de secours doit être une image au format 16:9';
    return null;
  }
  if (m.type === 'VIDEO') {
    if (!(VID.mimes as readonly string[]).includes(m.mime)) return 'La vidéo d’aperçu doit être au format MP4';
    if (m.bytes > VID.maxBytes) return `Aperçu trop lourd (maximum ${formatBytes(VID.maxBytes)})`;
    if (m.durationMs === null || m.durationMs > VID.maxDurationMs) return `Vidéo trop longue (maximum ${VID.maxDurationMs / 1000} s)`;
    return null;
  }
  return 'Choisissez une image ou une vidéo';
}

/** Adresse comparée sans différence de casse ni barre finale : un changement relance la vérification (US-113 CA2). */
export const sameUrl = (a: string | null | undefined, b: string | null | undefined): boolean =>
  !!a && !!b && a.trim().replace(/\/+$/, '').toLowerCase() === b.trim().replace(/\/+$/, '').toLowerCase();

/** Refus bloquants de la vérification : URL non HTTPS ou adresse privée (US-111 CA3). Les autres retombent sur le secours. */
export const isBlockingRefusal = (reason: string): boolean => reason === 'INVALID_URL' || reason === 'BLOCKED_ADDRESS';
