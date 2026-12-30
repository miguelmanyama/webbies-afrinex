import type { FontId } from './font-catalog';

/**
 * Thème Afrinex initial (seed). Couleurs de marque reprises du logo (triangles bleu / gris)
 * — architecture §5.1. Le thème publié en base surcharge ces valeurs (variables CSS injectées dans <html>).
 */
export type PaletteKey = 'background' | 'foreground' | 'muted' | 'primary' | 'secondary' | 'accent';

export type ThemeTokens = {
  /** 6 couleurs maximum, hexadécimales uniquement (aucun dégradé exprimable). */
  palette: Partial<Record<PaletteKey, string>> & Pick<Record<PaletteKey, string>, 'background' | 'foreground' | 'primary'>;
  fonts: { display: FontId; text: FontId };
  typeScale: { base: number; ratio: number };
  logo: { onDark: string; onLight: string; markOnDark: string; markOnLight: string; favicon?: string; animated?: string };
  /** Médias de la médiathèque choisis pour les logos (usages bloquant la suppression, US-193). */
  logoMediaIds?: Partial<Record<LogoSlot, string>>;
  iconSet: 'lucide';
  /** Icônes SVG importées par le designer (US-194), en plus du jeu Lucide. */
  icons?: Array<{ mediaId: string; name: string }>;
};

/** Emplacements de logo (US-193 CA1) ; les marques (mark*) suivent le logo correspondant. */
export const logoSlots = ['onDark', 'onLight', 'favicon', 'animated'] as const;
export type LogoSlot = (typeof logoSlots)[number];
export const logoSlotLabels: Record<LogoSlot, string> = {
  onDark: 'Logo sur fond sombre',
  onLight: 'Logo sur fond clair',
  favicon: 'Favicon',
  animated: 'Logo animé (facultatif)',
};

export const paletteLabels: Record<PaletteKey, string> = {
  background: 'Fond',
  foreground: 'Texte principal',
  muted: 'Texte secondaire',
  primary: 'Primaire',
  secondary: 'Secondaire',
  accent: 'Accent',
};

/** Couples texte/fond contrôlés au contraste AA (R7). */
export const contrastPairs: Array<{ fg: PaletteKey; bg: PaletteKey }> = [
  { fg: 'foreground', bg: 'background' },
  { fg: 'muted', bg: 'background' },
  { fg: 'secondary', bg: 'background' },
  { fg: 'accent', bg: 'background' },
];

export const defaultTheme: ThemeTokens = {
  palette: {
    background: '#07111F',
    foreground: '#E6EEF9',
    muted: '#8FA3BC',
    primary: '#0A84FF',
    secondary: '#C9CED6',
    accent: '#6CB4FF',
  },
  fonts: { display: 'instrument-serif', text: 'hanken-grotesk' },
  typeScale: { base: 16, ratio: 1.333 },
  logo: {
    onDark: '/brand/afrinex-logo-on-dark.png',
    onLight: '/brand/afrinex-logo-on-light.png',
    markOnDark: '/brand/afrinex-mark-on-dark.png',
    markOnLight: '/brand/afrinex-mark-on-light.png',
  },
  iconSet: 'lucide',
};

/** Correspondance palette du thème → variables CSS de `globals.css`. */
export const paletteCssVar: Record<PaletteKey, string> = {
  background: '--background',
  foreground: '--foreground',
  muted: '--muted-foreground',
  primary: '--primary',
  secondary: '--steel',
  accent: '--accent-text',
};
