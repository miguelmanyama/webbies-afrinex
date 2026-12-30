import { z } from 'zod';
import { isIconValue } from '@/features/site/icons';

/** Argument « Pourquoi Afrinex » (US-104 → US-107) : 3 à 6 arguments, texte de 140 caractères. */
export const REASON_LIMITS = { title: 60, text: 140, min: 3, max: 6 } as const;

export const reasonFormSchema = z.object({
  icon: z.string().refine(isIconValue, 'Choisissez une icône'),
  title: z.string().trim().min(1, 'Le titre est obligatoire').max(REASON_LIMITS.title, `${REASON_LIMITS.title} caractères maximum`),
  text: z.string().trim().min(1, 'Le texte est obligatoire').max(REASON_LIMITS.text, `${REASON_LIMITS.text} caractères maximum`),
});
export type ReasonFormInput = z.infer<typeof reasonFormSchema>;

export const reasonSaveSchema = reasonFormSchema.extend({ id: z.string().min(1).max(64).optional() });
export const reasonIdSchema = z.object({ id: z.string().min(1).max(64) });

/** US-104 CA3 : ajout refusé à partir de 6 arguments. */
export const canAddReason = (count: number) => count < REASON_LIMITS.max;
/** US-106 CA2 : suppression refusée à 3 arguments. */
export const canDeleteReason = (count: number) => count > REASON_LIMITS.min;
