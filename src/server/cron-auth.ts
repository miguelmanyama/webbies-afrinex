import 'server-only';
import { createHash, timingSafeEqual } from 'node:crypto';

/** En-tête porté par l'appel EventBridge (US-240 CA3). */
export const CRON_SECRET_HEADER = 'x-cron-secret';

const digest = (value: string) => createHash('sha256').update(value, 'utf8').digest();

/**
 * Compare le secret reçu au secret attendu **à temps constant** : les deux valeurs sont d'abord
 * hachées (longueurs égales), si bien que ni le contenu ni la longueur du secret ne fuient par le temps de réponse.
 */
export function isValidCronSecret(received: string | null | undefined, expected: string): boolean {
  if (!received || !expected) return false;
  return timingSafeEqual(digest(received), digest(expected));
}
