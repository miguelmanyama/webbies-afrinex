import 'server-only';

/**
 * Convention de clés S3 (architecture §3.2). Un média remplacé reçoit un nouvel id,
 * donc une nouvelle clé : aucun objet n'est jamais écrasé (cache CloudFront immuable).
 *
 *   uploads/tmp/{uploadId}
 *   media/images/{yyyy}/{mediaId}/{original.ext | 640w.avif | …}
 *   media/videos/{yyyy}/{mediaId}/{desktop.mp4 | mobile.mp4 | poster.webp}
 *   media/icons/{mediaId}.svg · media/animations/{mediaId}.lottie · media/models/{mediaId}.glb
 */
export type MediaKind = 'IMAGE' | 'VIDEO' | 'ICON' | 'ANIMATION' | 'MODEL3D';

const SAFE_ID = /^[a-z0-9_-]{8,64}$/i;
const SAFE_VARIANT = /^[a-z0-9][a-z0-9._-]{0,63}$/i;

function assertId(id: string, label = 'identifiant'): void {
  if (!SAFE_ID.test(id)) throw new Error(`${label} de média invalide : ${id}`);
}

export const TMP_PREFIX = 'uploads/tmp/';

export function tmpUploadKey(uploadId: string): string {
  assertId(uploadId, "Identifiant d'upload");
  return `${TMP_PREFIX}${uploadId}`;
}

export const isTmpUploadKey = (key: string): boolean =>
  key.startsWith(TMP_PREFIX) && SAFE_ID.test(key.slice(TMP_PREFIX.length));

const singleFile: Partial<Record<MediaKind, { folder: string; ext: string }>> = {
  ICON: { folder: 'icons', ext: 'svg' },
  ANIMATION: { folder: 'animations', ext: 'lottie' },
  MODEL3D: { folder: 'models', ext: 'glb' },
};

const folders: Partial<Record<MediaKind, string>> = { IMAGE: 'images', VIDEO: 'videos' };

/** Préfixe à supprimer avec le média (dossier pour images/vidéos, fichier unique sinon). */
export function mediaPrefix(kind: MediaKind, mediaId: string, createdAt: Date): string {
  assertId(mediaId);
  const single = singleFile[kind];
  if (single) return `media/${single.folder}/${mediaId}.${single.ext}`;
  return `media/${folders[kind]}/${createdAt.getUTCFullYear()}/${mediaId}/`;
}

/**
 * Clé d'un fichier de média. `variant` est requis pour images et vidéos
 * (`original.png`, `1280w.webp`, `desktop.mp4`, `poster.webp`) et ignoré pour les autres types.
 */
export function mediaKey(kind: MediaKind, mediaId: string, createdAt: Date, variant?: string): string {
  const prefix = mediaPrefix(kind, mediaId, createdAt);
  if (singleFile[kind]) return prefix;
  if (!variant || !SAFE_VARIANT.test(variant) || variant.includes('..')) {
    throw new Error(`Variante de média invalide : ${variant ?? '(vide)'}`);
  }
  return `${prefix}${variant}`;
}

/** Extension de l'original à partir du MIME réel (après inspection). */
export const extensionForMime: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'model/gltf-binary': 'glb',
  'application/zip': 'lottie',
  'application/json': 'json',
};
