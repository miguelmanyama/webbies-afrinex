import { z } from 'zod';
import { isIconValue } from '@/features/site/icons';

/**
 * Formulaire produit (US-090 → US-093). Plus strict que la lecture publique (`site/schema.ts`) :
 * nom, description courte (120 caractères) et visuel obligatoires.
 */
export const PRODUCT_LIMITS = { name: 60, description: 120 } as const;

export const productFormSchema = z.object({
  name: z.string().trim().min(1, 'Le nom est obligatoire').max(PRODUCT_LIMITS.name, `${PRODUCT_LIMITS.name} caractères maximum`),
  description: z
    .string()
    .trim()
    .min(1, 'La description est obligatoire')
    .max(PRODUCT_LIMITS.description, `${PRODUCT_LIMITS.description} caractères maximum`),
  icon: z.string().refine(isIconValue, 'Choisissez une icône'),
  mediaId: z.string().min(1, 'Le visuel est obligatoire'),
});
export type ProductFormInput = z.infer<typeof productFormSchema>;

export const productIdSchema = z.object({ id: z.string().min(1).max(64) });
export const productSaveSchema = productFormSchema.extend({ id: z.string().min(1).max(64).optional() });
