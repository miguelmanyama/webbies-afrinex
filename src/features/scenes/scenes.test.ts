import { describe, expect, it } from 'vitest';
import { budgets, uploadLimits } from '@/config/budgets';
import { captureView, moveCamera, perfLevel, perfWarning, publishBlocker } from './rules';
import { sceneDraftSchema } from './schema';

const cam = (x: number) => ({ position: [x, 0, 0] as [number, number, number], target: [0, 0, 0] as [number, number, number], fov: 40 });

describe('impact estimé (US-215)', () => {
  it('vert sous le budget, orange au-delà du seuil, rouge au-delà du budget', () => {
    expect(perfLevel({ bytes: 1_000_000, triangles: 50_000, textures: 4 })).toBe('ok');
    expect(perfLevel({ bytes: 1_000_000, triangles: budgets.scene.triangles.ok + 1, textures: 4 })).toBe('warn');
    expect(perfLevel({ bytes: 1_000_000, triangles: 50_000, textures: budgets.scene.textures.warn + 1 })).toBe('over');
    expect(perfLevel({ bytes: uploadLimits.MODEL3D.maxBytes + 1, triangles: null, textures: null })).toBe('over');
  });

  it('avertit au-delà du budget (CA3)', () => {
    expect(perfWarning('over')).toBe('Cette scène risque de ralentir les appareils modestes');
    expect(perfWarning('warn')).toBeNull();
    expect(perfLevel({ bytes: null, triangles: null, textures: null })).toBeNull();
  });
});

describe('caméras (US-211)', () => {
  it('arrondit et borne la vue capturée', () => {
    expect(captureView([1.23456, 900, -2], [0, 0.555, 0], 120)).toEqual({ position: [1.23, 500, -2], target: [0, 0.56, 0], fov: 90 });
  });

  it('réordonne les vues sans sortir de la liste', () => {
    const list = [cam(1), cam(2), cam(3)];
    expect(moveCamera(list, 0, 1).map((c) => c.position[0])).toEqual([2, 1, 3]);
    expect(moveCamera(list, 0, -1)).toBe(list);
  });
});

describe('rendu de secours (US-214, R12)', () => {
  it('bloque la publication sans secours, puis sans modèle', () => {
    expect(publishBlocker({ modelMediaId: 'm', fallbackMediaId: null })).toBe('Ajoutez un rendu de secours avant de publier');
    expect(publishBlocker({ modelMediaId: null, fallbackMediaId: 'f' })).toBe('Choisissez un modèle 3D avant de publier');
    expect(publishBlocker({ modelMediaId: 'm', fallbackMediaId: 'f' })).toBeNull();
  });

  it('accepte un brouillon sans secours mais refuse plus de 8 vues', () => {
    const base = { sectionId: 's', modelMediaId: null, fallbackMediaId: null, lighting: 'DUSK', followPointer: true, deviceTilt: false };
    expect(sceneDraftSchema.safeParse({ ...base, cameras: [] }).success).toBe(true);
    expect(sceneDraftSchema.safeParse({ ...base, cameras: Array.from({ length: 9 }, (_, i) => cam(i)) }).success).toBe(false);
  });
});
