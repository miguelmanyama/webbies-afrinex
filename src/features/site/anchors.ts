import { navLabels, sectionAnchors } from '@/config/site';
import type { SectionKind } from '@/generated/prisma/enums';

/**
 * Ancres des sections publiques et entrées du menu (US-031). Module pur, testé.
 * - Sections fixes : ancre lisible de `config/site.ts` (#produits, #contact…).
 * - Chapitres : `#chapitre-1…4` ; le groupe de chapitres porte l'ancre `#vision` (entrée « Vision »).
 * - Sections créées depuis un modèle : ancre dérivée de l'identifiant, hors menu.
 */
type AnchorSource = { id: string; kind: SectionKind };

export const CHAPTERS_ANCHOR = sectionAnchors.CHAPTER;

export function anchorFor(section: AnchorSource, chapterNumber?: number): string {
  if (section.kind === 'CHAPTER') return `chapitre-${chapterNumber ?? 1}`;
  if (section.kind in sectionAnchors) return sectionAnchors[section.kind as keyof typeof sectionAnchors];
  return `section-${section.id.slice(-8).toLowerCase()}`;
}

export type NavEntry = { href: string; label: string; anchor: string };

/** Menu : une entrée par type de section listé dans `navLabels`, dans l'ordre des sections visibles (US-031 CA3). */
export function buildNav(sections: AnchorSource[]): NavEntry[] {
  const seen = new Set<SectionKind>();
  const entries: NavEntry[] = [];
  for (const s of sections) {
    const label = navLabels[s.kind as keyof typeof navLabels];
    if (!label || seen.has(s.kind)) continue;
    seen.add(s.kind);
    const anchor = s.kind === 'CHAPTER' ? CHAPTERS_ANCHOR : anchorFor(s);
    entries.push({ href: `#${anchor}`, label, anchor });
  }
  return entries;
}
