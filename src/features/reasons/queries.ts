import 'server-only';
import type { ItemState } from '@/features/collections/schema';
import { draftOrder } from '@/server/content/collections';
import { db } from '@/server/db';

/** Lecture CMS des arguments (US-104 → US-107), dans l'ordre courant. À appeler après le contrôle d'accès. */

export type ReasonValues = { icon: string; title: string; text: string };
export type ReasonRow = ItemState & { values: ReasonValues };

const str = (v: unknown) => (typeof v === 'string' ? v : '');

export async function listReasons(): Promise<{ rows: ReasonRow[]; orderPending: boolean; activeCount: number }> {
  const reasons = await db.reason.findMany({
    select: { id: true, status: true, position: true, draftPosition: true, icon: true, title: true, text: true, draftData: true, pendingDelete: true },
  });
  return {
    orderPending: reasons.some((r) => r.draftPosition !== null),
    // Arguments qui resteront sur le site après publication (les suppressions demandées ne comptent plus).
    activeCount: reasons.filter((r) => !r.pendingDelete).length,
    rows: draftOrder(reasons).map((r) => {
      const d = r.draftData && typeof r.draftData === 'object' ? (r.draftData as Record<string, unknown>) : null;
      return {
        id: r.id,
        published: r.status === 'PUBLISHED',
        hasDraft: r.draftData !== null,
        pendingDelete: r.pendingDelete,
        values: d ? { icon: str(d.icon), title: str(d.title), text: str(d.text) } : { icon: r.icon, title: r.title, text: r.text },
      };
    }),
  };
}
