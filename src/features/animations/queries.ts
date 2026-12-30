import 'server-only';
import type { SectionKind } from '@/generated/prisma/enums';
import { blockNumber, sectionLabel } from '@/features/sections/rules';
import { db } from '@/server/db';
import { animationsCopy as t } from './copy';
import { blockState, blocksOf, hasDraft, type Block, type BlockState } from './rules';

export type EditorBlock = Block & { state: BlockState; pending: boolean };

export type EditorSection = {
  id: string;
  kind: SectionKind;
  label: string;
  number: string;
  visible: boolean;
  /** Interrupteur de section, brouillon compris (US-204). */
  enabled: boolean;
  /** Un réglage de la section attend sa publication. */
  pending: boolean;
  blocks: EditorBlock[];
};

/** Sections dans l'ordre du site (brouillon du constructeur compris), puis leurs éléments (US-200 CA1). */
export async function getAnimationEditor(): Promise<EditorSection[]> {
  const rows = await db.section.findMany({
    select: {
      id: true,
      kind: true,
      position: true,
      draftPosition: true,
      visible: true,
      draftVisible: true,
      data: true,
      draftData: true,
      animationsEnabled: true,
      draftAnimationsEnabled: true,
      animations: { select: { elementKey: true, preset: true, params: true, enabled: true, draft: true } },
    },
  });
  return rows
    .sort((a, b) => (a.draftPosition ?? a.position) - (b.draftPosition ?? b.position))
    .map((s, i) => {
      const label = sectionLabel(s.kind, s.draftData ?? s.data);
      const byKey = new Map(s.animations.map((a) => [a.elementKey, a]));
      const blocks = blocksOf(s.kind, t.sectionBlock).map((b) => ({ ...b, state: blockState(s.kind, b, byKey.get(b.key)), pending: hasDraft(byKey.get(b.key)) }));
      return {
        id: s.id,
        kind: s.kind,
        label,
        number: blockNumber(i),
        visible: s.draftVisible ?? s.visible,
        enabled: s.draftAnimationsEnabled ?? s.animationsEnabled,
        pending: s.draftAnimationsEnabled !== null || blocks.some((b) => b.pending),
        blocks,
      };
    });
}
