import { describe, expect, it } from 'vitest';
import { contactCopy } from './copy';
import { contactSchema, contactSubmissionSchema, firstNameOf, looksAutomated, MIN_FILL_MS, normalizePhone, PHONE_PREFIX } from './schema';

const valid = {
  name: 'Grâce Ndongo',
  company: 'Mboa Market',
  email: 'grace@mboamarket.cm',
  phone: PHONE_PREFIX,
  message: 'Bonjour, nous voulons un site.',
};

describe('contactSchema (US-061)', () => {
  it('accepte une demande complète, téléphone facultatif', () => {
    expect(contactSchema.safeParse(valid).success).toBe(true);
    expect(contactSchema.safeParse({ ...valid, phone: '+237 6 99 00 11 22' }).success).toBe(true);
  });

  it('erreurs par champ', () => {
    const r = contactSchema.safeParse({ ...valid, name: '  ', email: 'grace@', phone: '+237 abc' });
    expect(r.success).toBe(false);
    const issues = Object.fromEntries((r.error?.issues ?? []).map((i) => [i.path[0], i.message]));
    expect(issues.name).toBe(contactCopy.required);
    expect(issues.email).toBe(contactCopy.invalidEmail);
    expect(issues.phone).toBe(contactCopy.invalidPhone);
  });

  it('limite la longueur du message', () => {
    expect(contactSchema.safeParse({ ...valid, message: 'x'.repeat(2001) }).success).toBe(false);
  });
});

describe('anti-spam (US-064)', () => {
  it('champ piège rempli ou saisie trop rapide → automatisé', () => {
    const now = 1_000_000;
    expect(looksAutomated({ website: 'http://spam', startedAt: 0 }, now)).toBe(true);
    expect(looksAutomated({ website: '', startedAt: now - MIN_FILL_MS + 1 }, now)).toBe(true);
    expect(looksAutomated({ website: '', startedAt: now - MIN_FILL_MS }, now)).toBe(false);
  });

  it('le schéma d’envoi exige l’horodatage', () => {
    expect(contactSubmissionSchema.safeParse(valid).success).toBe(false);
    expect(contactSubmissionSchema.parse({ ...valid, startedAt: 1 }).website).toBe('');
  });
});

describe('helpers', () => {
  it('normalise le téléphone, vide = null', () => {
    expect(normalizePhone(PHONE_PREFIX)).toBeNull();
    expect(normalizePhone(undefined)).toBeNull();
    expect(normalizePhone(' +237  699  00 11 22 ')).toBe('+237 699 00 11 22');
  });

  it('prénom pour la confirmation', () => {
    expect(firstNameOf('  Grâce   Ndongo ')).toBe('Grâce');
  });
});
