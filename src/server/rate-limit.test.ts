// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { clientIp, hashIp, hitRateLimit, type RateLimitStore } from './rate-limit';

function memoryStore(): RateLimitStore & { hits: Array<{ key: string; at: Date }> } {
  const hits: Array<{ key: string; at: Date }> = [];
  return {
    hits,
    countSince: async (key, since) => hits.filter((h) => h.key === key && h.at > since).length,
    oldestSince: async (key, since) =>
      hits.filter((h) => h.key === key && h.at > since).sort((a, b) => +a.at - +b.at)[0]?.at ?? null,
    add: async (key, at) => void hits.push({ key, at }),
    purgeBefore: async (key, before) => {
      for (let i = hits.length - 1; i >= 0; i--) if (hits[i].key === key && hits[i].at <= before) hits.splice(i, 1);
    },
  };
}

const HOUR = 3600_000;
const t0 = new Date('2027-01-25T08:00:00Z');
const at = (ms: number) => new Date(t0.getTime() + ms);

describe('hitRateLimit', () => {
  it('accepte 5 envois par heure puis refuse le 6e (US-064 CA3)', async () => {
    const store = memoryStore();
    for (let i = 0; i < 5; i++) {
      const d = await hitRateLimit(store, { key: 'contact:ip', limit: 5, windowMs: HOUR, now: at(i * 60_000) });
      expect(d).toEqual({ allowed: true, remaining: 4 - i });
    }
    const refused = await hitRateLimit(store, { key: 'contact:ip', limit: 5, windowMs: HOUR, now: at(10 * 60_000) });
    expect(refused).toEqual({ allowed: false, retryAfterMs: 50 * 60_000 });
    expect(store.hits).toHaveLength(5); // un refus n'est pas compté
  });

  it('libère la fenêtre au fil du temps (fenêtre glissante)', async () => {
    const store = memoryStore();
    for (let i = 0; i < 5; i++) await hitRateLimit(store, { key: 'k', limit: 5, windowMs: HOUR, now: at(i * 60_000) });
    const later = await hitRateLimit(store, { key: 'k', limit: 5, windowMs: HOUR, now: at(HOUR + 30_000) });
    expect(later.allowed).toBe(true);
    expect(store.hits.length).toBeLessThanOrEqual(5); // anciennes tentatives purgées
  });

  it('isole les clés', async () => {
    const store = memoryStore();
    for (let i = 0; i < 5; i++) await hitRateLimit(store, { key: 'a', limit: 5, windowMs: HOUR, now: t0 });
    expect((await hitRateLimit(store, { key: 'b', limit: 5, windowMs: HOUR, now: t0 })).allowed).toBe(true);
  });
});

describe('hashIp / clientIp', () => {
  it('produit une empreinte stable, salée, sans l’IP en clair', () => {
    const h = hashIp('41.202.207.1', 'sel-de-test-0123456');
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(h).not.toContain('41.202');
    expect(hashIp(' 41.202.207.1 ', 'sel-de-test-0123456')).toBe(h);
    expect(hashIp('41.202.207.1', 'autre-sel-0123456789')).not.toBe(h);
  });

  it('lit la première IP de X-Forwarded-For', () => {
    expect(clientIp(new Headers({ 'x-forwarded-for': '41.202.207.1, 10.0.0.1' }))).toBe('41.202.207.1');
    expect(clientIp(new Headers({ 'x-real-ip': '41.1.1.1' }))).toBe('41.1.1.1');
    expect(clientIp(new Headers())).toBe('unknown');
  });
});
