import 'server-only';
import type { DbClient } from '@/server/db';

/** Référence d'un média par un champ d'une entité (`field` = chemin dans le JSON, ex. `items.2.mediaId`). */
export type MediaRef = { field: string; mediaId: string };

const MEDIA_FIELD = /(^|[a-z])(media|logo|poster|video|fallbackMedia|modelMedia|ogImage)Id$/i;

/**
 * Collecte récursivement les identifiants de médias d'un JSON de contenu :
 * toute clé se terminant par `MediaId` / `mediaId` / `logoId`… dont la valeur est une chaîne non vide.
 * Les tableaux d'identifiants (`mediaIds: [...]`) sont aussi pris en compte.
 */
export function collectMediaRefs(value: unknown, path = ''): MediaRef[] {
  if (Array.isArray(value)) return value.flatMap((v, i) => collectMediaRefs(v, path ? `${path}.${i}` : String(i)));
  if (!value || typeof value !== 'object') return [];
  const refs: MediaRef[] = [];
  for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
    const field = path ? `${path}.${key}` : key;
    if (MEDIA_FIELD.test(key) && typeof v === 'string' && v) refs.push({ field, mediaId: v });
    // Icône importée (US-194 CA3) : `icon: "media:<id>"`.
    else if (key === 'icon' && typeof v === 'string' && v.startsWith('media:') && v.length > 6) refs.push({ field, mediaId: v.slice(6) });
    else if (/mediaIds$/i.test(key) && Array.isArray(v)) {
      v.forEach((id, i) => typeof id === 'string' && id && refs.push({ field: `${field}.${i}`, mediaId: id }));
    } else refs.push(...collectMediaRefs(v, field));
  }
  return refs;
}

/**
 * Aligne `MediaUsage` sur les références actuelles d'une entité (brouillon et publié confondus) :
 * supprime les usages disparus, ajoute les nouveaux. À appeler dans la transaction d'écriture.
 */
export async function syncMediaUsage(tx: DbClient, entityType: string, entityId: string, refs: MediaRef[]): Promise<void> {
  const unique = [...new Map(refs.map((r) => [`${r.mediaId}|${r.field}`, r])).values()];
  await tx.mediaUsage.deleteMany({
    where: {
      entityType,
      entityId,
      NOT: unique.length ? { OR: unique.map((r) => ({ mediaId: r.mediaId, field: r.field })) } : undefined,
    },
  });
  if (unique.length) {
    await tx.mediaUsage.createMany({
      data: unique.map((r) => ({ entityType, entityId, field: r.field, mediaId: r.mediaId })),
      skipDuplicates: true,
    });
  }
}

/** Supprime tous les usages d'une entité supprimée. */
export async function clearMediaUsage(tx: DbClient, entityType: string, entityId: string): Promise<void> {
  await tx.mediaUsage.deleteMany({ where: { entityType, entityId } });
}
