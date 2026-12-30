/**
 * Bornes d'animation (R10, US-202) — partagées par les schémas zod (refus serveur),
 * les curseurs de l'éditeur (saisie ramenée à la borne) et `timeline.ts` (réapplication côté client).
 */
export type Range = { min: number; max: number; step: number; unit: 'ms' | '%' };

export const motionBounds = {
  duration: { min: 200, max: 1500, step: 10, unit: 'ms' },
  delay: { min: 0, max: 600, step: 10, unit: 'ms' },
  intensity: { min: 0, max: 100, step: 1, unit: '%' },
} as const satisfies Record<string, Range>;

export type MotionParamKey = keyof typeof motionBounds;

/** Ramène une valeur dans sa borne (CA4 : saisie clavier hors bornes → borne la plus proche). */
export function clampParam(key: MotionParamKey, value: number): number {
  const { min, max } = motionBounds[key];
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export const isWithinBounds = (key: MotionParamKey, value: number): boolean =>
  Number.isFinite(value) && value >= motionBounds[key].min && value <= motionBounds[key].max;

/**
 * Liste fermée d'easings (US-203) : courbe GSAP pour le rendu, CSS pour l'aperçu,
 * et points de contrôle Bézier (x1, y1, x2, y2) pour le tracé de l'éditeur.
 * La clé `soft` (expo sortante) est conservée : c'est la valeur des réglages existants.
 */
export const easings = {
  linear: { label: 'Linéaire', css: 'linear', gsap: 'none', bezier: [0, 0, 1, 1] },
  gentle: { label: 'Douce', css: 'cubic-bezier(.33,1,.68,1)', gsap: 'power2.out', bezier: [0.33, 1, 0.68, 1] },
  soft: { label: 'Expo sortante', css: 'cubic-bezier(.16,1,.3,1)', gsap: 'expo.out', bezier: [0.16, 1, 0.3, 1] },
  snappy: { label: 'Nerveuse', css: 'cubic-bezier(.65,0,.35,1)', gsap: 'power3.inOut', bezier: [0.65, 0, 0.35, 1] },
  spring: { label: 'Ressort', css: 'cubic-bezier(.34,1.56,.64,1)', gsap: 'back.out(1.7)', bezier: [0.34, 1.56, 0.64, 1] },
} as const satisfies Record<string, { label: string; css: string; gsap: string; bezier: readonly [number, number, number, number] }>;

export type EasingKey = keyof typeof easings;
export const easingKeys = Object.keys(easings) as EasingKey[];

/** Texte jamais masqué plus de 300 ms pendant une transition (US-175). */
export const MAX_TEXT_HIDDEN_MS = 300;
