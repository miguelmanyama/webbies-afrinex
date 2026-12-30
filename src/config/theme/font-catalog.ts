/**
 * Sélection de polices validées (R9, US-192). Catalogue pur, sans `next/font` :
 * importable par les schémas zod et l'éditeur de thème côté client.
 * Ajouter une police = ajouter ses woff2 dans `public/fonts/`, une entrée ici et un loader dans `fonts.ts`.
 */
export const fontCatalog = {
  'instrument-serif': { label: 'Instrument Serif', role: 'display', fallback: "'Times New Roman', serif" },
  'hanken-grotesk': { label: 'Hanken Grotesk', role: 'text', fallback: 'system-ui, sans-serif' },
  'jetbrains-mono': { label: 'JetBrains Mono', role: 'mono', fallback: 'ui-monospace, monospace' },
} as const;

export type FontId = keyof typeof fontCatalog;
export type FontRole = (typeof fontCatalog)[FontId]['role'];

export const fontIds = Object.keys(fontCatalog) as FontId[];

export const fontsForRole = (role: FontRole): FontId[] => fontIds.filter((id) => fontCatalog[id].role === role);

export const isFontId = (v: unknown): v is FontId => typeof v === 'string' && v in fontCatalog;

/** Variable CSS exposée par chaque loader `next/font/local`. */
export const fontVariable = (id: FontId) => `--font-${id}`;

/** Échelle typographique (US-192 CA2). */
export const typeScaleBounds = {
  base: { min: 16, max: 20 },
  ratio: { min: 1.2, max: 1.5 },
} as const;

export const typeScaleNames: Array<{ ratio: number; label: string }> = [
  { ratio: 1.2, label: 'tierce mineure' },
  { ratio: 1.25, label: 'tierce majeure' },
  { ratio: 1.333, label: 'quarte' },
  { ratio: 1.414, label: 'quarte augmentée' },
  { ratio: 1.5, label: 'quinte' },
];
