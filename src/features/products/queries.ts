import 'server-only';
import type { MediaPickerItem } from '@/components/cms/AfxMediaPicker';
import { getProductBadges } from '@/features/campaigns/queries';
import type { ItemState } from '@/features/collections/schema';
import { getPickerItems } from '@/features/media/queries';
import { draftOrder } from '@/server/content/collections';
import { db } from '@/server/db';

/** Lecture CMS des produits (US-090 → US-093), dans l'ordre courant (brouillon s'il existe). À appeler après le contrôle d'accès. */

export type ProductValues = { name: string; description: string; icon: string; mediaId: string };

export type ProductBadgeInfo = { campaignId: string; campaignName: string; kind: 'PROMO' | 'NEW'; endsAt: string };

export type ProductRow = ItemState & {
  values: ProductValues;
  media: MediaPickerItem | null;
  /** Badge défini par une campagne en cours ou à venir (US-091 CA3), en lecture seule. */
  badge: ProductBadgeInfo | null;
};

const str = (v: unknown) => (typeof v === 'string' ? v : '');

function toValues(raw: unknown): ProductValues {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return { name: str(o.name), description: str(o.description), icon: str(o.icon) || 'package', mediaId: str(o.mediaId) };
}

export async function listProducts(): Promise<{ rows: ProductRow[]; orderPending: boolean }> {
  const products = await db.product.findMany({
    select: { id: true, status: true, position: true, draftPosition: true, data: true, draftData: true, pendingDelete: true },
  });
  const ordered = draftOrder(products);
  const values = new Map(ordered.map((p) => [p.id, toValues(p.draftData ?? p.data)]));
  const [media, badges] = await Promise.all([
    getPickerItems([...values.values()].map((v) => v.mediaId)),
    getProductBadges(ordered.map((p) => p.id)),
  ]);

  return {
    orderPending: products.some((p) => p.draftPosition !== null),
    rows: ordered.map((p) => {
      const v = values.get(p.id)!;
      return {
        id: p.id,
        published: p.status === 'PUBLISHED',
        hasDraft: p.draftData !== null,
        pendingDelete: p.pendingDelete,
        values: v,
        media: media[v.mediaId] ?? null,
        badge: badges[p.id] ?? null,
      };
    }),
  };
}
