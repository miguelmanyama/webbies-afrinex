import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import type { DbClient } from '@/server/db';
import { collectMediaRefs } from '@/server/media/usage';
import { computePageBytes, type MediaWeight, type PageWeight } from '@/server/perf-budget';

/**
 * Projection publique complète du site à un instant donné (contenu de `Version.snapshot`).
 * Seuls les champs publiés y figurent : les brouillons n'apparaissent jamais dans une version.
 */
export type SiteSnapshot = {
  generatedAt: string;
  sections: Array<{
    id: string;
    kind: string;
    position: number;
    visible: boolean;
    animationsEnabled: boolean;
    data: unknown;
    animations: Array<{ elementKey: string; preset: string; params: unknown; enabled: boolean }>;
  }>;
  products: Array<{ id: string; position: number; data: unknown }>;
  projects: Array<{ id: string; position: number; data: unknown; previewMode: string; fallbackMediaId: string | null }>;
  partners: Array<{ id: string; position: number; name: string; url: string | null; logoId: string }>;
  reasons: Array<{ id: string; position: number; icon: string; title: string; text: string }>;
  theme: { id: string; name: string; tokens: unknown } | null;
  /** Scènes 3D publiées (absent des versions antérieures à l'éditeur de scènes). */
  scenes?: Array<{
    id: string;
    sectionId: string;
    modelMediaId: string;
    fallbackMediaId: string;
    lighting: string;
    cameras: unknown;
    followPointer: boolean;
    deviceTilt: boolean;
  }>;
  settings: { contactEmail: string; phone: string; whatsapp: string | null; address: string; seo: unknown } | null;
};

export async function buildSnapshot(tx: DbClient, now = new Date()): Promise<SiteSnapshot> {
  const published = { status: 'PUBLISHED' as const };
  const [sections, products, projects, partners, reasons, theme, settings, scenes] = await Promise.all([
    tx.section.findMany({ where: published, orderBy: { position: 'asc' }, include: { animations: true } }),
    tx.product.findMany({ where: published, orderBy: { position: 'asc' } }),
    tx.project.findMany({ where: published, orderBy: { position: 'asc' } }),
    tx.partner.findMany({ where: published, orderBy: { position: 'asc' } }),
    tx.reason.findMany({ where: published, orderBy: { position: 'asc' } }),
    tx.theme.findFirst({ where: { isActive: true } }),
    tx.siteSettings.findUnique({ where: { id: 1 } }),
    tx.scene3D.findMany({ where: published }),
  ]);

  return {
    generatedAt: now.toISOString(),
    sections: sections.map((s) => ({
      id: s.id,
      kind: s.kind,
      position: s.position,
      visible: s.visible,
      animationsEnabled: s.animationsEnabled,
      data: s.data,
      animations: s.animations.map((a) => ({ elementKey: a.elementKey, preset: a.preset, params: a.params, enabled: a.enabled })),
    })),
    products: products.map((p) => ({ id: p.id, position: p.position, data: p.data })),
    projects: projects.map((p) => ({
      id: p.id,
      position: p.position,
      data: p.data,
      previewMode: p.previewMode,
      fallbackMediaId: p.fallbackMediaId,
    })),
    partners: partners.map(({ id, position, name, url, logoId }) => ({ id, position, name, url, logoId })),
    reasons: reasons.map(({ id, position, icon, title, text }) => ({ id, position, icon, title, text })),
    theme: theme ? { id: theme.id, name: theme.name, tokens: theme.tokens } : null,
    scenes: scenes.flatMap((s) =>
      s.modelMediaId && s.fallbackMediaId
        ? [
            {
              id: s.id,
              sectionId: s.sectionId,
              modelMediaId: s.modelMediaId,
              fallbackMediaId: s.fallbackMediaId,
              lighting: s.lighting,
              cameras: s.cameras,
              followPointer: s.followPointer,
              deviceTilt: s.deviceTilt,
            },
          ]
        : [],
    ),
    settings: settings
      ? { contactEmail: settings.contactEmail, phone: settings.phone, whatsapp: settings.whatsapp, address: settings.address, seo: settings.seo }
      : null,
  };
}

/** Identifiants de tous les médias référencés par une projection. */
export const snapshotMediaIds = (snapshot: SiteSnapshot): string[] => [
  ...new Set(collectMediaRefs(snapshot).map((r) => r.mediaId)),
];

export async function snapshotWeight(tx: DbClient, snapshot: SiteSnapshot): Promise<PageWeight> {
  const ids = snapshotMediaIds(snapshot);
  const rows = ids.length
    ? await tx.media.findMany({ where: { id: { in: ids } }, select: { id: true, type: true, bytes: true, variants: true } })
    : [];
  return computePageBytes(ids, new Map<string, MediaWeight>(rows.map((r) => [r.id, r])));
}

/** Crée une version (v1, v2…) à partir de l'état publié courant. */
export async function createVersion(
  tx: DbClient,
  input: { summary: string; authorId: string | null; restoredFrom?: number },
): Promise<{ versionId: number; weight: PageWeight }> {
  const snapshot = await buildSnapshot(tx);
  const weight = await snapshotWeight(tx, snapshot);
  const version = await tx.version.create({
    data: {
      snapshot: snapshot as unknown as Prisma.InputJsonValue,
      summary: input.summary,
      authorId: input.authorId,
      restoredFrom: input.restoredFrom,
      pageBytes: weight.pageBytes,
    },
    select: { id: true },
  });
  return { versionId: version.id, weight };
}
