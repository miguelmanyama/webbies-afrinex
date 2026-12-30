import { z } from 'zod';
import { roles } from '@/config/permissions';
import { resetSchema } from '@/features/auth/schema';
import { usersCopy } from './copy';

/** Schémas de la gestion des comptes, partagés client / serveur (US-021 → US-024). */
export const INVITATION_TTL_MS = 72 * 60 * 60 * 1000; // US-021 CA2

const role = z.enum(roles);
const id = z.string().min(1).max(64);

export const inviteSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, usersCopy.required)
    .pipe(z.email(usersCopy.invalidEmail))
    .transform((v) => v.toLowerCase()),
  role,
});
export type InviteInput = z.input<typeof inviteSchema>;

/** Jeton : 32 octets en base64url → 43 caractères. */
export const invitationTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

export const acceptSchema = z.intersection(
  z.object({ token: invitationTokenSchema, name: z.string().trim().min(1, usersCopy.required).max(80, usersCopy.nameTooLong) }),
  resetSchema,
);
export type AcceptInput = z.input<typeof acceptSchema>;

export const changeRoleSchema = z.object({ userId: id, role });
export const userIdSchema = z.object({ userId: id });
export const invitationIdSchema = z.object({ invitationId: id });
