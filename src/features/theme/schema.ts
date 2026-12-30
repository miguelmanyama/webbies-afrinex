import { z } from 'zod';
import { logoSlots, paletteCssVar, type PaletteKey } from '@/config/theme/default-theme';
import { fontsForRole, typeScaleBounds } from '@/config/theme/font-catalog';
import { themeCopy } from './copy';

/**
 * Brouillon de thème (US-190 → US-194). Les URL des logos ne viennent jamais du navigateur :
 * le client envoie les identifiants de médias, le serveur résout les URL du CDN.
 */
const hex = z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, themeCopy.invalidHex).transform((v) => v.toUpperCase());
const paletteKeys = Object.keys(paletteCssVar) as [PaletteKey, ...PaletteKey[]];
const mediaId = z.string().regex(/^[A-Za-z0-9_-]{8,64}$/);

export const paletteSchema = z
  .partialRecord(z.enum(paletteKeys), hex)
  .refine((p) => Object.keys(p).length <= 6, 'Six couleurs au maximum')
  .refine((p) => Boolean(p.background && p.foreground && p.primary), 'Fond, texte principal et primaire sont obligatoires');

const displayFonts = fontsForRole('display') as [string, ...string[]];
const textFonts = fontsForRole('text') as [string, ...string[]];

export const themeDraftSchema = z.object({
  palette: paletteSchema,
  fonts: z.object({ display: z.enum(displayFonts), text: z.enum(textFonts) }),
  typeScale: z.object({
    base: z.number().int().min(typeScaleBounds.base.min).max(typeScaleBounds.base.max),
    ratio: z.number().min(typeScaleBounds.ratio.min).max(typeScaleBounds.ratio.max),
  }),
  /** Médias choisis pour les logos ; `null` = logo Afrinex par défaut. */
  logoMediaIds: z.partialRecord(z.enum(logoSlots), mediaId.nullable()),
  icons: z.array(z.object({ mediaId, name: z.string().trim().min(1).max(40) })).max(60),
});
export type ThemeDraftInput = z.infer<typeof themeDraftSchema>;

export const themeIdSchema = z.object({ id: z.string().min(1).max(64) });
export const iconRefSchema = z.object({ mediaId });
