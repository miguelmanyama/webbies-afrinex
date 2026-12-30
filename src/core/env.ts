import { z } from 'zod';

/**
 * Variables d'environnement serveur. `env` est validé au premier accès :
 * une variable manquante ou invalide fait échouer le démarrage avec un message clair.
 * Ne jamais importer ce module depuis un composant client.
 */
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

  DATABASE_URL: z.url(),

  BETTER_AUTH_SECRET: z.string().min(32, 'BETTER_AUTH_SECRET doit faire au moins 32 caractères'),
  BETTER_AUTH_URL: z.url(),

  S3_BUCKET: z.string().min(1),
  S3_REGION: z.string().min(1),
  /** Endpoint S3 personnalisé (MinIO en local) ; absent en production. */
  S3_ENDPOINT: z.url().optional(),
  MEDIA_CDN_URL: z.url(),

  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().int().positive(),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  MAIL_FROM: z.string().min(3),

  CRON_SECRET: z.string().min(32, 'CRON_SECRET doit faire au moins 32 caractères'),
  IP_HASH_SALT: z.string().min(16, 'IP_HASH_SALT doit faire au moins 16 caractères'),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const lines = result.error.issues.map((i) => `  • ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Variables d'environnement invalides ou manquantes :\n${lines.join('\n')}`);
  }
  return result.data;
}

let cached: Env | undefined;

/** Accès paresseux : la validation a lieu au premier usage côté serveur. */
export const env: Env = new Proxy({} as Env, {
  get(_target, key: string) {
    cached ??= parseEnv(process.env);
    return cached[key as keyof Env];
  },
});
