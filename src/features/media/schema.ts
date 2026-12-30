import { z } from 'zod';
import { uploadLimits, type UploadKind } from '@/config/budgets';
import type { MediaType } from '@/generated/prisma/enums';

/** Schémas de la médiathèque (US-120 → US-127), partagés client / serveur. */
export const mediaTypes = ['IMAGE', 'VIDEO', 'ICON', 'ANIMATION', 'MODEL3D'] as const satisfies readonly MediaType[];
export const uploadKinds = Object.keys(uploadLimits) as [UploadKind, ...UploadKind[]];

/** Identifiants générés par le serveur (hexadécimal) : jamais de chemin dans une clé S3. */
export const uploadIdSchema = z.string().regex(/^[a-f0-9]{32}$/, 'Identifiant d’envoi invalide');
export const mediaIdSchema = z.string().regex(/^[A-Za-z0-9_-]{8,64}$/, 'Identifiant de média invalide');

export const uploadRequestSchema = z.object({
  kind: z.enum(uploadKinds),
  role: z.enum(['file', 'poster', 'mobile']),
  name: z.string().trim().min(1).max(200),
  type: z.string().trim().max(100),
  size: z.number().int().positive(),
});
export type UploadRequestInput = z.infer<typeof uploadRequestSchema>;

const dimension = z.number().int().positive().max(16_384).optional();

export const finalizeSchema = z.object({
  kind: z.enum(uploadKinds),
  uploadId: uploadIdSchema,
  name: z.string().trim().min(1).max(200),
  posterUploadId: uploadIdSchema.optional(),
  mobileUploadId: uploadIdSchema.optional(),
  durationMs: z.number().int().nonnegative().max(10 * 60_000).optional(),
  width: dimension,
  height: dimension,
});
export type FinalizeMediaInput = z.infer<typeof finalizeSchema>;

export const ALT_MAX = 250;
export const altSchema = z.object({ mediaId: mediaIdSchema, alt: z.string().trim().max(ALT_MAX, `${ALT_MAX} caractères maximum`) });
export const mediaRefSchema = z.object({ mediaId: mediaIdSchema });

/** Requête du sélecteur de médias (US-127). */
export const pickerQuerySchema = z.object({
  types: z.array(z.enum(mediaTypes)).max(5).optional(),
  search: z.string().trim().max(100).optional(),
});

export const MEDIA_PAGE_SIZE = 24;
/** US-123 CA2 : la recherche s'applique dès 2 caractères. */
export const SEARCH_MIN = 2;

/** Filtres de la page, lus dans l'URL (US-123 CA3) ; toute valeur invalide retombe sur la valeur par défaut. */
export const mediaFiltersSchema = z.object({
  type: z.enum(mediaTypes).optional().catch(undefined),
  q: z
    .string()
    .trim()
    .max(100)
    .optional()
    .catch(undefined)
    .transform((v) => (v && v.length >= SEARCH_MIN ? v : undefined)),
  page: z.coerce.number().int().min(1).max(10_000).catch(1).default(1),
  media: mediaIdSchema.optional().catch(undefined),
});
export type MediaFilters = z.infer<typeof mediaFiltersSchema>;
