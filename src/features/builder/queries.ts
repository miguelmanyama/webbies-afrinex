import 'server-only';
import type { SectionKind } from '@/generated/prisma/enums';
import { sectionLabel, sectionStatus } from '@/features/sections/rules';
import { db } from '@/server/db';
import { isFixedKind } from './rules';

export type BuilderItem = {
  id: string;
  kind: SectionKind;
  label: string;
  status: ReturnType<typeof sectionStatus>;
  /** Visibilité en brouillon (sinon publiée). */
  visible: boolean;
  fixed: boolean;
  /** Section en ligne et visible : il faut la masquer (et publier) avant de pouvoir la supprimer. */
  live: boolean;
};

export type BuilderData = { items: BuilderItem[]; layoutPending: boolean };

/** Sections dans l'ordre du brouillon du constructeur (US-220 CA3). */
export async function getBuilder(): Promise<BuilderData> {
  const rows = await db.section.findMany({
    select: { id: true, kind: true, position: true, draftPosition: true, visible: true, draftVisible: true, status: true, data: true, draftData: true, publishAt: true },
  });
  rows.sort((a, b) => (a.draftPosition ?? a.position) - (b.draftPosition ?? b.position) || a.position - b.position || a.id.localeCompare(b.id));
  return {
    items: rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      label: sectionLabel(r.kind, r.draftData ?? r.data),
      status: sectionStatus(r),
      visible: r.draftVisible ?? r.visible,
      fixed: isFixedKind(r.kind),
      live: r.status === 'PUBLISHED' && r.visible,
    })),
    layoutPending: rows.some((r) => r.draftPosition !== null || r.draftVisible !== null),
  };
}
