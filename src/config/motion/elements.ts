import type { SectionKind } from '@/generated/prisma/enums';
import type { PresetKey } from './presets';

/**
 * Éléments animables de chaque type de section (US-200 CA1), dans l'ordre de lecture.
 * La clé est posée sur le DOM public (`data-anim="title"`) et sert d'`AnimationSetting.elementKey`.
 * `SECTION_KEY` désigne la section entière : seul niveau où `pin` et `scrub` sont permis (US-201 CA2).
 */
export const SECTION_KEY = 'section';

export type MotionElement = {
  key: string;
  label: string;
  /** Preset appliqué tant qu'aucun réglage n'est enregistré. */
  preset: PresetKey;
  /** Les enfants directs apparaissent en cascade (US-171 CA2). */
  stagger?: boolean;
};

export type SectionMotionSpec = { section: PresetKey; elements: MotionElement[] };

const title: MotionElement = { key: 'title', label: 'Titre', preset: 'mask' };
const intro: MotionElement = { key: 'intro', label: 'Introduction', preset: 'reveal' };
const media: MotionElement = { key: 'media', label: 'Image', preset: 'parallax' };

export const motionElements: Record<SectionKind, SectionMotionSpec> = {
  HERO: {
    section: 'none',
    elements: [
      title,
      { key: 'subtitle', label: 'Sous-titre', preset: 'reveal' },
      { key: 'ctas', label: 'Boutons', preset: 'reveal', stagger: true },
    ],
  },
  CHAPTER: {
    section: 'pin',
    elements: [title, { key: 'paragraph', label: 'Paragraphe', preset: 'reveal' }, media],
  },
  PRODUCTS: { section: 'none', elements: [title, intro, { key: 'cards', label: 'Cartes produits', preset: 'reveal', stagger: true }] },
  PROJECTS: { section: 'none', elements: [title, intro, { key: 'list', label: 'Liste des projets', preset: 'reveal', stagger: true }] },
  PARTNERS: { section: 'none', elements: [title, intro, { key: 'logos', label: 'Logos', preset: 'reveal', stagger: true }] },
  REASONS: { section: 'none', elements: [title, intro, { key: 'cards', label: 'Arguments', preset: 'reveal', stagger: true }] },
  CONTACT: { section: 'none', elements: [title, intro, { key: 'form', label: 'Formulaire', preset: 'reveal' }] },
  TEXT_MEDIA: { section: 'none', elements: [title, { key: 'text', label: 'Texte', preset: 'reveal' }, media] },
  GRID3: { section: 'none', elements: [title, { key: 'cards', label: 'Cartes', preset: 'reveal', stagger: true }] },
  QUOTE: { section: 'none', elements: [{ key: 'quote', label: 'Citation', preset: 'mask' }, { key: 'author', label: 'Auteur', preset: 'reveal' }, media] },
  STATS: { section: 'none', elements: [title, { key: 'items', label: 'Chiffres', preset: 'reveal', stagger: true }] },
  VIDEO_FULL: { section: 'scrub', elements: [title, { key: 'caption', label: 'Légende', preset: 'reveal' }] },
  GALLERY: { section: 'none', elements: [title, { key: 'images', label: 'Images', preset: 'reveal', stagger: true }] },
};

/** Clés valides pour un type de section (section entière comprise). */
export const elementKeysOf = (kind: SectionKind): string[] => [SECTION_KEY, ...motionElements[kind].elements.map((e) => e.key)];

/** Décalages fixes de la cascade (US-171 CA1, CA2) : ils ne sont pas réglables au CMS. */
export const STAGGER_MS = 80;
export const MASK_LINE_STAGGER_MS = 90;

/**
 * Presets proposés pour la section entière (US-201 CA2) : seuls les chapitres s'épinglent et seule
 * la vidéo plein écran se lit au défilement. Les autres sections n'ont pas de réglage de section.
 */
export const sectionPresets: Partial<Record<SectionKind, PresetKey[]>> = {
  CHAPTER: ['pin', 'none'],
  VIDEO_FULL: ['scrub', 'none'],
};

export const sectionPresetsOf = (kind: SectionKind): PresetKey[] => sectionPresets[kind] ?? [];
