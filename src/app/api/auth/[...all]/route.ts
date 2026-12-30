import { toNextJsHandler } from 'better-auth/next-js';
import { auth } from '@/server/auth/auth';

/** Handler Better Auth : connexion, 2FA, réinitialisation, session, administration des comptes. */
export const { GET, POST } = toNextJsHandler(auth);
