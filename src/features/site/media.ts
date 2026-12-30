import 'server-only';
import type { MediaType } from '@/generated/prisma/enums';
import type { DbClient } from '@/server/db';
import { collectMediaRefs } from '@/server/media/usage';
import { cdnUrl } from '@/server/storage/cdn';

/**
 * Média prêt à afficher côté site : URLs CloudFront résolues sur le serveur
 * (aucune clé S3 ni variable d'environnement serveur n'atteint le navigateur).
 */
export type MediaAsset = {
  id: string;
  type: MediaType;
  alt: string;
  /** Original (images : le loader `next/image` en dérive les variantes AVIF/WebP). */
  url: string;
  width: number | null;
  height: number | null;
  posterUrl: string | null;
  /** Vidéos : 1080p (desktop) et 540p (mobile, qualité moyenne — US-183). */
  desktopUrl: string | null;
  mobileUrl: string | null;
};

export type MediaMap = Record<string, MediaAsset>;

function variantKey(variants: unknown, name: string): string | null {
  if (!variants || typeof variants !== 'object') return null;
  const v = (variants as Record<string, unknown>)[name];
  return v && typeof v === 'object' && typeof (v as { key?: unknown }).key === 'string' ? (v as { key: string }).key : null;
}

/** Résout tous les médias référencés par un ensemble de contenus (une seule requête). */
export async function resolveMedia(db: DbClient, ...contents: unknown[]): Promise<MediaMap> {
  const ids = [...new Set(contents.flatMap((c) => collectMediaRefs(c).map((r) => r.mediaId)))];
  if (!ids.length) return {};
  const rows = await db.media.findMany({
    where: { id: { in: ids } },
    select: { id: true, type: true, key: true, alt: true, width: true, height: true, posterKey: true, variants: true },
  });
  const map: MediaMap = {};
  for (const m of rows) {
    const poster = m.posterKey ?? variantKey(m.variants, 'poster');
    const desktop = variantKey(m.variants, 'desktop');
    const mobile = variantKey(m.variants, 'mobile');
    map[m.id] = {
      id: m.id,
      type: m.type,
      alt: m.alt,
      url: cdnUrl(m.key),
      width: m.width,
      height: m.height,
      posterUrl: poster ? cdnUrl(poster) : null,
      desktopUrl: m.type === 'VIDEO' ? cdnUrl(desktop ?? m.key) : null,
      mobileUrl: m.type === 'VIDEO' && mobile ? cdnUrl(mobile) : null,
    };
  }
  return map;
}
