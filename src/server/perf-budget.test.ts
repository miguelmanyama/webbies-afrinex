// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { computePageBytes, servedBytes, type MediaWeight } from './perf-budget';

const MB = 1024 * 1024;
const image: MediaWeight = { id: 'img', type: 'IMAGE', bytes: 6 * MB, variants: { '1280w.webp': { key: 'k', bytes: 300_000 } } };
const video: MediaWeight = {
  id: 'vid',
  type: 'VIDEO',
  bytes: 9 * MB,
  variants: { desktop: { key: 'd', bytes: 7 * MB }, mobile: { key: 'm', bytes: 3 * MB }, poster: { key: 'p', bytes: 80_000 } },
};
const model: MediaWeight = { id: 'glb', type: 'MODEL3D', bytes: 4 * MB, variants: {} };
const media = new Map([image, video, model].map((m) => [m.id, m]));

describe('servedBytes', () => {
  it('compte la variante 1280w.webp pour une image', () => expect(servedBytes(image)).toBe(300_000));
  it("compte la vidéo desktop et son poster", () => expect(servedBytes(video)).toBe(7 * MB + 80_000));
  it("retombe sur le poids de l'original sans variante connue", () => {
    expect(servedBytes({ ...image, variants: {} })).toBe(6 * MB);
    expect(servedBytes({ ...image, variants: null })).toBe(6 * MB);
  });
});

describe('computePageBytes', () => {
  it('additionne médias et forfait JavaScript, sans doublon', () => {
    const res = computePageBytes(['img', 'img', 'glb'], media, { scriptBytes: 100_000, budget: 20 * MB });
    expect(res.pageBytes).toBe(100_000 + 300_000 + 4 * MB);
    expect(res.overBudget).toBe(false);
  });

  it('signale le dépassement et le média le plus lourd', () => {
    const res = computePageBytes(['img', 'vid', 'glb'], media, { scriptBytes: 0, budget: 10 * MB });
    expect(res.overBudget).toBe(true);
    expect(res.heaviest?.mediaId).toBe('vid');
    expect(res.heaviest?.share).toBe(Math.round(((7 * MB + 80_000) / res.pageBytes) * 100));
  });

  it('ignore les médias inconnus et gère une page vide', () => {
    const res = computePageBytes(['absent'], media, { scriptBytes: 1000, budget: 2000 });
    expect(res).toEqual({ pageBytes: 1000, overBudget: false, heaviest: null });
  });
});
