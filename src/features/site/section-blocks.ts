import type { SectionKind } from '@/generated/prisma/enums';
import { anchorFor, CHAPTERS_ANCHOR } from './anchors';

/**
 * Découpe la liste ordonnée des sections en blocs de rendu (module pur, testé) :
 * les chapitres consécutifs forment un seul bloc narratif ; chaque bloc reçoit son numéro
 * d'affichage (« 03 — Produits ») et son ancre. L'ordre est celui du constructeur (US-045 CA1).
 */
type Base = { id: string; kind: SectionKind };

export type Block<S extends Base> =
  | { type: 'section'; number: number; anchor: string; section: S }
  | { type: 'chapters'; number: number; anchor: string; chapters: Array<{ anchor: string; section: S }> };

export function buildBlocks<S extends Base>(sections: S[]): Block<S>[] {
  const blocks: Block<S>[] = [];
  let chapterCount = 0;
  for (const section of sections) {
    if (section.kind === 'CHAPTER') {
      chapterCount += 1;
      const anchor = anchorFor({ id: section.id, kind: 'CHAPTER' }, chapterCount);
      const last = blocks[blocks.length - 1];
      if (last?.type === 'chapters') last.chapters.push({ anchor, section });
      else blocks.push({ type: 'chapters', number: blocks.length + 1, anchor: CHAPTERS_ANCHOR, chapters: [{ anchor, section }] });
      continue;
    }
    blocks.push({ type: 'section', number: blocks.length + 1, anchor: anchorFor(section), section });
  }
  return blocks;
}
