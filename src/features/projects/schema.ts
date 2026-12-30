import { z } from 'zod';

/** Formulaire projet (US-110 → US-115, R15). */
export const PROJECT_LIMITS = { title: 80, client: 80, description: 160, category: 60 } as const;
export const HTTPS_REQUIRED = 'Adresse HTTPS requise';

const optionalText = (max: number) => z.string().trim().max(max, `${max} caractères maximum`).default('');

export const projectFormSchema = z.object({
  title: z.string().trim().min(1, 'Le titre est obligatoire').max(PROJECT_LIMITS.title, `${PROJECT_LIMITS.title} caractères maximum`),
  client: optionalText(PROJECT_LIMITS.client),
  description: optionalText(PROJECT_LIMITS.description),
  // US-110 CA2 : message imposé ; zod refuse aussi les hôtes vides et les espaces.
  url: z
    .string()
    .trim()
    .min(1, HTTPS_REQUIRED)
    .refine((v) => /^https:\/\//i.test(v), HTTPS_REQUIRED)
    .pipe(z.url({ protocol: /^https$/, message: HTTPS_REQUIRED })),
  year: z.coerce.number().int('Année invalide').min(2000, 'Année invalide').max(2100, 'Année invalide'),
  category: optionalText(PROJECT_LIMITS.category),
});
export type ProjectFormInput = z.input<typeof projectFormSchema>;

/** Brouillon complet : contenu + aperçu de secours + résultat du test d'intégration (appliqués à la publication). */
export const projectDraftSchema = projectFormSchema.extend({
  fallbackMediaId: z.string().min(1).nullable().default(null),
  previewMode: z.enum(['LIVE', 'FALLBACK']).default('FALLBACK'),
});
export type ProjectDraft = z.infer<typeof projectDraftSchema>;

export const projectSaveSchema = projectFormSchema.extend({
  id: z.string().min(1).max(64).optional(),
  fallbackMediaId: z.string().min(1).nullable().default(null),
});
export const projectIdSchema = z.object({ id: z.string().min(1).max(64) });
