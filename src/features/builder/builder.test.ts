import { describe, expect, it } from 'vitest';
import { sectionSchemas } from '@/features/site/schema';
import { canDuplicate, copyData, insertIndex, orderError, templateKinds, type OrderItem } from './rules';
import { templateData } from './templates';

const page: OrderItem[] = [
  { id: 'h', kind: 'HERO' },
  { id: 'c1', kind: 'CHAPTER' },
  { id: 'p', kind: 'PRODUCTS' },
  { id: 'k', kind: 'CONTACT' },
];

describe('ordre (US-220)', () => {
  it('Hero premier et Contact dernier (CA2)', () => {
    expect(orderError(page)).toBeNull();
    expect(orderError([page[1]!, page[0]!, page[2]!, page[3]!])).not.toBeNull();
    expect(orderError([page[0]!, page[3]!, page[1]!, page[2]!])).not.toBeNull();
    expect(orderError([{ id: 'x', kind: 'QUOTE' }])).toBeNull();
  });
});

describe('ajout (US-222)', () => {
  it('insère sous la sélection, jamais avant le Hero ni après le Contact (CA3)', () => {
    expect(insertIndex(page, 'c1')).toBe(2);
    expect(insertIndex(page, 'k')).toBe(3);
    expect(insertIndex(page, null)).toBe(3);
    expect(insertIndex(page, 'inconnu')).toBe(3);
    expect(insertIndex([{ id: 'h', kind: 'HERO' }], null)).toBe(1);
  });

  it('chaque modèle a un contenu d’exemple valide (CA3)', () => {
    for (const k of templateKinds) {
      const r = sectionSchemas[k].safeParse(templateData(k, ['img1']));
      expect(r.success, k).toBe(true);
    }
  });

  it('la galerie est fermée : aucune section fixe ni de collection (CA2, R20)', () => {
    expect(templateKinds).not.toContain('HERO');
    expect(templateKinds).not.toContain('CONTACT');
    expect(templateKinds).not.toContain('PRODUCTS');
  });
});

describe('duplication (US-223)', () => {
  it('intitule la copie « [Nom] (copie) » sur le champ du nom', () => {
    expect(copyData('CHAPTER', { label: 'Vision', title: 'T' })).toMatchObject({ label: 'Vision (copie)', title: 'T' });
    expect(copyData('QUOTE', { quote: 'Q', author: 'Awa' })).toMatchObject({ author: 'Awa (copie)' });
    expect(copyData('TEXT_MEDIA', { title: 'Méthode' })).toMatchObject({ title: 'Méthode (copie)' });
  });

  it('reste dans la longueur permise', () => {
    const r = copyData('CHAPTER', { label: 'x'.repeat(40), title: 'T' });
    expect((r.label as string).length).toBeLessThanOrEqual(40);
    expect(sectionSchemas.CHAPTER.safeParse(r).success).toBe(true);
  });

  it('les sections uniques ne se dupliquent pas', () => {
    expect(canDuplicate('HERO')).toBe(false);
    expect(canDuplicate('PRODUCTS')).toBe(false);
    expect(canDuplicate('GALLERY')).toBe(true);
  });
});
