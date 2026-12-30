import { contrastRatio, WCAG_AA } from '@/core/utils/contrast';
import { defaultTheme, logoSlots, paletteCssVar, type PaletteKey, type ThemeTokens } from '@/config/theme/default-theme';
import { fontVariable, isFontId, typeScaleBounds } from '@/config/theme/font-catalog';

/**
 * Thème publié → variables CSS posées sur <html> (US-036 CA1). Module pur, testé.
 * Seules les couleurs hexadécimales valides de la palette sont injectées : une valeur
 * corrompue retombe sur le token par défaut de globals.css, jamais sur une chaîne arbitraire.
 */
const HEX = /^#[0-9a-f]{6}$/i;

export function normalizeTokens(raw: unknown): ThemeTokens {
  const t = (raw && typeof raw === 'object' ? raw : {}) as Partial<ThemeTokens>;
  const palette: ThemeTokens['palette'] = { ...defaultTheme.palette };
  for (const [key, value] of Object.entries(t.palette ?? {})) {
    if (key in paletteCssVar && typeof value === 'string' && HEX.test(value)) palette[key as PaletteKey] = value;
  }
  const fonts = (t.fonts ?? {}) as Partial<ThemeTokens['fonts']>;
  const scale = (t.typeScale ?? {}) as Partial<ThemeTokens['typeScale']>;
  const clamp = (v: unknown, b: { min: number; max: number }, d: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(b.max, Math.max(b.min, v)) : d;
  const logo: ThemeTokens['logo'] = { ...defaultTheme.logo };
  for (const [k, v] of Object.entries(t.logo ?? {})) if (typeof v === 'string' && SAFE_URL.test(v)) (logo as Record<string, string>)[k] = v;
  const logoMediaIds: NonNullable<ThemeTokens['logoMediaIds']> = {};
  for (const slot of logoSlots) {
    const id = t.logoMediaIds?.[slot];
    if (typeof id === 'string' && id) logoMediaIds[slot] = id;
  }
  const icons = Array.isArray(t.icons)
    ? t.icons.filter((i): i is { mediaId: string; name: string } => Boolean(i) && typeof i.mediaId === 'string' && typeof i.name === 'string').slice(0, 60)
    : [];
  return {
    palette,
    fonts: {
      display: isFontId(fonts.display) ? fonts.display : defaultTheme.fonts.display,
      text: isFontId(fonts.text) ? fonts.text : defaultTheme.fonts.text,
    },
    typeScale: {
      base: clamp(scale.base, typeScaleBounds.base, defaultTheme.typeScale.base),
      ratio: clamp(scale.ratio, typeScaleBounds.ratio, defaultTheme.typeScale.ratio),
    },
    logo,
    logoMediaIds,
    iconSet: 'lucide',
    icons,
  };
}

/** Logos : chemins du site (`/brand/…`) ou URLs https du CDN uniquement. */
const SAFE_URL = /^(\/(?!\/)[\w./-]+|https:\/\/[^\s"'()]+)$/;

/** Tailles display de référence (rem) et rang de chaque taille dans l'échelle. */
const displaySteps = { xxl: [7, 6], xl: [5, 5], lg: [3.5, 4], md: [2.5, 3], sm: [1.75, 2] } as const;

/**
 * Échelle typographique (US-192 CA2) : les tailles display de référence sont ajustées à la base
 * et au ratio choisis ; le thème par défaut (16 px, 1,333) reproduit exactement les tailles d'origine.
 */
export function typeScaleSizes(scale: ThemeTokens['typeScale']): Record<keyof typeof displaySteps, number> & { base: number } {
  const f = scale.base / defaultTheme.typeScale.base;
  const r = scale.ratio / defaultTheme.typeScale.ratio;
  const out = { base: scale.base } as Record<keyof typeof displaySteps, number> & { base: number };
  for (const [k, [rem, step]] of Object.entries(displaySteps)) {
    out[k as keyof typeof displaySteps] = Math.round(rem * 16 * f * Math.pow(r, step) * 10) / 10;
  }
  return out;
}

/** Variables CSS du thème ; `accent` = token de palette choisi par une campagne (US-146). */
export function themeCssVars(tokens: ThemeTokens, campaignAccent?: PaletteKey | null): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [key, value] of Object.entries(tokens.palette)) {
    if (value && HEX.test(value)) vars[paletteCssVar[key as PaletteKey]] = value;
  }
  const accent = campaignAccent ? tokens.palette[campaignAccent] : undefined;
  if (accent && HEX.test(accent)) vars['--accent-text'] = accent;
  // US-192 : polices validées (variables des loaders next/font) et échelle typographique.
  if (isFontId(tokens.fonts.display)) vars['--theme-font-display'] = `var(${fontVariable(tokens.fonts.display)})`;
  if (isFontId(tokens.fonts.text)) vars['--theme-font-text'] = `var(${fontVariable(tokens.fonts.text)})`;
  const sizes = typeScaleSizes(tokens.typeScale);
  vars['--theme-text-base'] = `${sizes.base}px`;
  for (const k of Object.keys(displaySteps) as Array<keyof typeof displaySteps>) vars[`--theme-display-${k}`] = `${sizes[k]}px`;
  return vars;
}

export const isPaletteKey = (v: unknown): v is PaletteKey => typeof v === 'string' && v in paletteCssVar;

/** Couleur de texte lisible (AA) sur un fond de la palette : texte principal ou couleur de fond inversée. */
export function readableOn(tokens: ThemeTokens, bg: PaletteKey): 'foreground' | 'background' {
  const bgHex = tokens.palette[bg];
  if (!bgHex) return 'foreground';
  const fg = contrastRatio(tokens.palette.foreground, bgHex);
  const inv = contrastRatio(tokens.palette.background, bgHex);
  if (fg >= WCAG_AA) return 'foreground';
  return inv > fg ? 'background' : 'foreground';
}
