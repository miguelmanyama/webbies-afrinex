import { describe, expect, it } from 'vitest';
import {
  contrastRatio,
  formatRatio,
  hexToRgb,
  isHexColor,
  normalizeHex,
  passesAA,
  relativeLuminance,
  rgbToHex,
  suggestCompliantColor,
  WCAG_AA,
} from './contrast';

describe('isHexColor / normalizeHex', () => {
  it('accepte les formats courts et longs', () => {
    expect(isHexColor('#fff')).toBe(true);
    expect(isHexColor('#0A84FF')).toBe(true);
    expect(normalizeHex('#ABC')).toBe('#aabbcc');
  });

  it('refuse les codes invalides (US-190)', () => {
    for (const bad of ['fff', '#ffff', '#12345g', 'rgb(0,0,0)', 'linear-gradient(red, blue)', '']) {
      expect(isHexColor(bad)).toBe(false);
    }
    expect(() => normalizeHex('#xyz')).toThrow(/invalide/);
  });
});

describe('conversions', () => {
  it('aller-retour hex ↔ rgb', () => {
    expect(hexToRgb('#0A84FF')).toEqual({ r: 10, g: 132, b: 255 });
    expect(rgbToHex({ r: 10, g: 132, b: 255 })).toBe('#0a84ff');
    expect(rgbToHex({ r: 300, g: -4, b: 127.6 })).toBe('#ff0080');
  });

  it('luminance relative aux extrêmes', () => {
    expect(relativeLuminance('#000000')).toBe(0);
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 5);
  });
});

describe('contrastRatio', () => {
  it('noir sur blanc = 21, identiques = 1, symétrique', () => {
    expect(contrastRatio('#000', '#fff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#0A84FF', '#0A84FF')).toBe(1);
    expect(contrastRatio('#fff', '#07111F')).toBeCloseTo(contrastRatio('#07111F', '#fff'), 10);
  });

  it('valide les couples du thème Afrinex par défaut (architecture §5.1)', () => {
    expect(contrastRatio('#E6EEF9', '#07111F')).toBeGreaterThan(16);
    expect(contrastRatio('#8FA3BC', '#07111F')).toBeGreaterThan(7);
    expect(contrastRatio('#0A84FF', '#07111F')).toBeGreaterThan(5);
    expect(passesAA('#6CB4FF', '#07111F')).toBe(true);
  });

  it('détecte un couple insuffisant (wireframe 05 : 2,9 : 1)', () => {
    expect(passesAA('#5E564B', '#0F0D0B')).toBe(false);
  });
});

describe('formatRatio', () => {
  it('format français tronqué à une décimale', () => {
    expect(formatRatio(12.47)).toBe('12,4 : 1');
    expect(formatRatio(4.4999)).toBe('4,4 : 1');
    expect(formatRatio(21)).toBe('21,0 : 1');
  });
});

describe('suggestCompliantColor (US-191)', () => {
  it('renvoie la couleur si elle passe déjà', () => {
    expect(suggestCompliantColor('#E6EEF9', '#07111F')).toBe('#e6eef9');
  });

  it('éclaircit sur fond sombre jusqu’au seuil AA', () => {
    const s = suggestCompliantColor('#5E564B', '#0F0D0B');
    expect(s).not.toBeNull();
    expect(contrastRatio(s!, '#0F0D0B')).toBeGreaterThanOrEqual(WCAG_AA);
    // Reste proche : pas un saut au blanc pur.
    expect(contrastRatio(s!, '#0F0D0B')).toBeLessThan(5.2);
  });

  it('assombrit sur fond clair', () => {
    const s = suggestCompliantColor('#9ec5ff', '#ffffff');
    expect(s).not.toBeNull();
    expect(contrastRatio(s!, '#ffffff')).toBeGreaterThanOrEqual(WCAG_AA);
    expect(relativeLuminance(s!)).toBeLessThan(relativeLuminance('#9ec5ff'));
  });

  it('renvoie null si même le blanc/noir ne suffit pas', () => {
    expect(suggestCompliantColor('#777777', '#777777', 22)).toBeNull();
  });
});
