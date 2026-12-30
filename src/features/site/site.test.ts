import { describe, expect, it } from 'vitest';
import { defaultTheme } from '@/config/theme/default-theme';
import type { SectionKind } from '@/generated/prisma/enums';
import { anchorFor, buildNav, CHAPTERS_ANCHOR } from './anchors';
import { buildBlocks } from './section-blocks';
import { displayHost, distanceToRect, lerp, touchPool } from './sections/project-pool';
import { normalizeTokens, readableOn, themeCssVars } from './theme-style';

const s = (id: string, kind: SectionKind) => ({ id, kind });

describe('anchors (US-031)', () => {
  it('ancres lisibles pour les sections fixes, numérotées pour les chapitres', () => {
    expect(anchorFor(s('x', 'PRODUCTS'))).toBe('produits');
    expect(anchorFor(s('x', 'CONTACT'))).toBe('contact');
    expect(anchorFor(s('x', 'CHAPTER'), 3)).toBe('chapitre-3');
  });

  it('ancre dérivée de l’identifiant pour une section créée depuis un modèle', () => {
    expect(anchorFor(s('clx0000000000ABCDEFGH', 'TEXT_MEDIA' as SectionKind))).toBe('section-abcdefgh');
  });

  it('menu : une entrée par type, dans l’ordre des sections, sans Hero ni Contact', () => {
    const nav = buildNav([s('h', 'HERO'), s('c1', 'CHAPTER'), s('c2', 'CHAPTER'), s('p', 'PROJECTS'), s('pr', 'PRODUCTS'), s('ct', 'CONTACT')]);
    expect(nav.map((e) => e.label)).toEqual(['Vision', 'Projets', 'Produits']);
    expect(nav[0].href).toBe(`#${CHAPTERS_ANCHOR}`);
  });
});

describe('buildBlocks', () => {
  it('regroupe les chapitres consécutifs et numérote les blocs', () => {
    const blocks = buildBlocks([s('h', 'HERO'), s('c1', 'CHAPTER'), s('c2', 'CHAPTER'), s('p', 'PRODUCTS')]);
    expect(blocks.map((b) => [b.type, b.number, b.anchor])).toEqual([
      ['section', 1, 'accueil'],
      ['chapters', 2, CHAPTERS_ANCHOR],
      ['section', 3, 'produits'],
    ]);
    const chapters = blocks[1];
    expect(chapters.type === 'chapters' && chapters.chapters.map((c) => c.anchor)).toEqual(['chapitre-1', 'chapitre-2']);
  });

  it('continue la numérotation des chapitres d’un groupe à l’autre', () => {
    const blocks = buildBlocks([s('c1', 'CHAPTER'), s('p', 'PRODUCTS'), s('c2', 'CHAPTER')]);
    const last = blocks[2];
    expect(last.type === 'chapters' && last.chapters[0].anchor).toBe('chapitre-2');
  });
});

describe('theme-style (US-036)', () => {
  it('rejette les couleurs invalides et garde les valeurs par défaut', () => {
    const t = normalizeTokens({ palette: { primary: 'red', accent: '#123456', evil: '#000000' } });
    expect(t.palette.primary).toBe(defaultTheme.palette.primary);
    expect(t.palette.accent).toBe('#123456');
    expect(t.palette).not.toHaveProperty('evil');
  });

  it('tolère une valeur absente ou corrompue', () => {
    expect(normalizeTokens(null).palette).toEqual(defaultTheme.palette);
  });

  it('pose les variables CSS et l’accent de campagne', () => {
    const vars = themeCssVars(defaultTheme, 'secondary');
    expect(Object.values(vars)).toContain(defaultTheme.palette.primary);
    expect(vars['--accent-text']).toBe(defaultTheme.palette.secondary);
  });

  it('choisit un texte lisible sur un fond clair', () => {
    expect(readableOn(defaultTheme, 'secondary')).toBe('background');
    expect(readableOn(defaultTheme, 'background')).toBe('foreground');
  });
});

describe('project-pool (US-053)', () => {
  it('distance au rectangle, nulle à l’intérieur', () => {
    const r = { left: 0, top: 0, right: 100, bottom: 50 };
    expect(distanceToRect(50, 25, r)).toBe(0);
    expect(distanceToRect(100, 170, r)).toBe(120);
    expect(distanceToRect(103, 54, r)).toBe(5);
  });

  it('au plus 2 aperçus vivants, du plus ancien au plus récent', () => {
    let pool: string[] = [];
    pool = touchPool(pool, ['a'], 2);
    pool = touchPool(pool, ['b'], 2);
    pool = touchPool(pool, ['c'], 2);
    expect(pool).toEqual(['b', 'c']);
    expect(touchPool(pool, ['b'], 2)).toEqual(['c', 'b']);
  });

  it('renvoie la même référence si rien ne change', () => {
    const pool = ['a', 'b'];
    expect(touchPool(pool, ['b'], 2)).toBe(pool);
    expect(touchPool(pool, [], 2)).toBe(pool);
  });

  it('lerp et domaine affiché', () => {
    expect(lerp(0, 100, 0.12)).toBeCloseTo(12);
    expect(displayHost('https://www.mboamarket.cm/boutique')).toBe('mboamarket.cm');
    expect(displayHost('pas une url')).toBe('pas une url');
  });
});
