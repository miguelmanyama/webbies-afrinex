import 'server-only';
import type { MediaPickerItem } from '@/components/cms/AfxMediaPicker';
import type { ItemState } from '@/features/collections/schema';
import { getPickerItems } from '@/features/media/queries';
import { draftOrder } from '@/server/content/collections';
import { db } from '@/server/db';

/** Lecture CMS des projets (US-110 → US-115), dans l'ordre courant. À appeler après le contrôle d'accès. */

export type ProjectValues = {
  title: string;
  client: string;
  description: string;
  url: string;
  year: string;
  category: string;
  fallbackMediaId: string;
};

export type ProjectRow = ItemState & {
  values: ProjectValues;
  previewMode: 'LIVE' | 'FALLBACK';
  fallback: MediaPickerItem | null;
};

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const str = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');

export async function listProjects(): Promise<{ rows: ProjectRow[]; orderPending: boolean }> {
  const projects = await db.project.findMany({
    select: {
      id: true,
      status: true,
      position: true,
      draftPosition: true,
      data: true,
      draftData: true,
      pendingDelete: true,
      previewMode: true,
      fallbackMediaId: true,
    },
  });
  const ordered = draftOrder(projects).map((p) => {
    // Le brouillon porte aussi l'aperçu de secours et le mode d'aperçu (R4).
    const d = p.draftData ? obj(p.draftData) : null;
    const c = d ?? obj(p.data);
    const mode = d?.previewMode === 'LIVE' || d?.previewMode === 'FALLBACK' ? d.previewMode : p.previewMode;
    const values: ProjectValues = {
      title: str(c.title),
      client: str(c.client),
      description: str(c.description),
      url: str(c.url),
      year: str(c.year),
      category: str(c.category),
      fallbackMediaId: d ? str(d.fallbackMediaId) : (p.fallbackMediaId ?? ''),
    };
    return { p, values, mode };
  });
  const fallbacks = await getPickerItems(ordered.map((o) => o.values.fallbackMediaId));

  return {
    orderPending: projects.some((p) => p.draftPosition !== null),
    rows: ordered.map(({ p, values, mode }) => ({
      id: p.id,
      published: p.status === 'PUBLISHED',
      hasDraft: p.draftData !== null,
      pendingDelete: p.pendingDelete,
      values,
      previewMode: mode,
      fallback: fallbacks[values.fallbackMediaId] ?? null,
    })),
  };
}
