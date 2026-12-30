import { z } from 'zod';

/** Partenaire (US-100 → US-103) : nom, lien HTTPS facultatif, logo (SVG assaini ou PNG). */
export const PARTNER_LIMITS = { name: 80 } as const;

export const partnerFormSchema = z.object({
  name: z.string().trim().min(1, 'Le nom est obligatoire').max(PARTNER_LIMITS.name, `${PARTNER_LIMITS.name} caractères maximum`),
  url: z
    .string()
    .trim()
    .max(300)
    .default('')
    .refine((v) => v === '' || z.url({ protocol: /^https$/ }).safeParse(v).success, 'Adresse HTTPS valide requise (https://…)')
    .transform((v) => (v === '' ? null : v)),
  logoId: z.string().min(1, 'Le logo est obligatoire'),
});
export type PartnerFormInput = z.input<typeof partnerFormSchema>;
export type PartnerDraft = z.output<typeof partnerFormSchema>;

export const partnerSaveSchema = partnerFormSchema.extend({ id: z.string().min(1).max(64).optional() });
export const partnerIdSchema = z.object({ id: z.string().min(1).max(64) });
