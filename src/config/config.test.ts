import { describe, expect, it } from 'vitest';
import { contrastRatio, WCAG_AA } from '@/core/utils/contrast';
import { budgets, formatBytes, uploadLimits } from './budgets';
import { clampParam, easings, isWithinBounds, motionBounds } from './motion/bounds';
import { isPresetKey, presetAllowedFor, presetKeys, presets } from './motion/presets';
import { can, domains, isRole, permissionGrid } from './permissions';
import { cmsNav, cmsRoutes, isCmsPublicPath } from './routes';
import { contrastPairs, defaultTheme } from './theme/default-theme';
import { fontCatalog, fontsForRole, isFontId } from './theme/font-catalog';

describe('permissions (R3, US-025)', () => {
  it('Éditeur : ni thème, ni animations, ni 3D, ni comptes', () => {
    for (const d of ['theme', 'animations', 'scenes', 'builder', 'users', 'history'] as const) {
      expect(can('EDITOR', d)).toBe(false);
    }
    expect(can('EDITOR', 'content')).toBe(true);
    expect(can('EDITOR', 'requests')).toBe(true);
  });

  it('Designer : pas de comptes, pas de contenus ni de demandes', () => {
    expect(can('DESIGNER', 'users')).toBe(false);
    expect(can('DESIGNER', 'content')).toBe(false);
    expect(can('DESIGNER', 'requests')).toBe(false);
    expect(can('DESIGNER', 'theme')).toBe(true);
  });

  it('Administrateur : tout', () => {
    for (const d of domains) expect(can('ADMIN', d)).toBe(true);
  });

  it('matrice affichée = matrice appliquée (US-026)', () => {
    expect(permissionGrid()).toMatchSnapshot();
  });

  it('isRole', () => {
    expect(isRole('ADMIN')).toBe(true);
    expect(isRole('admin')).toBe(false);
  });
});

describe('routes', () => {
  it('écrans publics du CMS', () => {
    expect(isCmsPublicPath('/cms/connexion')).toBe(true);
    expect(isCmsPublicPath('/cms/invitation/abc')).toBe(true);
    expect(isCmsPublicPath('/cms/connexionx')).toBe(false);
    expect(isCmsPublicPath('/cms')).toBe(false);
    expect(isCmsPublicPath('/cms/theme')).toBe(false);
  });

  it('chaque entrée de navigation pointe vers une route CMS connue', () => {
    const known = new Set<string>(Object.values(cmsRoutes).filter((v) => typeof v === 'string'));
    for (const item of cmsNav.flatMap((g) => g.items)) expect(known.has(item.href)).toBe(true);
  });
});

describe('bornes d’animation (R10, US-202)', () => {
  it('bornes de la spec', () => {
    expect(motionBounds.duration).toMatchObject({ min: 200, max: 1500 });
    expect(motionBounds.delay).toMatchObject({ min: 0, max: 600 });
    expect(motionBounds.intensity).toMatchObject({ min: 0, max: 100 });
  });

  it('ramène à la borne la plus proche', () => {
    expect(clampParam('duration', 1800)).toBe(1500);
    expect(clampParam('duration', 50)).toBe(200);
    expect(clampParam('delay', 300)).toBe(300);
    expect(clampParam('intensity', Number.NaN)).toBe(0);
  });

  it('isWithinBounds', () => {
    expect(isWithinBounds('duration', 1500)).toBe(true);
    expect(isWithinBounds('duration', 1501)).toBe(false);
    expect(isWithinBounds('delay', Number.POSITIVE_INFINITY)).toBe(false);
  });

  it('les valeurs par défaut des presets respectent les bornes', () => {
    for (const key of presetKeys) {
      const d = presets[key].defaults;
      expect(isWithinBounds('duration', d.duration)).toBe(true);
      expect(isWithinBounds('delay', d.delay)).toBe(true);
      expect(isWithinBounds('intensity', d.intensity)).toBe(true);
      expect(d.easing in easings).toBe(true);
    }
  });

  it('pin et scrub réservés aux sections (US-201)', () => {
    expect(presetAllowedFor('pin', 'element')).toBe(false);
    expect(presetAllowedFor('scrub', 'element')).toBe(false);
    expect(presetAllowedFor('scrub', 'section')).toBe(true);
    expect(presetAllowedFor('mask', 'element')).toBe(true);
    expect(isPresetKey('mask')).toBe(true);
    expect(isPresetKey('bounce')).toBe(false);
  });
});

describe('thème par défaut', () => {
  it('6 couleurs maximum, toutes hexadécimales', () => {
    const colors = Object.values(defaultTheme.palette);
    expect(colors.length).toBeLessThanOrEqual(6);
    for (const c of colors) expect(c).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('tous les couples texte/fond passent AA (R7)', () => {
    for (const { fg, bg } of contrastPairs) {
      const f = defaultTheme.palette[fg];
      const b = defaultTheme.palette[bg];
      if (f && b) expect(contrastRatio(f, b)).toBeGreaterThanOrEqual(WCAG_AA);
    }
  });

  it('polices issues de la sélection validée (R9)', () => {
    expect(isFontId(defaultTheme.fonts.display)).toBe(true);
    expect(isFontId(defaultTheme.fonts.text)).toBe(true);
    expect(fontsForRole('display')).toContain('instrument-serif');
    expect(isFontId('comic-sans')).toBe(false);
    expect(Object.keys(fontCatalog)).toHaveLength(3);
  });
});

describe('budgets', () => {
  it('limites d’upload de l’architecture §3.2', () => {
    expect(uploadLimits.VIDEO_DESKTOP.maxBytes).toBe(8 * 1024 * 1024);
    expect(uploadLimits.MODEL3D.maxBytes).toBe(5 * 1024 * 1024);
    expect(uploadLimits.ICON.maxBytes).toBe(200 * 1024);
    expect(budgets.projectPreview.maxConcurrent).toBe(2);
  });

  it('formatBytes', () => {
    expect(formatBytes(512)).toBe('512 o');
    expect(formatBytes(200 * 1024)).toBe('200 Ko');
    expect(formatBytes(8.4 * 1024 * 1024)).toBe('8,4 Mo');
  });
});
