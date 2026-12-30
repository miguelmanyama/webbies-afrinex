import type { EasingKey } from './bounds';

/** Bibliothèque fermée d'animations (US-201). */
export const presetKeys = ['reveal', 'mask', 'parallax', 'pin', 'scrub', 'none'] as const;
export type PresetKey = (typeof presetKeys)[number];

export type MotionParams = { duration: number; delay: number; intensity: number; easing: EasingKey };

export type PresetDefinition = {
  label: string;
  description: string;
  /** `pin` et `scrub` ne s'appliquent qu'à une section entière (US-201). */
  scope: 'any' | 'section';
  defaults: MotionParams;
};

export const presets: Record<PresetKey, PresetDefinition> = {
  reveal: {
    label: 'Révélation',
    description: 'Fondu + translation',
    scope: 'any',
    defaults: { duration: 600, delay: 0, intensity: 40, easing: 'soft' },
  },
  mask: {
    label: 'Masque',
    description: 'Dévoilement ligne par ligne',
    scope: 'any',
    defaults: { duration: 600, delay: 90, intensity: 100, easing: 'soft' },
  },
  parallax: {
    label: 'Parallaxe',
    description: 'Profondeur au scroll',
    scope: 'any',
    defaults: { duration: 1000, delay: 0, intensity: 30, easing: 'linear' },
  },
  pin: {
    label: 'Épinglage',
    description: 'Bloc figé pendant le scroll',
    scope: 'section',
    defaults: { duration: 1200, delay: 0, intensity: 100, easing: 'linear' },
  },
  scrub: {
    label: 'Défilement lié',
    description: 'Lecture liée au scroll',
    scope: 'section',
    defaults: { duration: 1200, delay: 0, intensity: 100, easing: 'linear' },
  },
  none: {
    label: 'Aucune',
    description: 'Affichage direct',
    scope: 'any',
    defaults: { duration: 200, delay: 0, intensity: 0, easing: 'linear' },
  },
};

export const isPresetKey = (v: unknown): v is PresetKey =>
  typeof v === 'string' && (presetKeys as readonly string[]).includes(v);

export const presetAllowedFor = (preset: PresetKey, target: 'section' | 'element'): boolean =>
  presets[preset].scope === 'any' || target === 'section';
