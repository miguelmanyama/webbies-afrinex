import { mediaServedBudget, posterLimits, uploadLimits, type UploadKind } from '@/config/budgets';
import type { MediaType } from '@/generated/prisma/enums';
import type { MediaFilters } from './schema';

/** Règles pures de la médiathèque (testées). */

/** Type de média créé par un type d'upload. */
export const mediaTypeOfKind: Record<UploadKind, MediaType> = {
  IMAGE: 'IMAGE',
  VIDEO_DESKTOP: 'VIDEO',
  VIDEO_MOBILE: 'VIDEO',
  PROJECT_FALLBACK_IMAGE: 'IMAGE',
  PROJECT_FALLBACK_VIDEO: 'VIDEO',
  ICON: 'ICON',
  ANIMATION: 'ANIMATION',
  MODEL3D: 'MODEL3D',
};

/** Type d'upload proposé par la médiathèque pour chaque type de média. */
export const libraryKindOf: Record<MediaType, UploadKind> = {
  IMAGE: 'IMAGE',
  VIDEO: 'VIDEO_DESKTOP',
  ICON: 'ICON',
  ANIMATION: 'ANIMATION',
  MODEL3D: 'MODEL3D',
};

export type UploadLimit = { maxBytes: number; mimes: readonly string[] };

/**
 * Limite applicable à un fichier selon son rôle dans l'upload :
 * poster d'une vidéo, version mobile (uniquement pour une vidéo desktop), ou fichier principal.
 * `null` = combinaison refusée.
 */
export function uploadLimitFor(kind: UploadKind, role: 'file' | 'poster' | 'mobile'): UploadLimit | null {
  if (role === 'poster') return mediaTypeOfKind[kind] === 'VIDEO' ? posterLimits : null;
  if (role === 'mobile') return kind === 'VIDEO_DESKTOP' ? uploadLimits.VIDEO_MOBILE : null;
  if (kind === 'VIDEO_MOBILE') return null; // jamais seule : toujours accompagnée de la version desktop
  return uploadLimits[kind];
}

/** Nom affiché d'un fichier : sans chemin, sans caractères de contrôle. */
export function cleanFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? '';
  return base.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 200) || 'fichier';
}

type Weighted = { type: MediaType; bytes: number; variants: unknown };

function variantBytes(variants: unknown, name: string): number | undefined {
  if (!variants || typeof variants !== 'object') return undefined;
  const v = (variants as Record<string, unknown>)[name];
  return v && typeof v === 'object' && typeof (v as { bytes?: unknown }).bytes === 'number' ? (v as { bytes: number }).bytes : undefined;
}

/** Octets réellement servis (même règle que le budget de page, `server/perf-budget.ts`). */
export function servedMediaBytes(m: Weighted): number {
  if (m.type === 'IMAGE') return variantBytes(m.variants, '1280w.webp') ?? m.bytes;
  if (m.type === 'VIDEO') return (variantBytes(m.variants, 'desktop') ?? m.bytes) + (variantBytes(m.variants, 'poster') ?? 0);
  return m.bytes;
}

/** US-124 CA3 : média au-delà du budget de son type. */
export const isOverMediaBudget = (m: Weighted): boolean => servedMediaBytes(m) > mediaServedBudget[m.type];

/** Liste des versions stockées d'un média (`{ "1280w.webp": { key, bytes } }` → noms et poids). */
export function listVariants(variants: unknown): Array<{ name: string; bytes: number }> {
  if (!variants || typeof variants !== 'object') return [];
  return Object.entries(variants as Record<string, unknown>).flatMap(([name, v]) =>
    v && typeof v === 'object' && typeof (v as { bytes?: unknown }).bytes === 'number' ? [{ name, bytes: (v as { bytes: number }).bytes }] : [],
  );
}

/** « 1 min 05 » / « 12 s » */
export function formatDuration(ms: number): string {
  const total = Math.round(ms / 1000);
  if (total < 60) return `${total} s`;
  return `${Math.floor(total / 60)} min ${String(total % 60).padStart(2, '0')}`;
}

/** URL de la médiathèque avec les filtres courants modifiés (US-123 CA3 : état dans l'URL). */
export function mediaHref(base: string, current: Partial<MediaFilters>, patch: Partial<Record<keyof MediaFilters, string | number | null>>): string {
  const merged: Record<string, string | number | null | undefined> = { type: current.type, q: current.q, page: current.page, media: current.media, ...patch };
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(merged)) {
    if (value === undefined || value === null || value === '') continue;
    if (key === 'page' && Number(value) <= 1) continue;
    params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}
