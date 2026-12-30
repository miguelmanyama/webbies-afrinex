import { describe, expect, it } from 'vitest';
import { passwordStrength } from '@/config/auth';
import { authCopy } from './copy';
import { authErrorMessage, backupCodeSchema, forgotSchema, loginSchema, resetSchema, totpCodeSchema } from './schema';

const firstError = (r: { success: boolean; error?: { issues: Array<{ message: string; path: PropertyKey[] }> } }) =>
  r.error?.issues[0];

describe('loginSchema', () => {
  it('exige email et mot de passe', () => {
    expect(firstError(loginSchema.safeParse({ email: '', password: 'x' }))?.message).toBe(authCopy.required);
    expect(firstError(loginSchema.safeParse({ email: 'a@b.cm', password: '' }))?.message).toBe(authCopy.required);
  });
  it('signale un email incomplet', () => {
    expect(firstError(forgotSchema.safeParse({ email: 'paul@' }))?.message).toBe(authCopy.invalidEmail);
  });
  it('accepte et nettoie un email valide', () => {
    expect(loginSchema.parse({ email: ' paul@afrinex.cm ', password: 'x' }).email).toBe('paul@afrinex.cm');
  });
});

describe('resetSchema (US-015)', () => {
  it('refuse moins de 12 caractères', () => {
    expect(firstError(resetSchema.safeParse({ password: 'court', confirm: 'court' }))?.message).toBe('12 caractères minimum');
  });
  it('refuse une confirmation différente, sur le champ de confirmation', () => {
    const issue = firstError(resetSchema.safeParse({ password: 'un-long-mot-de-passe', confirm: 'autre-chose-1234' }));
    expect(issue?.message).toBe('Les deux mots de passe ne correspondent pas');
    expect(issue?.path).toEqual(['confirm']);
  });
  it('accepte un mot de passe conforme', () => {
    expect(resetSchema.safeParse({ password: 'Douala-2027!x', confirm: 'Douala-2027!x' }).success).toBe(true);
  });
});

describe('codes 2FA (US-011)', () => {
  it('valide un code TOTP à 6 chiffres', () => {
    expect(totpCodeSchema.safeParse('123456').success).toBe(true);
    expect(totpCodeSchema.safeParse('12345').success).toBe(false);
    expect(totpCodeSchema.safeParse('12a456').success).toBe(false);
  });
  it('normalise un code de secours', () => {
    expect(backupCodeSchema.parse(' abcde-12345 ')).toBe('abcde12345');
    expect(backupCodeSchema.safeParse('abc').success).toBe(false);
  });
});

describe('passwordStrength', () => {
  it('note de 0 à 4', () => {
    expect(passwordStrength('')).toBe(0);
    expect(passwordStrength('court')).toBe(1);
    expect(passwordStrength('aaaaaaaaaaaa')).toBe(1);
    expect(passwordStrength('Douala2027ab')).toBe(2);
    expect(passwordStrength('Douala-2027-Afrinex!')).toBe(4);
  });
});

describe('authErrorMessage', () => {
  it('reste générique sur un échec de connexion (US-010 CA3)', () => {
    expect(authErrorMessage({ status: 401, code: 'INVALID_EMAIL_OR_PASSWORD' }, 'login')).toBe('Email ou mot de passe incorrect');
  });
  it('explique le blocage (US-010 CA4, US-011 CA3)', () => {
    expect(authErrorMessage({ status: 429 }, 'login')).toBe(authCopy.locked);
    expect(authErrorMessage({ status: 429, code: 'ACCOUNT_TEMPORARILY_LOCKED' }, 'verify')).toBe(authCopy.verifyLocked);
    expect(authErrorMessage({ status: 429 }, 'forgot')).toBe(authCopy.tooManyResets);
  });
  it('traduit les cas particuliers', () => {
    expect(authErrorMessage({ status: 403, code: 'BANNED_USER' }, 'login')).toBe(authCopy.deactivated);
    expect(authErrorMessage({ status: 401, code: 'INVALID_CODE' }, 'verify')).toBe('Code incorrect');
    expect(authErrorMessage({ status: 401, code: 'INVALID_TWO_FACTOR_COOKIE' }, 'verify')).toBe(authCopy.verifyExpired);
    expect(authErrorMessage({ status: 400, code: 'INVALID_TOKEN' }, 'reset')).toBe(authCopy.linkInvalid);
    expect(authErrorMessage({ status: 500 }, 'login')).toBe(authCopy.unexpected);
    expect(authErrorMessage(null, 'login')).toBe(authCopy.unexpected);
  });
});
