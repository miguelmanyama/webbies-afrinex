import { z } from 'zod';
import { PASSWORD_MIN } from '@/config/auth';
import { authCopy } from './copy';

/** Schémas des formulaires d'authentification, partagés client / serveur. */
const email = z.string().trim().min(1, authCopy.required).pipe(z.email(authCopy.invalidEmail));

export const loginSchema = z.object({
  email,
  password: z.string().min(1, authCopy.required),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotSchema = z.object({ email });
export type ForgotInput = z.infer<typeof forgotSchema>;

export const resetSchema = z
  .object({
    password: z.string().min(PASSWORD_MIN, authCopy.minLength).max(128),
    confirm: z.string().min(1, authCopy.required),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: authCopy.mismatch });
export type ResetInput = z.infer<typeof resetSchema>;

export const totpCodeSchema = z.string().regex(/^\d{6}$/, authCopy.wrongCode);
/** Codes de secours Better Auth : 10 caractères alphanumériques, tiret toléré à la saisie. */
export const backupCodeSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ''))
  .pipe(z.string().regex(/^[A-Za-z0-9]{10}$/, authCopy.wrongCode));

export const setupPasswordSchema = z.object({ password: z.string().min(1, authCopy.required) });

/** Erreur renvoyée par le client Better Auth. */
export type AuthClientError = { status?: number; code?: string; message?: string } | null | undefined;

export type AuthErrorContext = 'login' | 'verify' | 'forgot' | 'reset' | 'setup';

/** Traduit une erreur Better Auth en message français (jamais le message brut, en anglais). */
export function authErrorMessage(error: AuthClientError, context: AuthErrorContext): string {
  if (!error) return authCopy.unexpected;
  const { status, code } = error;

  if (code === 'BANNED_USER') return authCopy.deactivated;
  if (code === 'PASSWORD_COMPROMISED') return authCopy.passwordCompromised;
  if (code === 'INVALID_TWO_FACTOR_COOKIE') return authCopy.verifyExpired;

  if (status === 429 || code === 'ACCOUNT_TEMPORARILY_LOCKED' || code === 'TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE') {
    if (context === 'verify') return authCopy.verifyLocked;
    if (context === 'forgot') return authCopy.tooManyResets;
    return authCopy.locked;
  }

  switch (context) {
    case 'login':
      return status === 401 || status === 400 ? authCopy.invalidCredentials : authCopy.unexpected;
    case 'verify':
      return authCopy.wrongCode;
    case 'setup':
      return status === 400 || status === 401 ? (code === 'INVALID_CODE' ? authCopy.wrongCode : authCopy.invalidCredentials) : authCopy.unexpected;
    case 'reset':
      return code === 'INVALID_TOKEN' || status === 400 ? authCopy.linkInvalid : authCopy.unexpected;
    default:
      return authCopy.unexpected;
  }
}
