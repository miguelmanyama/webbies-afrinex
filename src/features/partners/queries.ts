import 'server-only';
import type { MediaPickerItem } from '@/components/cms/AfxMediaPicker';
import type { ItemState } from '@/features/collections/schema';
import { getPickerItems } from '@/features/media/queries';
import { draftOrder } from '@/server/content/collections';
import { db } from '@/server/db';

/** Lecture CMS des partenaires (US-100 → US-103), dans l'ordre courant. À appeler après le contrôle d'accès. */

export type PartnerValues = { name: string; url: string; logoId: string };
export type PartnerRow = ItemState & { values: PartnerValues; logo: MediaPickerItem | null };

const str = (v: unknown) => (typeof v === 'string' ? v : '');

export async function listPartners(): Promise<{ rows: PartnerRow[]; orderPending: boolean }> {
  const partners = await db.partner.findMany({
    select: { id: true, status: true, position: true, draftPosition: true, name: true, url: true, logoId: true, draftData: true, pendingDelete: true },
  });
  const ordered = draftOrder(partners);
  const values = new Map(
    ordered.map((p) => {
      const d = p.draftData && typeof p.draftData === 'object' ? (p.draftData as Record<string, unknown>) : null;
      const v: PartnerValues = d ? { name: str(d.name), url: str(d.url), logoId: str(d.logoId) } : { name: p.name, url: p.url ?? '', logoId: p.logoId };
      return [p.id, v];
    }),
  );
  const logos = await getPickerItems([...values.values()].map((v) => v.logoId));

  return {
    orderPending: partners.some((p) => p.draftPosition !== null),
    rows: ordered.map((p) => {
      const v = values.get(p.id)!;
      return { id: p.id, published: p.status === 'PUBLISHED', hasDraft: p.draftData !== null, pendingDelete: p.pendingDelete, values: v, logo: logos[v.logoId] ?? null };
    }),
  };
}
