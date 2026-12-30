import 'server-only';
import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '@/core/env';

export type MailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
};

export type MailResult = { ok: true; messageId: string } | { ok: false; error: string };

const g = globalThis as unknown as { mailer?: Transporter };

function transporter(): Transporter {
  g.mailer ??= nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD ?? '' } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  return g.mailer;
}

/**
 * Envoie un email. Ne lève jamais : un échec SMTP est journalisé et renvoyé,
 * pour que l'appelant décide (ex. une demande de contact reste enregistrée — US-165 CA4).
 */
export async function sendMail(message: MailMessage): Promise<MailResult> {
  try {
    const info = await transporter().sendMail({ from: env.MAIL_FROM, ...message });
    return { ok: true, messageId: info.messageId };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.error(`[mail] échec d'envoi « ${message.subject} » : ${reason}`);
    return { ok: false, error: reason };
  }
}
