import { describe, expect, it } from 'vitest';
import { allowedTransitions, excerpt, inboxHref, mailtoHref, parseInboxFilters, receivedLabel, setStatusSchema, telHref } from './inbox-schema';

describe('boîte de réception', () => {
  it('lit les filtres de l’URL avec des valeurs par défaut sûres (US-160)', () => {
    expect(parseInboxFilters({ statut: 'traite', q: 'biyong', page: '2', demande: 'cabcdefgh123' })).toEqual({
      status: 'HANDLED',
      q: 'biyong',
      page: 2,
      selected: 'cabcdefgh123',
    });
    expect(parseInboxFilters({ statut: 'inconnu', q: 'a', page: '-3', demande: '../x' })).toEqual({ status: 'NEW', q: undefined, page: 1, selected: undefined });
  });

  it('construit les liens en conservant les filtres', () => {
    const current = { status: 'HANDLED' as const, q: 'pme', page: 3, selected: 'cabcdefgh123' };
    expect(inboxHref('/cms/demandes', current, { selected: null, page: null })).toBe('/cms/demandes?statut=traite&q=pme');
    expect(inboxHref('/cms/demandes', current, { status: 'NEW', q: null, page: null, selected: null })).toBe('/cms/demandes');
  });

  it('autorise Nouveau → Traité, Nouveau/Traité → Archivé uniquement (US-162, US-163)', () => {
    expect(allowedTransitions('NEW')).toEqual(['HANDLED', 'ARCHIVED']);
    expect(allowedTransitions('HANDLED')).toEqual(['ARCHIVED']);
    expect(allowedTransitions('ARCHIVED')).toEqual([]);
    expect(setStatusSchema.safeParse({ id: 'cabcdefgh123', status: 'NEW' }).success).toBe(false);
  });

  it('prépare la réponse avec l’objet imposé et un lien d’appel (US-164)', () => {
    expect(mailtoHref('grace@exemple.cm')).toBe('mailto:grace@exemple.cm?subject=Votre%20demande%20Afrinex');
    expect(telHref('+237 6 77 12 45 90')).toBe('tel:+237677124590');
  });

  it('abrège le message et date la réception (US-160 CA2)', () => {
    expect(excerpt('Bonjour,\n  nous   livrons', 90)).toBe('Bonjour, nous livrons');
    expect(excerpt('x'.repeat(100), 10)).toBe(`${'x'.repeat(9)}…`);
    const now = new Date('2027-01-14T10:00:00Z');
    expect(receivedLabel('2027-01-14T08:47:00Z', now, 'Hier')).toBe('09:47');
    expect(receivedLabel('2027-01-13T08:00:00Z', now, 'Hier')).toBe('Hier');
    expect(receivedLabel('2027-01-12T08:00:00Z', now, 'Hier')).toBe('12/01');
  });
});
