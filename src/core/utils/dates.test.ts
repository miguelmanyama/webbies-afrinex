import { describe, expect, it } from 'vitest';
import {
  formatDate,
  formatDateTime,
  formatShortDay,
  formatTime,
  inDouala,
  isValidRange,
  parseDoualaLocal,
  toDoualaLocalInput,
} from './dates';

// 25/01/2027 07:00 UTC = 08:00 à Douala (UTC+1, pas d'heure d'été)
const instant = new Date('2027-01-25T07:00:00Z');

describe('affichage dans le fuseau Africa/Douala', () => {
  it('formate date, heure et date-heure', () => {
    expect(formatDate(instant)).toBe('25/01/2027');
    expect(formatTime(instant)).toBe('08:00');
    expect(formatDateTime(instant)).toBe('25/01/2027 à 08:00');
    expect(formatShortDay(instant)).toBe('25 janv.');
  });

  it('change de jour à minuit heure de Douala, pas UTC', () => {
    expect(formatDate(new Date('2027-01-31T23:30:00Z'))).toBe('01/02/2027');
    expect(inDouala(new Date('2027-01-31T23:30:00Z')).getHours()).toBe(0);
  });

  it('pas d’heure d’été en juillet', () => {
    expect(formatTime(new Date('2027-07-01T07:00:00Z'))).toBe('08:00');
  });
});

describe('parseDoualaLocal', () => {
  it('interprète la saisie comme heure de Douala', () => {
    expect(parseDoualaLocal('2027-01-25T08:00')?.toISOString()).toBe('2027-01-25T07:00:00.000Z');
  });

  it('refuse les saisies invalides ou impossibles', () => {
    expect(parseDoualaLocal('')).toBeNull();
    expect(parseDoualaLocal('2027-01-25')).toBeNull();
    expect(parseDoualaLocal('2027-02-31T08:00')).toBeNull();
    expect(parseDoualaLocal('2027-01-25T25:00')).toBeNull();
  });

  it('aller-retour avec toDoualaLocalInput', () => {
    expect(toDoualaLocalInput(instant)).toBe('2027-01-25T08:00');
    expect(parseDoualaLocal(toDoualaLocalInput(instant))?.getTime()).toBe(instant.getTime());
  });
});

describe('isValidRange (R6)', () => {
  it('exige une fin strictement postérieure au début', () => {
    const later = new Date(instant.getTime() + 60_000);
    expect(isValidRange(instant, later)).toBe(true);
    expect(isValidRange(instant, instant)).toBe(false);
    expect(isValidRange(later, instant)).toBe(false);
  });
});
