import 'server-only';
import { budgets } from '@/config/budgets';

/**
 * Poids estimé de la page d'accueil (US-242, US-073) : somme des médias référencés par le site
 * publié, comptés tels qu'un visiteur desktop les télécharge, plus un forfait JavaScript.
 */
export type MediaWeight = {
  id: string;
  type: 'IMAGE' | 'VIDEO' | 'ICON' | 'ANIMATION' | 'MODEL3D';
  bytes: number;
  /** `{ "1280w.webp": { key, bytes }, "desktop": { key, bytes }, "poster": … }` */
  variants: unknown;
};

export type PageWeight = {
  pageBytes: number;
  overBudget: boolean;
  /** Média le plus lourd et sa part du total (alerte du tableau de bord, US-073). */
  heaviest: { mediaId: string; bytes: number; share: number } | null;
};

function variantBytes(variants: unknown, name: string): number | undefined {
  if (!variants || typeof variants !== 'object') return undefined;
  const v = (variants as Record<string, unknown>)[name];
  if (v && typeof v === 'object' && typeof (v as { bytes?: unknown }).bytes === 'number') return (v as { bytes: number }).bytes;
  return undefined;
}

/** Octets réellement servis pour un média sur desktop. */
export function servedBytes(media: MediaWeight): number {
  switch (media.type) {
    case 'IMAGE':
      return variantBytes(media.variants, '1280w.webp') ?? media.bytes;
    case 'VIDEO':
      return (variantBytes(media.variants, 'desktop') ?? media.bytes) + (variantBytes(media.variants, 'poster') ?? 0);
    default:
      return media.bytes;
  }
}

export function computePageBytes(
  mediaIds: Iterable<string>,
  media: ReadonlyMap<string, MediaWeight>,
  opts: { scriptBytes?: number; budget?: number } = {},
): PageWeight {
  const scriptBytes = opts.scriptBytes ?? budgets.scriptBytes;
  const budget = opts.budget ?? budgets.pageBytes;
  let total = scriptBytes;
  let heaviest: { mediaId: string; bytes: number } | null = null;

  for (const id of new Set(mediaIds)) {
    const m = media.get(id);
    if (!m) continue; // média supprimé : ignoré (la restauration le signale séparément)
    const bytes = servedBytes(m);
    total += bytes;
    if (!heaviest || bytes > heaviest.bytes) heaviest = { mediaId: id, bytes };
  }

  return {
    pageBytes: total,
    overBudget: total > budget,
    heaviest: heaviest ? { ...heaviest, share: Math.round((heaviest.bytes / total) * 100) } : null,
  };
}
