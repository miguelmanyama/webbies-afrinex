import { describe, expect, it } from 'vitest';
import { blockNumber, scheduleErrors, sectionLabel, sectionStatus, statusAfterSchedule } from './rules';
import { cmsSectionSchemas, parseSectionData, scheduleSchema } from './schema';

describe('sectionStatus (US-080 CA1)', () => {
  it('Publié sans brouillon ni programmation', () => {
    expect(sectionStatus({ status: 'PUBLISHED', draftData: null, publishAt: null })).toBe('PUBLISHED');
  });
  it('Brouillon si un brouillon attend ou si jamais publiée', () => {
    expect(sectionStatus({ status: 'PUBLISHED', draftData: { title: 'x' }, publishAt: null })).toBe('DRAFT');
    expect(sectionStatus({ status: 'DRAFT', draftData: null, publishAt: null })).toBe('DRAFT');
  });
  it('Programmé dès qu’une publication est datée (US-084 CA3)', () => {
    expect(sectionStatus({ status: 'PUBLISHED', draftData: { title: 'x' }, publishAt: new Date() })).toBe('SCHEDULED');
    expect(sectionStatus({ status: 'SCHEDULED', draftData: null, publishAt: null })).toBe('SCHEDULED');
  });
});

describe('sectionLabel', () => {
  it('nomme les chapitres par leur libellé', () => {
    expect(sectionLabel('CHAPTER', { label: 'Vision', title: 'Des *outils*' })).toBe('Chapitre · Vision');
  });
  it('garde le seul type pour les sections fixes', () => {
    expect(sectionLabel('HERO', { title: 'Bienvenue' })).toBe('Hero');
    expect(sectionLabel('PRODUCTS', { title: 'Nos produits' })).toBe('Produits');
  });
  it('ajoute le titre sans marqueurs aux modèles', () => {
    expect(sectionLabel('TEXT_MEDIA', { title: 'Notre *méthode*' })).toBe('Texte et média · Notre méthode');
  });
  it('numérote sur deux chiffres', () => {
    expect(blockNumber(0)).toBe('00');
    expect(blockNumber(12)).toBe('12');
  });
});

describe('schéma d’écriture (US-081)', () => {
  it('limite le paragraphe d’un chapitre à 400 caractères (CA3)', () => {
    const base = { label: 'Vision', title: 'Titre' };
    expect(cmsSectionSchemas.CHAPTER.safeParse({ ...base, paragraph: 'a'.repeat(400) }).success).toBe(true);
    const result = cmsSectionSchemas.CHAPTER.safeParse({ ...base, paragraph: 'a'.repeat(401) });
    expect(result.success).toBe(false);
  });
  it('signale le champ fautif en français (CA4)', () => {
    try {
      parseSectionData('CHAPTER', { label: '', title: 'x'.repeat(161) });
      expect.unreachable();
    } catch (error) {
      const issues = (error as { issues: Array<{ path: PropertyKey[]; message: string }> }).issues;
      const byField = Object.fromEntries(issues.map((i) => [i.path.join('.'), i.message]));
      expect(byField.label).toBe('Ce champ est obligatoire');
      expect(byField.title).toBe('160 caractères maximum');
    }
  });
  it('borne les listes d’éléments', () => {
    try {
      parseSectionData('STATS', { items: [] });
      expect.unreachable();
    } catch (error) {
      const issues = (error as { issues: Array<{ path: PropertyKey[]; message: string }> }).issues;
      expect(issues.find((i) => i.path[0] === 'items')?.message).toBe('Au moins 1 élément');
    }
  });
  it('refuse un lien javascript:', () => {
    expect(() => parseSectionData('HERO', { title: 'x', ctaPrimary: { label: 'Go', href: 'javascript:alert(1)' } })).toThrow();
  });
});

describe('planification (US-084, R6)', () => {
  const now = new Date('2027-01-14T09:00:00Z');
  const later = (h: number) => new Date(now.getTime() + h * 3600_000);

  it('accepte une publication future', () => {
    expect(scheduleErrors({ publishAt: later(2), unpublishAt: null }, { now, published: false })).toEqual({});
  });
  it('refuse un retrait antérieur ou égal à la publication (CA2)', () => {
    expect(scheduleErrors({ publishAt: later(2), unpublishAt: later(1) }, { now, published: true }).unpublishAt).toEqual([
      'La date de retrait doit être postérieure à la date de publication',
    ]);
    expect(scheduleErrors({ publishAt: later(2), unpublishAt: later(2) }, { now, published: true }).unpublishAt).toBeDefined();
  });
  it('refuse une date passée nouvellement saisie, pas une date déjà enregistrée', () => {
    const past = new Date(now.getTime() - 60_000);
    expect(scheduleErrors({ publishAt: past, unpublishAt: null }, { now, published: false }).publishAt).toBeDefined();
    expect(scheduleErrors({ publishAt: past, unpublishAt: null }, { now, published: false, previous: { publishAt: past, unpublishAt: null } })).toEqual({});
  });
  it('refuse un retrait seul pour une section jamais publiée', () => {
    expect(scheduleErrors({ publishAt: null, unpublishAt: later(3) }, { now, published: false }).unpublishAt).toBeDefined();
    expect(scheduleErrors({ publishAt: null, unpublishAt: later(3) }, { now, published: true })).toEqual({});
  });
  it('exige au moins une date', () => {
    expect(scheduleErrors({ publishAt: null, unpublishAt: null }, { now, published: true })._form).toBeDefined();
  });
  it('statut après programmation', () => {
    expect(statusAfterSchedule('DRAFT', later(1))).toBe('SCHEDULED');
    expect(statusAfterSchedule('SCHEDULED', null)).toBe('DRAFT');
    expect(statusAfterSchedule('PUBLISHED', later(1))).toBe('PUBLISHED');
  });
  it('lit les dates ISO et null', () => {
    const parsed = scheduleSchema.parse({ id: 's1', publishAt: later(1).toISOString(), unpublishAt: null });
    expect(parsed.publishAt).toEqual(later(1));
    expect(parsed.unpublishAt).toBeNull();
    expect(() => scheduleSchema.parse({ id: 's1', publishAt: 'demain', unpublishAt: null })).toThrow();
  });
});
