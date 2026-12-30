import 'server-only';
import { createHash, randomBytes } from 'node:crypto';

/**
 * Jeton d'invitation (US-021, architecture §9.1) : 32 octets aléatoires transmis une seule fois
 * dans l'email ; seule l'empreinte SHA-256 est stockée (une fuite de la base ne donne aucun lien).
 */
export const hashInvitationToken = (token: string): string => createHash('sha256').update(token).digest('hex');

export function createInvitationToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, tokenHash: hashInvitationToken(token) };
}
