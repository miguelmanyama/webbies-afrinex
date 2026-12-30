import { describe, expect, it } from 'vitest';
import { motionBounds } from '@/config/motion/bounds';
import { SECTION_KEY } from '@/config/motion/elements';
import { presets } from '@/config/motion/presets';
import { blockState, blocksOf, clampInput, easingPath, presetLabelOf, presetsFor, previewMotion } from './rules';
import { saveAnimationSchema, toggleAnimationSchema } from './schema';

const params = { duration: 600, delay: 0, intensity: 40, easing: 'soft' as const };

describe('arborescence (US-200)', () => {
  it('liste la section entière seulement si elle a des presets, puis les éléments dans l’ordre', () => {
    expect(blocksOf('CHAPTER', 'Section').map((b) => b.key)).toEqual([SECTION_KEY, 'title', 'paragraph', 'media']);
    expect(blocksOf('PRODUCTS', 'Section').map((b) => b.key)).toEqual(['title', 'intro', 'cards']);
  });

  it('affiche « Aucune » pour un bloc sans animation (CA3)', () => {
    expect(presetLabelOf({ preset: 'none', params, enabled: true })).toBe('Aucune');
  });
});

describe('presets (US-201)', () => {
  it('réserve épinglage et défilement lié aux sections (CA2)', () => {
    const el = presetsFor('CHAPTER', { target: 'element' });
    expect(el).not.toContain('pin');
    expect(el).not.toContain('scrub');
    expect(presetsFor('CHAPTER', { target: 'section' })).toEqual(['pin', 'none']);
    expect(presetsFor('VIDEO_FULL', { target: 'section' })).toEqual(['scrub', 'none']);
  });

  it('le schéma refuse pin sur un élément', () => {
    expect(saveAnimationSchema.safeParse({ sectionId: 's', elementKey: 'title', preset: 'pin', params }).success).toBe(false);
    expect(saveAnimationSchema.safeParse({ sectionId: 's', elementKey: SECTION_KEY, preset: 'pin', params }).success).toBe(true);
  });
});

describe('bornes (US-202, R10)', () => {
  it('ramène la saisie clavier à la borne la plus proche (CA4)', () => {
    expect(clampInput('duration', '5000')).toBe(motionBounds.duration.max);
    expect(clampInput('duration', '12')).toBe(motionBounds.duration.min);
    expect(clampInput('delay', '-40')).toBe(0);
    expect(clampInput('intensity', '55,4')).toBe(55);
    expect(clampInput('duration', 'abc')).toBe(motionBounds.duration.min);
  });

  it('le serveur refuse toute valeur hors bornes (CA5)', () => {
    for (const bad of [{ duration: 1600 }, { duration: 100 }, { delay: 700 }, { intensity: 101 }, { easing: 'bounce' }]) {
      expect(saveAnimationSchema.safeParse({ sectionId: 's', elementKey: 'title', preset: 'reveal', params: { ...params, ...bad } }).success).toBe(false);
    }
  });
});

describe('courbes (US-203)', () => {
  it('trace une courbe de Bézier dans la boîte', () => {
    expect(easingPath('linear')).toBe('M0,32 C0,32 64,8 64,8');
    expect(easingPath('spring')).toMatch(/^M0,32 C/);
  });
});

describe('état et interrupteurs (US-204)', () => {
  const block = { key: 'title', target: 'element' as const, fallback: 'mask' as const };

  it('lit le brouillon avant la version publiée, puis le défaut', () => {
    expect(blockState('PRODUCTS', block, undefined)).toEqual({ preset: 'mask', params: presets.mask.defaults, enabled: true });
    const row = { elementKey: 'title', preset: 'reveal', params, enabled: true, draft: { preset: 'parallax', params: { ...params, duration: 900 }, enabled: false } };
    expect(blockState('PRODUCTS', block, row)).toEqual({ preset: 'parallax', params: { ...params, duration: 900 }, enabled: false });
  });

  it('écarte un preset interdit stocké', () => {
    const row = { elementKey: 'title', preset: 'pin', params, enabled: true, draft: null };
    expect(blockState('PRODUCTS', block, row).preset).toBe('mask');
  });

  it('désactiver la section désactive ses éléments sans effacer leurs réglages (CA2)', () => {
    const states = { title: { preset: 'reveal' as const, params: { ...params, duration: 900 }, enabled: true } };
    const off = previewMotion('PRODUCTS', false, states, false);
    expect(off.elements.title!.enabled).toBe(false);
    expect(off.elements.title!.duration).toBe(900);
  });

  it('simule la réduction des animations (US-205 CA3)', () => {
    const states = { title: { preset: 'reveal' as const, params, enabled: true } };
    expect(Object.values(previewMotion('PRODUCTS', true, states, true).elements).every((m) => !m.enabled)).toBe(true);
  });

  it('l’interrupteur sans élément vise la section', () => {
    expect(toggleAnimationSchema.parse({ sectionId: 's', enabled: false }).elementKey).toBeUndefined();
  });
});
