import 'server-only';
import { createHmac } from 'node:crypto';
import { env } from '@/core/env';

/**
 * Limiteur à fenêtre glissante stocké en base (`RateLimitHit`) — compatible serverless :
 * aucun état en mémoire n'est partagé entre instances Amplify. Utilisé par le formulaire
 * de contact (US-064 : 5 envois / heure / IP). L'authentification utilise celui de Better Auth.
 */
export type RateLimitStore = {
  countSince(key: string, since: Date): Promise<number>;
  oldestSince(key: string, since: Date): Promise<Date | null>;
  add(key: string, at: Date): Promise<void>;
  purgeBefore(key: string, before: Date): Promise<void>;
};

export type RateLimitDecision = { allowed: true; remaining: number } | { allowed: false; retryAfterMs: number };

export async function hitRateLimit(
  store: RateLimitStore,
  opts: { key: string; limit: number; windowMs: number; now?: Date },
): Promise<RateLimitDecision> {
  const now = opts.now ?? new Date();
  const since = new Date(now.getTime() - opts.windowMs);
  // Ménage opportuniste : les tentatives hors fenêtre ne servent plus.
  await store.purgeBefore(opts.key, since);
  const count = await store.countSince(opts.key, since);
  if (count >= opts.limit) {
    const oldest = await store.oldestSince(opts.key, since);
    const retryAfterMs = oldest ? Math.max(0, oldest.getTime() + opts.windowMs - now.getTime()) : opts.windowMs;
    return { allowed: false, retryAfterMs };
  }
  await store.add(opts.key, now);
  return { allowed: true, remaining: opts.limit - count - 1 };
}

/** Store Prisma (chargé à la demande pour garder `hitRateLimit` testable sans base). */
export async function prismaRateLimitStore(): Promise<RateLimitStore> {
  const { db } = await import('@/server/db');
  return {
    countSince: (key, since) => db.rateLimitHit.count({ where: { key, at: { gt: since } } }),
    oldestSince: async (key, since) =>
      (await db.rateLimitHit.findFirst({ where: { key, at: { gt: since } }, orderBy: { at: 'asc' }, select: { at: true } }))
        ?.at ?? null,
    add: async (key, at) => {
      await db.rateLimitHit.create({ data: { key, at } });
    },
    purgeBefore: async (key, before) => {
      await db.rateLimitHit.deleteMany({ where: { key, at: { lte: before } } });
    },
  };
}

/** Empreinte salée d'une IP (HMAC-SHA-256) : l'IP n'est jamais stockée en clair (US-064 CA4). */
export function hashIp(ip: string, salt: string = env.IP_HASH_SALT): string {
  return createHmac('sha256', salt).update(ip.trim().toLowerCase()).digest('hex');
}

/** IP du client derrière CloudFront / Amplify (premier élément de X-Forwarded-For). */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return headers.get('x-real-ip')?.trim() || 'unknown';
}
