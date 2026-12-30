import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { fail, ok, zodFieldErrors } from './action-result';
import { parseEnv } from './env';
import { AppError, Conflict, Forbidden, isAppError, NotFound, RateLimited, Unauthorized, ValidationError } from './errors';

describe('errors', () => {
  it('chaque erreur porte son code', () => {
    expect(new Unauthorized().code).toBe('UNAUTHORIZED');
    expect(new Forbidden('theme').details).toEqual({ domain: 'theme' });
    expect(new Forbidden().details).toBeUndefined();
    expect(new NotFound().code).toBe('NOT_FOUND');
    expect(new Conflict('Média utilisé', { count: 2 }).details).toEqual({ count: 2 });
    expect(new RateLimited().code).toBe('RATE_LIMITED');
    expect(isAppError(new ValidationError({ email: ['x'] }))).toBe(true);
    expect(isAppError(new Error('x'))).toBe(false);
  });
});

describe('action-result', () => {
  it('ok() avec et sans donnée', () => {
    expect(ok()).toEqual({ ok: true, data: undefined });
    expect(ok({ id: 'a' })).toEqual({ ok: true, data: { id: 'a' } });
  });

  it('fail() convertit une erreur zod en erreurs par champ', () => {
    const schema = z.object({ email: z.email('Email invalide'), name: z.string().min(1, 'Requis') });
    const r = schema.safeParse({ email: 'x', name: '' });
    expect(r.success).toBe(false);
    const res = fail(r.error);
    expect(res.error.code).toBe('VALIDATION');
    expect(res.error.fieldErrors).toEqual({ email: ['Email invalide'], name: ['Requis'] });
  });

  it('zodFieldErrors regroupe les issues sans chemin dans _form', () => {
    const r = z.string().refine(() => false, 'Formulaire invalide').safeParse('a');
    expect(zodFieldErrors(r.error!)).toEqual({ _form: ['Formulaire invalide'] });
  });

  it('fail() conserve code et détails des AppError', () => {
    expect(fail(new Conflict('Média utilisé', { count: 1 })).error).toEqual({
      code: 'CONFLICT',
      message: 'Média utilisé',
      details: { count: 1 },
    });
    expect(fail(new ValidationError({ a: ['b'] })).error.fieldErrors).toEqual({ a: ['b'] });
    expect(fail(new AppError('FORBIDDEN', 'Non')).error.code).toBe('FORBIDDEN');
  });

  it('fail() masque les erreurs inconnues', () => {
    expect(fail(new Error('secret SQL')).error).toEqual({ code: 'INTERNAL', message: 'Une erreur inattendue est survenue' });
  });
});

describe('parseEnv', () => {
  const valid = {
    DATABASE_URL: 'postgresql://u:p@localhost:5432/afrinex',
    BETTER_AUTH_SECRET: 'x'.repeat(32),
    BETTER_AUTH_URL: 'http://localhost:3000',
    S3_BUCKET: 'afrinex-site-media',
    S3_REGION: 'eu-west-3',
    MEDIA_CDN_URL: 'https://cdn.example.com',
    SMTP_HOST: 'localhost',
    SMTP_PORT: '1025',
    MAIL_FROM: 'Afrinex <no-reply@example.com>',
    CRON_SECRET: 'c'.repeat(32),
    IP_HASH_SALT: 's'.repeat(16),
  };

  it('accepte un environnement complet et convertit les nombres', () => {
    const env = parseEnv(valid);
    expect(env.SMTP_PORT).toBe(1025);
    expect(env.NODE_ENV).toBe('development');
  });

  it('refuse de démarrer si une variable manque', () => {
    const incomplete: Record<string, string | undefined> = { ...valid, DATABASE_URL: undefined };
    expect(() => parseEnv(incomplete)).toThrow(/DATABASE_URL/);
  });

  it('refuse un secret trop court', () => {
    expect(() => parseEnv({ ...valid, CRON_SECRET: 'court' })).toThrow(/CRON_SECRET/);
  });
});
