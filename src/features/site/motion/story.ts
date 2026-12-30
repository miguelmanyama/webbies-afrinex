/**
 * Chorégraphie des chapitres épinglés (US-172 → US-175) — calculs purs, testés.
 * Chaque chapitre occupe une part égale de la progression du bloc ; dans un chapitre :
 * titre à 10 %, paragraphe à 25 %, sortie à 85 % ; le chapitre suivant entre par un masque
 * pendant les 15 % restants (US-175 CA1).
 */
export const STORY = {
  /** Hauteur de défilement d'un chapitre, en hauteurs d'écran. */
  stepScreens: 1.6,
  titleAt: 0.1,
  paragraphAt: 0.25,
  exitAt: 0.85,
  zoomTo: 1.35,
  /** Suivi du curseur (US-173 CA3) : amplitude du plan avant, en px. */
  pointerPx: 8,
  /** Durée des fondus de texte : jamais plus de 300 ms masqué (US-175 CA3). */
  textFadeS: 0.3,
  /** Défilement programmé du rail (US-174 CA2). */
  railScrollS: 1.2,
  /** Le rail amène juste après l'apparition du titre. */
  railLanding: 0.12,
} as const;

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export type ChapterFrame = {
  /** Progression propre du chapitre (0 → 1). */
  local: number;
  visible: boolean;
  /** Masque d'entrée (0 = invisible, 1 = entièrement découvert). */
  reveal: number;
  titleOn: boolean;
  paragraphOn: boolean;
  /** Échelle du plan arrière : 1 → 1,35 (US-173 CA1). */
  scale: number;
};

export function activeChapter(progress: number, count: number): number {
  if (count <= 0) return 0;
  return Math.min(count - 1, Math.max(0, Math.floor(clamp01(progress) * count)));
}

export function chapterFrame(progress: number, count: number, index: number): ChapterFrame {
  const active = activeChapter(progress, count);
  const p = clamp01(progress) * count;
  const local = clamp01(p - index);
  const prevLocal = clamp01(p - (index - 1));
  const isActive = index === active;
  // Le suivant se découvre pendant la sortie de l'actif (dernier chapitre : aucun suivant).
  const incoming = index === active + 1 && prevLocal > STORY.exitAt;
  const reveal = isActive ? 1 : incoming ? clamp01((prevLocal - STORY.exitAt) / (1 - STORY.exitAt)) : 0;
  const last = index === count - 1;
  const exiting = !last && local >= STORY.exitAt;
  return {
    local,
    visible: isActive || incoming,
    reveal,
    titleOn: isActive && local >= STORY.titleAt && !exiting,
    paragraphOn: isActive && local >= STORY.paragraphAt && !exiting,
    scale: 1 + (STORY.zoomTo - 1) * local,
  };
}

/** Position de défilement (px depuis le haut du bloc) qui amène au chapitre `index` (US-174 CA2). */
export const chapterScrollOffset = (index: number, viewportHeight: number) =>
  Math.round((index + STORY.railLanding) * STORY.stepScreens * viewportHeight);
