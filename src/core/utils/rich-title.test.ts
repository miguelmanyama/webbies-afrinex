import { describe, expect, it } from 'vitest';
import { parseRichTitle, plainRichTitle } from './rich-title';

describe('parseRichTitle', () => {
  it('texte sans emphase', () => {
    expect(parseRichTitle('Afrinex')).toEqual([{ text: 'Afrinex', em: false }]);
    expect(parseRichTitle('')).toEqual([]);
  });

  it('emphase au milieu et en fin', () => {
    expect(parseRichTitle('Le Cameroun écrit *son futur numérique.*')).toEqual([
      { text: 'Le Cameroun écrit ', em: false },
      { text: 'son futur numérique.', em: true },
    ]);
    expect(parseRichTitle('a *b* c *d*')).toEqual([
      { text: 'a ', em: false },
      { text: 'b', em: true },
      { text: ' c ', em: false },
      { text: 'd', em: true },
    ]);
  });

  it('astérisque orphelin ou emphase vide → texte littéral', () => {
    expect(parseRichTitle('5 * 3')).toEqual([{ text: '5 * 3', em: false }]);
    expect(parseRichTitle('a ** b')).toEqual([{ text: 'a ** b', em: false }]);
    expect(parseRichTitle('*x* et *y')).toEqual([
      { text: 'x', em: true },
      { text: ' et *y', em: false },
    ]);
  });

  it('ne produit jamais de HTML', () => {
    const segs = parseRichTitle('<script>*alert(1)*</script>');
    expect(segs.map((s) => s.text).join('')).toBe('<script>alert(1)</script>');
  });
});

describe('plainRichTitle', () => {
  it('retire les marqueurs', () => {
    expect(plainRichTitle('Le Cameroun écrit *son futur*.')).toBe('Le Cameroun écrit son futur.');
  });
});
