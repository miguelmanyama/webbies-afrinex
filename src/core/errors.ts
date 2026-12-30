/**
 * Erreurs applicatives typées. Les Server Actions ne les relancent jamais vers
 * le client : elles sont converties en `ActionResult` via `fail()`.
 */
export type AppErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'VALIDATION'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'RATE_LIMITED'
  | 'INTERNAL';

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly details?: Record<string, unknown>;

  constructor(code: AppErrorCode, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.details = details;
  }
}

export class Unauthorized extends AppError {
  constructor(message = 'Authentification requise') {
    super('UNAUTHORIZED', message);
    this.name = 'Unauthorized';
  }
}

export class Forbidden extends AppError {
  constructor(domain?: string, message = 'Accès refusé') {
    super('FORBIDDEN', message, domain ? { domain } : undefined);
    this.name = 'Forbidden';
  }
}

export class NotFound extends AppError {
  constructor(message = 'Élément introuvable', details?: Record<string, unknown>) {
    super('NOT_FOUND', message, details);
    this.name = 'NotFound';
  }
}

export class Conflict extends AppError {
  constructor(message: string, details?: Record<string, unknown>) {
    super('CONFLICT', message, details);
    this.name = 'Conflict';
  }
}

export class RateLimited extends AppError {
  constructor(message = 'Trop de tentatives, réessayez plus tard', details?: Record<string, unknown>) {
    super('RATE_LIMITED', message, details);
    this.name = 'RateLimited';
  }
}

/** Erreurs de validation champ par champ (alimentées par zod ou une règle métier). */
export class ValidationError extends AppError {
  readonly fieldErrors: Record<string, string[]>;

  constructor(fieldErrors: Record<string, string[]>, message = 'Certains champs sont invalides') {
    super('VALIDATION', message, { fieldErrors });
    this.name = 'ValidationError';
    this.fieldErrors = fieldErrors;
  }
}

export const isAppError = (e: unknown): e is AppError => e instanceof AppError;
