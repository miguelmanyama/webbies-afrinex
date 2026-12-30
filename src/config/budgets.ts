/**
 * Budgets de performance et limites d'upload (architecture §3.2, R13, R19, US-073, US-242).
 * Le budget de poids de page est provisoire : à confirmer avec Afrinex.
 */
const KB = 1024;
const MB = 1024 * KB;

export const uploadLimits = {
  IMAGE: { maxBytes: 15 * MB, mimes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] },
  VIDEO_DESKTOP: { maxBytes: 8 * MB, maxDurationMs: 30_000, mimes: ['video/mp4', 'video/webm'] },
  VIDEO_MOBILE: { maxBytes: 4 * MB, maxDurationMs: 30_000, mimes: ['video/mp4', 'video/webm'] },
  PROJECT_FALLBACK_IMAGE: { maxBytes: 5 * MB, aspectRatio: 16 / 9, mimes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] },
  PROJECT_FALLBACK_VIDEO: { maxBytes: 5 * MB, maxDurationMs: 10_000, mimes: ['video/mp4'] },
  ICON: { maxBytes: 200 * KB, mimes: ['image/svg+xml'] },
  ANIMATION: { maxBytes: 1 * MB, mimes: ['application/zip', 'application/json'] },
  // glTF binaire autonome uniquement : un .gltf JSON référence des fichiers externes (.bin, textures)
  // qu'un upload unique ne peut pas transporter — le convertir en GLB avant import (R13, US-126).
  MODEL3D: { maxBytes: 5 * MB, mimes: ['model/gltf-binary'] },
} as const;

export type UploadKind = keyof typeof uploadLimits;

/** Image d'attente d'une vidéo, extraite dans le navigateur (US-122 CA2). */
export const posterLimits = { maxBytes: 2 * MB, mimes: ['image/webp', 'image/jpeg', 'image/png'] } as const;

/**
 * Poids servi au-delà duquel un média est signalé en rouge dans la médiathèque (US-124 CA3) :
 * variante 1280w.webp pour une image, fichier desktop + poster pour une vidéo, fichier entier sinon.
 */
export const mediaServedBudget = {
  IMAGE: 500 * KB,
  VIDEO: 8 * MB,
  ICON: 200 * KB,
  ANIMATION: 1 * MB,
  MODEL3D: 5 * MB,
} as const;

/** Largeurs des variantes générées par sharp (AVIF + WebP). */
export const imageWidths = [640, 1280, 2560] as const;

export const budgets = {
  /** Poids total estimé de la page d'accueil (images, vidéos, modèles, scripts) au-delà duquel une alerte s'affiche. */
  pageBytes: 12 * MB,
  /** Estimation forfaitaire du JavaScript du site public, ajoutée au poids des médias. */
  scriptBytes: 450 * KB,
  /** Indicateur de performance d'une scène 3D (US-215). */
  scene: {
    triangles: { ok: 150_000, warn: 400_000 },
    textures: { ok: 8, warn: 16 },
  },
  /** Aperçus live simultanés et distance de préchargement (US-053). */
  projectPreview: { maxConcurrent: 2, preloadDistancePx: 120, iframeTimeoutMs: 4000 },
  /** Qualité adaptative (US-183). */
  quality: { minFps: 40, lowFpsWindowMs: 3000 },
} as const;

export const formatBytes = (bytes: number): string => {
  if (bytes < KB) return `${bytes} o`;
  if (bytes < MB) return `${Math.round(bytes / KB)} Ko`;
  return `${(bytes / MB).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`;
};
