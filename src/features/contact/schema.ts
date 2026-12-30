import { z } from 'zod';
import { contactCopy } from './copy';

/**
 * Formulaire de contact (US-060, US-061, R16) — schéma partagé client / serveur :
 * le navigateur affiche les erreurs, le serveur applique exactement les mêmes règles.
 */
export const CONTACT_LIMITS = { name: 100, company: 120, email: 254, phone: 25, message: 2000 } as const;
/** Indicatif prérempli (US-060 CA3). */
export const PHONE_PREFIX = '+237 ';
/** Délai minimal entre l'affichage du formulaire et l'envoi (US-064 CA2). */
export const MIN_FILL_MS = 3000;

const requiredText = (max: number) => z.string().trim().min(1, contactCopy.required).max(max, contactCopy.tooLong(max));

/** Un champ téléphone resté à l'indicatif seul (« +237 ») compte comme vide. */
export const isBlankPhone = (v: string): boolean => /^\s*(\+237)?\s*$/.test(v);
const PHONE_RE = /^\+?[\d\s().-]{6,20}$/;

/** Normalise un numéro saisi : espaces simples ; `null` si vide. */
export function normalizePhone(v: string | undefined): string | null {
  if (!v || isBlankPhone(v)) return null;
  return v.trim().replace(/\s+/g, ' ');
}

export const contactSchema = z.object({
  name: requiredText(CONTACT_LIMITS.name),
  company: requiredText(CONTACT_LIMITS.company),
  email: z.string().trim().min(1, contactCopy.required).max(CONTACT_LIMITS.email).pipe(z.email(contactCopy.invalidEmail)),
  phone: z
    .string()
    .max(CONTACT_LIMITS.phone, contactCopy.invalidPhone)
    .refine((v) => isBlankPhone(v) || PHONE_RE.test(v.trim()), contactCopy.invalidPhone),
  message: z.string().trim().min(1, contactCopy.required).max(CONTACT_LIMITS.message, contactCopy.messageTooLong),
});
export type ContactInput = z.infer<typeof contactSchema>;

/** Envoi complet : champs visibles + champ piège (honeypot) + horodatage d'affichage. */
export const contactSubmissionSchema = contactSchema.extend({ website: z.string().max(200).default(''), startedAt: z.number().int().nonnegative() });
export type ContactSubmission = z.input<typeof contactSubmissionSchema>;

/** US-064 CA2 : envoi automatisé probable (champ piège rempli ou formulaire rempli en moins de 3 s). */
export function looksAutomated(input: { website?: string; startedAt: number }, now: number): boolean {
  return Boolean(input.website?.trim()) || now - input.startedAt < MIN_FILL_MS;
}

/** « Grâce Ndongo » → « Grâce » (confirmation « Merci, [prénom]. » — US-062 CA3). */
export const firstNameOf = (name: string): string => name.trim().split(/\s+/)[0] ?? '';
