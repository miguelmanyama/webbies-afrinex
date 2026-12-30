import { clampParam, easingKeys, type EasingKey } from '@/config/motion/bounds';
import { motionElements, SECTION_KEY } from '@/config/motion/elements';
import { isPresetKey, presetAllowedFor, presets, type MotionParams, type PresetKey } from '@/config/motion/presets';
import type { SectionKind } from '@/generated/prisma/enums';

/**
 * Réglages d'animation d'une section, prêts pour le rendu public (module pur, testé).
 * Les lignes `AnimationSetting` sont fusionnées avec les valeurs par défaut de `config/motion/elements.ts`,
 * les paramètres ramenés dans leurs bornes (R10) et les presets interdits écartés (US-201 CA2).
 * Une section désactivée désactive ses éléments sans effacer leurs réglages (US-204 CA2).
 */
export type ResolvedMotion = MotionParams & { preset: PresetKey; enabled: boolean };

export type SectionMotion = {
  /** Interrupteur de la section (US-204). */
  enabled: boolean;
  section: ResolvedMotion;
  elements: Record<string, ResolvedMotion>;
};

export type AnimationRow = { elementKey: string; preset: string; params: unknown; enabled: boolean };

const isEasing = (v: unknown): v is EasingKey => typeof v === 'string' && (easingKeys as string[]).includes(v);

/** Paramètres bornés ; une valeur absente ou invalide reprend celle du preset. */
export function normalizeParams(raw: unknown, preset: PresetKey): MotionParams {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = presets[preset].defaults;
  const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
  return {
    duration: clampParam('duration', num(p.duration, d.duration)),
    delay: clampParam('delay', num(p.delay, d.delay)),
    intensity: clampParam('intensity', num(p.intensity, d.intensity)),
    easing: isEasing(p.easing) ? p.easing : d.easing,
  };
}

export function resolveMotion(target: 'section' | 'element', fallback: PresetKey, row: AnimationRow | undefined, parentEnabled: boolean): ResolvedMotion {
  const wanted = row && isPresetKey(row.preset) ? row.preset : fallback;
  const preset = presetAllowedFor(wanted, target) ? wanted : fallback;
  return { preset, ...normalizeParams(row?.params, preset), enabled: parentEnabled && (row?.enabled ?? true) && preset !== 'none' };
}

export function resolveSectionMotion(kind: SectionKind, animationsEnabled: boolean, rows: AnimationRow[]): SectionMotion {
  const spec = motionElements[kind];
  const byKey = new Map(rows.map((r) => [r.elementKey, r]));
  const elements: Record<string, ResolvedMotion> = {};
  for (const el of spec.elements) elements[el.key] = resolveMotion('element', el.preset, byKey.get(el.key), animationsEnabled);
  return { enabled: animationsEnabled, section: resolveMotion('section', spec.section, byKey.get(SECTION_KEY), animationsEnabled), elements };
}

/** Section sans aucune animation (réduction des mouvements simulée, contenus sans réglage). */
export const staticMotion = (kind: SectionKind): SectionMotion => resolveSectionMotion(kind, false, []);
