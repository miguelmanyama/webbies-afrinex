import type { ZodError } from 'zod';
import { type AppErrorCode, isAppError, ValidationError } from './errors';

/** Erreur sérialisable renvoyée au client (jamais d'objet Error brut). */
export type ActionError = {
  code: AppErrorCode;
  message: string;
  fieldErrors?: Record<string, string[]>;
  details?: Record<string, unknown>;
};

export type ActionResult<T = void> = { ok: true; data: T } | { ok: false; error: ActionError };

export function ok(): ActionResult<void>;
export function ok<T>(data: T): ActionResult<T>;
export function ok<T>(data?: T): ActionResult<T | undefined> {
  return { ok: true, data };
}

const isZodError = (e: unknown): e is ZodError =>
  typeof e === 'object' && e !== null && (e as { name?: unknown }).name === 'ZodError' && 'issues' in e;

/** Regroupe les issues zod par chemin de champ (`contact.email` → ["…"]). */
export function zodFieldErrors(error: ZodError): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length ? issue.path.join('.') : '_form';
    (out[key] ??= []).push(issue.message);
  }
  return out;
}

/**
 * Convertit n'importe quelle erreur en `ActionResult` d'échec.
 * Les erreurs inconnues sont masquées (message générique) pour ne rien divulguer.
 */
export function fail(error: unknown): { ok: false; error: ActionError } {
  if (isZodError(error)) {
    const v = new ValidationError(zodFieldErrors(error));
    return { ok: false, error: { code: v.code, message: v.message, fieldErrors: v.fieldErrors } };
  }
  if (error instanceof ValidationError) {
    return { ok: false, error: { code: error.code, message: error.message, fieldErrors: error.fieldErrors } };
  }
  if (isAppError(error)) {
    return { ok: false, error: { code: error.code, message: error.message, details: error.details } };
  }
  return { ok: false, error: { code: 'INTERNAL', message: 'Une erreur inattendue est survenue' } };
}
