import { describe, expect, it } from 'vitest';
import { barHeights, longDay, weeklyBuckets } from './rules';

describe('tableau de bord', () => {
  const now = new Date('2027-01-14T10:00:00Z');
  const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000);

  it('répartit les demandes en 8 semaines glissantes, la plus récente en dernier (US-070)', () => {
    const buckets = weeklyBuckets([daysAgo(0), daysAgo(6.9), daysAgo(7), daysAgo(55), daysAgo(60), new Date(now.getTime() + 1000)], now, 8);
    expect(buckets).toHaveLength(8);
    expect(buckets[7]).toBe(2); // 0 j et 6,9 j
    expect(buckets[6]).toBe(1); // 7 j
    expect(buckets[0]).toBe(1); // 55 j ; 60 j hors fenêtre, futur ignoré
    expect(buckets.reduce((a, b) => a + b, 0)).toBe(4);
  });

  it('calcule des hauteurs relatives visibles', () => {
    expect(barHeights([0, 0])).toEqual([0, 0]);
    expect(barHeights([1, 10, 0])).toEqual([10, 100, 0]);
    expect(barHeights([1, 100])[0]).toBe(8);
  });

  it('affiche la date du jour en heure de Douala', () => {
    expect(longDay(new Date('2027-01-13T23:30:00Z'))).toBe('Jeudi 14 janvier 2027');
  });
});
