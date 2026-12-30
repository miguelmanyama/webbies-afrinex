'use server';
import { headers } from 'next/headers';
import { after } from 'next/server';
import { cmsRoutes } from '@/config/routes';
import { fail, ok, type ActionResult } from '@/core/action-result';
import { env } from '@/core/env';
import { RateLimited } from '@/core/errors';
import { db } from '@/server/db';
import { sendMail } from '@/server/mail/mailer';
import { newContactRequestEmail } from '@/server/mail/templates';
import { clientIp, hashIp, hitRateLimit, prismaRateLimitStore } from '@/server/rate-limit';
import { contactCopy } from './copy';
import { contactSubmissionSchema, firstNameOf, looksAutomated, normalizePhone } from './schema';

/** US-064 CA3 : 5 envois par heure et par IP (empreinte salée). */
const RATE = { limit: 5, windowMs: 60 * 60 * 1000 } as const;

/**
 * Action publique du formulaire de contact (US-060 → US-065, US-165, R16).
 * 1. Validation zod (mêmes règles que le navigateur) : une demande invalide n'est jamais enregistrée.
 * 2. Anti-spam sans captcha : champ piège ou envoi en moins de 3 s → ignoré silencieusement
 *    (réponse identique à un succès, rien n'est enregistré) ; au-delà de 5 envois / h / IP → refus.
 * 3. Enregistrement (statut « Nouveau », IP hachée uniquement), puis email à l'adresse Afrinex
 *    après la réponse (`after`) : un échec SMTP est journalisé et n'annule jamais la demande.
 */
export async function submitContact(raw: unknown): Promise<ActionResult<{ firstName: string }>> {
  try {
    const input = contactSubmissionSchema.parse(raw);
    const firstName = firstNameOf(input.name);
    if (looksAutomated(input, Date.now())) return ok({ firstName });

    const ipHash = hashIp(clientIp(await headers()));
    const decision = await hitRateLimit(await prismaRateLimitStore(), { key: `contact:${ipHash}`, ...RATE });
    if (!decision.allowed) throw new RateLimited(contactCopy.rateLimited, { retryAfterMs: decision.retryAfterMs });

    const request = await db.contactRequest.create({
      data: { name: input.name, company: input.company, email: input.email, phone: normalizePhone(input.phone), message: input.message, ipHash },
    });

    after(async () => {
      const settings = await db.siteSettings.findUnique({ where: { id: 1 }, select: { notifyEmail: true } });
      if (!settings?.notifyEmail) {
        console.error(`[contact] demande ${request.id} enregistrée, aucune adresse de notification configurée`);
        return;
      }
      const mail = newContactRequestEmail({
        name: request.name,
        company: request.company,
        email: request.email,
        phone: request.phone,
        message: request.message,
        createdAt: request.createdAt,
        cmsUrl: `${env.BETTER_AUTH_URL.replace(/\/+$/, '')}${cmsRoutes.request(request.id)}`,
      });
      // US-165 : réponse directe au prospect depuis la boîte mail.
      const result = await sendMail({ to: settings.notifyEmail, replyTo: request.email, ...mail });
      if (!result.ok) console.error(`[contact] notification de la demande ${request.id} non envoyée : ${result.error}`);
    });

    return ok({ firstName });
  } catch (error) {
    if (!(error instanceof RateLimited) && (error as { name?: string })?.name !== 'ZodError') {
      console.error('[contact] échec de l’enregistrement', error);
    }
    return fail(error);
  }
}
