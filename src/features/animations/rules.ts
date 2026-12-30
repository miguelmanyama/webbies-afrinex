import { clampParam, easings, motionBounds, type EasingKey, type MotionParamKey } from '@/config/motion/bounds';
import { motionElements, SECTION_KEY, sectionPresetsOf } from '@/config/motion/elements';
import { isPresetKey, presetKeys, presets, type MotionParams, type PresetKey } from '@/config/motion/presets';
import type { SectionKind } from '@/generated/prisma/enums';
import { normalizeParams, resolveSectionMotion, staticMotion, type AnimationRow, type SectionMotion } from '@/features/site/motion/resolve';

/**
 * Règles pures de l'éditeur d'animations (testées). Un bloc est la section entière (`SECTION_KEY`)
 * ou l'un de ses éléments ; son état éditable est le brouillon s'il existe, sinon la version publiée,
 * sinon les valeurs par défaut de `config/motion/elements.ts`.
 */
export type BlockState = { preset: PresetKey; params: MotionParams; enabled: boolean };

export type StoredAnimation = { elementKey: string; preset: string; params: unknown; enabled: boolean; draft: unknown };

export type Block = { key: string; label: string; target: 'section' | 'element'; stagger: boolean; fallback: PresetKey };

export const blockId = (sectionId: string, key: string) => `${sectionId}:${key}`;

/** Blocs d'une section, dans l'ordre de lecture (US-200 CA1). La section entière n'apparaît que si elle a des presets. */
export function blocksOf(kind: SectionKind, sectionLabel: string): Block[] {
  const spec = motionElements[kind];
  const head: Block[] = sectionPresetsOf(kind).length
    ? [{ key: SECTION_KEY, label: sectionLabel, target: 'section', stagger: false, fallback: spec.section }]
    : [];
  return [...head, ...spec.elements.map((e) => ({ key: e.key, label: e.label, target: 'element' as const, stagger: Boolean(e.stagger), fallback: e.preset }))];
}

/** Presets proposés pour un bloc (US-201 CA1, CA2). */
export function presetsFor(kind: SectionKind, block: Pick<Block, 'target'>): PresetKey[] {
  if (block.target === 'section') return sectionPresetsOf(kind);
  return presetKeys.filter((k) => presets[k].scope === 'any');
}

const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

/** État éditable d'un bloc : brouillon → publié → défaut (preset refusé = défaut). */
export function blockState(kind: SectionKind, block: Pick<Block, 'key' | 'target' | 'fallback'>, row: StoredAnimation | undefined): BlockState {
  const d = obj(row?.draft);
  const rawPreset = d && typeof d.preset === 'string' ? d.preset : row?.preset;
  const allowed = presetsFor(kind, block);
  const preset = isPresetKey(rawPreset) && allowed.includes(rawPreset) ? rawPreset : block.fallback;
  const params = normalizeParams(d && d.params !== undefined ? d.params : row?.params, preset);
  const enabled = d && typeof d.enabled === 'boolean' ? d.enabled : (row?.enabled ?? true);
  return { preset, params, enabled };
}

/** « Aucune » pour un bloc sans animation (US-200 CA3). */
export const presetLabelOf = (s: BlockState): string => presets[s.preset].label;

/** Mouvement simulé dans l'aperçu ; « Simuler réduction des animations » = aucun mouvement (US-205 CA3, R11). */
export function previewMotion(kind: SectionKind, sectionEnabled: boolean, states: Record<string, BlockState>, reduced: boolean): SectionMotion {
  if (reduced) return staticMotion(kind);
  const rows: AnimationRow[] = Object.entries(states).map(([elementKey, s]) => ({ elementKey, preset: s.preset, params: s.params, enabled: s.enabled }));
  return resolveSectionMotion(kind, sectionEnabled, rows);
}

/** Saisie clavier : arrondie au pas, ramenée à la borne la plus proche (US-202 CA4). */
export function clampInput(key: MotionParamKey, raw: string | number): number {
  const n = typeof raw === 'number' ? raw : Number(String(raw).replace(',', '.').trim());
  const { step, min } = motionBounds[key];
  if (!Number.isFinite(n)) return min;
  return clampParam(key, Math.round(n / step) * step);
}

/** Tracé SVG d'une courbe d'accélération (US-203 CA1) dans une boîte `w × h`, avec marge pour le dépassement du ressort. */
export function easingPath(easing: EasingKey, w = 64, h = 40, pad = 8): string {
  const [x1, y1, x2, y2] = easings[easing].bezier;
  const X = (x: number) => +(x * w).toFixed(2);
  const Y = (y: number) => +(pad + (1 - y) * (h - 2 * pad)).toFixed(2);
  return `M${X(0)},${Y(0)} C${X(x1)},${Y(y1)} ${X(x2)},${Y(y2)} ${X(1)},${Y(1)}`;
}

/** Le réglage diffère-t-il de la valeur publiée ? (bloc affiché « Brouillon »). */
export const hasDraft = (row: StoredAnimation | undefined): boolean => Boolean(row && row.draft != null);
