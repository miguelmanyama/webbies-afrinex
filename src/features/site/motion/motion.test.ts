import { describe, expect, it } from 'vitest';
import { motionBounds } from '@/config/motion/bounds';
import { elementKeysOf, motionElements, SECTION_KEY } from '@/config/motion/elements';
import { cameraAt } from '../three/camera-path';
import { parseIconRef, isIconValue } from '../icons';
import { detectQuality, downgrade, isSustainedLowFps, qualityCaps } from './quality';
import { normalizeParams, resolveSectionMotion } from './resolve';
import { activeChapter, chapterFrame, chapterScrollOffset, STORY } from './story';
import { parallaxRange, revealFrom, timelineEntries, timing } from './timeline';

describe('resolveSectionMotion (US-171, US-201, US-204, R10)', () => {
  it('applique les valeurs par défaut des éléments', () => {
    const m = resolveSectionMotion('CHAPTER', true, []);
    expect(m.section.preset).toBe('pin');
    expect(m.elements.title).toMatchObject({ preset: 'mask', duration: 600, enabled: true });
    expect(Object.keys(m.elements)).toEqual(motionElements.CHAPTER.elements.map((e) => e.key));
  });

  it('ramène les paramètres hors bornes à la borne (R10)', () => {
    const p = normalizeParams({ duration: 99_999, delay: -50, intensity: 400, easing: 'inconnu' }, 'reveal');
    expect(p).toEqual({ duration: motionBounds.duration.max, delay: 0, intensity: 100, easing: 'soft' });
  });

  it('refuse pin et scrub sur un élément (US-201 CA2)', () => {
    const m = resolveSectionMotion('HERO', true, [{ elementKey: 'title', preset: 'pin', params: {}, enabled: true }]);
    expect(m.elements.title?.preset).toBe('mask');
  });

  it('une section désactivée désactive ses éléments sans perdre leurs réglages (US-204 CA2)', () => {
    const rows = [{ elementKey: 'title', preset: 'reveal', params: { duration: 900 }, enabled: true }];
    const m = resolveSectionMotion('PRODUCTS', false, rows);
    expect(m.elements.title).toMatchObject({ preset: 'reveal', duration: 900, enabled: false });
  });

  it('« Aucune » et un élément désactivé restent dans leur état final (US-204 CA3)', () => {
    const m = resolveSectionMotion('PRODUCTS', true, [
      { elementKey: 'title', preset: 'none', params: {}, enabled: true },
      { elementKey: 'intro', preset: 'reveal', params: {}, enabled: false },
    ]);
    expect(m.elements.title?.enabled).toBe(false);
    expect(m.elements.intro?.enabled).toBe(false);
  });

  it('chaque type expose la section entière puis ses éléments', () => {
    expect(elementKeysOf('STATS')[0]).toBe(SECTION_KEY);
  });
});

describe('timeline (US-171, US-205)', () => {
  const m = resolveSectionMotion('PRODUCTS', true, [{ elementKey: 'title', preset: 'reveal', params: { duration: 5000, delay: 100, intensity: 50, easing: 'snappy' }, enabled: true }]);
  it('convertit en secondes bornées', () => {
    expect(timing(m.elements.title!)).toEqual({ duration: 1.5, delay: 0.1, ease: 'power3.inOut' });
  });
  it('la translation de révélation dépend de l’intensité', () => {
    expect(revealFrom(m.elements.title!)).toEqual({ autoAlpha: 0, y: 28 });
  });
  it('la parallaxe reste dans ±12 %', () => {
    const r = parallaxRange({ ...m.elements.title!, intensity: 100 });
    expect(r.from.yPercent).toBe(12);
    expect(r.to.yPercent).toBe(-12);
  });
  it('liste délai et durée de chaque élément', () => {
    expect(timelineEntries(m, ['title', 'cards'])).toEqual([
      { key: 'title', preset: 'reveal', start: 100, end: 1600, enabled: true },
      { key: 'cards', preset: 'reveal', start: 0, end: 600, enabled: true },
    ]);
  });
});

describe('detectQuality (US-183)', () => {
  it('réduction des mouvements → basse, quel que soit l’appareil (R11)', () => {
    expect(detectQuality({ reducedMotion: true, deviceMemory: 16, hardwareConcurrency: 16, gpuRenderer: 'RTX' })).toBe('low');
  });
  it('économie de données ou 2G → basse', () => {
    expect(detectQuality({ reducedMotion: false, saveData: true })).toBe('low');
    expect(detectQuality({ reducedMotion: false, effectiveType: '2g' })).toBe('low');
  });
  it('appareil puissant → haute ; sans indice → moyenne', () => {
    expect(detectQuality({ reducedMotion: false, deviceMemory: 8, hardwareConcurrency: 8, effectiveType: '4g', gpuRenderer: 'Apple GPU' })).toBe('high');
    expect(detectQuality({ reducedMotion: false })).toBe('medium');
  });
  it('appareil modeste en 3G → basse', () => {
    expect(detectQuality({ reducedMotion: false, deviceMemory: 2, hardwareConcurrency: 4, effectiveType: '3g', gpuRenderer: 'Mali-T720' })).toBe('low');
  });
  it('sans WebGL → moyenne (la 3D passe sur son secours)', () => {
    expect(detectQuality({ reducedMotion: false, deviceMemory: 8, gpuRenderer: null })).toBe('medium');
  });
  it('rétrograde d’un niveau', () => {
    expect(downgrade('high')).toBe('medium');
    expect(downgrade('medium')).toBe('low');
    expect(downgrade('low')).toBe('low');
  });
  it('capacités par niveau (CA2, CA3)', () => {
    expect(qualityCaps('medium')).toMatchObject({ parallaxLayers: 2, videoVariant: 'mobile', dpr: 1, immersive: true });
    expect(qualityCaps('low')).toMatchObject({ immersive: false, scene3d: false, videoVariant: 'poster' });
  });
});

describe('isSustainedLowFps (US-183 CA4)', () => {
  const frames = (fps: number, seconds: number) => Array.from({ length: fps * seconds }, (_, i) => (i * 1000) / fps + 1);
  it('30 fps pendant 3 s → rétrogradation', () => expect(isSustainedLowFps(frames(30, 3.2))).toBe(true));
  it('60 fps → aucune rétrogradation', () => expect(isSustainedLowFps(frames(60, 4))).toBe(false));
  it('moins de 3 s mesurées → aucune décision', () => expect(isSustainedLowFps(frames(20, 2))).toBe(false));
});

describe('chapitres épinglés (US-172, US-174, US-175)', () => {
  it('titre à 10 %, paragraphe à 25 %, sortie à 85 %', () => {
    const at = (local: number) => chapterFrame(local / 4, 4, 0);
    expect(at(0.05)).toMatchObject({ titleOn: false, paragraphOn: false });
    expect(at(0.12)).toMatchObject({ titleOn: true, paragraphOn: false });
    expect(at(0.3)).toMatchObject({ titleOn: true, paragraphOn: true });
    expect(at(0.9)).toMatchObject({ titleOn: false, paragraphOn: false });
  });
  it('zoom de 1 à 1,35 sur le chapitre', () => {
    expect(chapterFrame(0, 4, 0).scale).toBe(1);
    expect(chapterFrame(0.2499, 4, 0).scale).toBeCloseTo(1.35, 2);
  });
  it('le suivant se découvre par masque pendant la sortie', () => {
    expect(chapterFrame(0.2, 4, 1)).toMatchObject({ visible: false, reveal: 0 });
    const f = chapterFrame((0.85 + 0.075) / 4, 4, 1);
    expect(f.visible).toBe(true);
    expect(f.reveal).toBeCloseTo(0.5, 2);
  });
  it('le dernier chapitre ne sort pas', () => {
    expect(chapterFrame(0.99, 4, 3).titleOn).toBe(true);
  });
  it('chapitre actif et défilement du rail', () => {
    expect(activeChapter(0.6, 4)).toBe(2);
    expect(activeChapter(1, 4)).toBe(3);
    expect(chapterScrollOffset(2, 1000)).toBe(Math.round((2 + STORY.railLanding) * STORY.stepScreens * 1000));
  });
});

describe('parcours de caméra (US-180 CA2)', () => {
  const a = { position: [0, 0, 10] as [number, number, number], target: [0, 0, 0] as [number, number, number], fov: 40 };
  const b = { position: [10, 0, 0] as [number, number, number], target: [0, 2, 0] as [number, number, number], fov: 60 };
  it('extrémités et milieu', () => {
    expect(cameraAt([a, b], 0)).toEqual(a);
    expect(cameraAt([a, b], 1)).toEqual(b);
    expect(cameraAt([a, b], 0.5).fov).toBe(50);
  });
  it('aucune vue → caméra par défaut ; progression invalide bornée', () => {
    expect(cameraAt([], 0.5).fov).toBe(40);
    expect(cameraAt([a, b], Number.NaN)).toEqual(a);
  });
});

describe('icônes (US-178, US-194)', () => {
  it('distingue le catalogue et les médias importés', () => {
    expect(parseIconRef('rocket')).toEqual({ kind: 'catalog', name: 'rocket' });
    expect(parseIconRef('media:abc123')).toEqual({ kind: 'media', mediaId: 'abc123' });
    expect(isIconValue('rocket')).toBe(true);
    expect(isIconValue('media:abc123')).toBe(true);
    expect(isIconValue('media:<script>')).toBe(false);
    expect(isIconValue('inconnue')).toBe(false);
  });
});
