import 'server-only';
import type { MediaPickerItem } from '@/components/cms/AfxMediaPicker';
import { getPickerItems } from '@/features/media/queries';
import { blockNumber, sectionLabel } from '@/features/sections/rules';
import { sceneDataSchema } from '@/features/site/three/schema';
import { db } from '@/server/db';
import { cdnUrl } from '@/server/storage/cdn';
import type { SceneDraftInput } from './schema';

export type ModelInfo = { url: string; bytes: number; triangles: number | null; textures: number | null };

export type SceneChapter = {
  sectionId: string;
  label: string;
  number: string;
  scene: { id: string; status: 'DRAFT' | 'PUBLISHED' | 'SCHEDULED' | 'ARCHIVED'; pending: boolean } | null;
  /** Valeurs éditables : brouillon, sinon version publiée, sinon défauts. */
  values: SceneDraftInput;
};

export type ScenesEditorData = {
  chapters: SceneChapter[];
  media: Record<string, MediaPickerItem>;
  models: Record<string, ModelInfo>;
};

/** Chapitres dans l'ordre du site, chacun avec sa scène (une au plus — US-210 CA2). */
export async function getScenesEditor(): Promise<ScenesEditorData> {
  const rows = await db.section.findMany({
    where: { kind: 'CHAPTER' },
    select: { id: true, position: true, draftPosition: true, data: true, draftData: true, scene: true },
  });
  const ordered = rows.sort((a, b) => (a.draftPosition ?? a.position) - (b.draftPosition ?? b.position));
  const chapters = ordered.map((s, i): SceneChapter => {
    const sc = s.scene;
    const parsed = sceneDataSchema.safeParse(sc ? (sc.draftData ?? sc) : {});
    const d = parsed.success ? parsed.data : sceneDataSchema.parse({});
    return {
      sectionId: s.id,
      label: sectionLabel('CHAPTER', s.draftData ?? s.data),
      number: blockNumber(i + 1),
      scene: sc ? { id: sc.id, status: sc.status, pending: sc.draftData != null || sc.status !== 'PUBLISHED' } : null,
      values: { sectionId: s.id, ...d },
    };
  });

  const ids = chapters.flatMap((c) => [c.values.modelMediaId, c.values.fallbackMediaId]);
  const [media, modelRows] = await Promise.all([
    getPickerItems(ids),
    db.media.findMany({
      where: { type: 'MODEL3D', id: { in: chapters.flatMap((c) => (c.values.modelMediaId ? [c.values.modelMediaId] : [])) } },
      select: { id: true, key: true, bytes: true, meta: true },
    }),
  ]);
  return { chapters, media, models: Object.fromEntries(modelRows.map((m) => [m.id, toModelInfo(m)])) };
}

export function toModelInfo(m: { key: string; bytes: number; meta: unknown }): ModelInfo {
  const meta = (m.meta && typeof m.meta === 'object' ? m.meta : {}) as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  return { url: cdnUrl(m.key), bytes: m.bytes, triangles: num(meta.triangles), textures: num(meta.textures) };
}
