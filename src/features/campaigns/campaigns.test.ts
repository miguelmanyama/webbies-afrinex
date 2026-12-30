import { describe, expect, it } from 'vitest';
import { defaultTheme } from '@/config/theme/default-theme';
import { accentContrast, campaignHref, campaignStatus, campaignSummary, isIncoherentPeriod, matchesTab, tabCounts } from './rules';
import { campaignSaveSchema, END_BEFORE_START } from './schema';

const base = {
  name: 'Stock −20 %',
  format: 'BANNER',
  text: 'Afrinex Stock à −20 %',
  link: '#produits',
  mediaId: null,
  accentToken: 'accent',
  themeAccent: false,
  startsAt: '2027-01-01T07:00:00.000Z',
  endsAt: '2027-01-31T22:59:00.000Z',
  enabled: true,
  badges: [{ productId: 'p1', kind: 'PROMO' }],
};

describe('campagnes — schéma', () => {
  it('accepte une campagne valide', () => {
    expect(campaignSaveSchema.safeParse(base).success).toBe(true);
  });

  it('refuse une fin antérieure ou égale au début avec le message imposé (US-144, R6)', () => {
    for (const endsAt of ['2027-01-01T07:00:00.000Z', '2026-12-01T00:00:00.000Z']) {
      const r = campaignSaveSchema.safeParse({ ...base, endsAt });
      expect(r.success).toBe(false);
      expect(r.error?.issues.find((i) => i.path[0] === 'endsAt')?.message).toBe(END_BEFORE_START);
    }
  });

  it('exige les champs selon le format (US-141 CA2)', () => {
    expect(campaignSaveSchema.safeParse({ ...base, text: '' }).success).toBe(false);
    expect(campaignSaveSchema.safeParse({ ...base, format: 'FLOATING', mediaId: null }).success).toBe(false);
    expect(campaignSaveSchema.safeParse({ ...base, format: 'FLOATING', mediaId: 'm123' }).success).toBe(true);
    expect(campaignSaveSchema.safeParse({ ...base, format: 'NONE', text: '' }).success).toBe(true);
  });

  it('refuse une couleur libre : seuls les tokens de palette (US-142)', () => {
    expect(campaignSaveSchema.safeParse({ ...base, accentToken: 'rouge' }).success).toBe(false);
  });

  it('refuse deux badges pour un même produit (US-143 CA2)', () => {
    const r = campaignSaveSchema.safeParse({ ...base, badges: [{ productId: 'p1', kind: 'PROMO' }, { productId: 'p1', kind: 'NEW' }] });
    expect(r.success).toBe(false);
  });

  it('refuse un lien javascript: ou http', () => {
    expect(campaignSaveSchema.safeParse({ ...base, link: 'javascript:alert(1)' }).success).toBe(false);
    expect(campaignSaveSchema.safeParse({ ...base, link: 'http://exemple.cm' }).success).toBe(false);
    expect(campaignSaveSchema.parse({ ...base, link: '' }).link).toBeNull();
  });
});

describe('campagnes — règles', () => {
  const now = new Date('2027-01-14T10:00:00Z');
  const c = (startsAt: string, endsAt: string, enabled = true) => ({ enabled, startsAt: new Date(startsAt), endsAt: new Date(endsAt) });

  it('calcule le statut (US-140, US-241 CA3)', () => {
    expect(campaignStatus(c('2027-01-01', '2027-01-31'), now)).toBe('ACTIVE');
    expect(campaignStatus(c('2027-02-01', '2027-02-28'), now)).toBe('SCHEDULED');
    expect(campaignStatus(c('2026-11-27', '2026-11-30'), now)).toBe('ENDED');
    expect(campaignStatus(c('2027-01-01', '2027-01-31', false), now)).toBe('DRAFT');
    expect(campaignStatus(c('2027-01-01', '2027-01-14T10:00:00Z'), now)).toBe('ENDED');
  });

  it('compte les onglets et filtre (US-140 CA1)', () => {
    const statuses = ['ACTIVE', 'SCHEDULED', 'SCHEDULED', 'ENDED', 'DRAFT'] as const;
    expect(tabCounts([...statuses])).toEqual({ toutes: 5, actives: 1, programmees: 2, terminees: 1 });
    expect(matchesTab('DRAFT', 'toutes')).toBe(true);
    expect(matchesTab('DRAFT', 'programmees')).toBe(false);
  });

  it('signale une période incohérente (US-140 CA3)', () => {
    expect(isIncoherentPeriod(c('2027-03-15', '2027-03-01'))).toBe(true);
    expect(isIncoherentPeriod(c('2027-03-01', '2027-03-15'))).toBe(false);
  });

  it('refuse un accent de site sous le contraste AA (US-146 CA3)', () => {
    expect(accentContrast(defaultTheme, 'accent').ok).toBe(true);
    expect(accentContrast(defaultTheme, 'background').ok).toBe(false);
  });

  it('résume le contenu associé et construit les liens', () => {
    expect(campaignSummary({ text: null, badges: [{ productName: 'Afrinex Stock' }] })).toBe('Badge sur Afrinex Stock');
    expect(campaignSummary({ text: 'Promo', badges: [] })).toBe('Promo');
    expect(campaignHref('actives', 'abc')).toBe('/cms/promotions?onglet=actives&campagne=abc');
    expect(campaignHref('toutes')).toBe('/cms/promotions');
  });
});
