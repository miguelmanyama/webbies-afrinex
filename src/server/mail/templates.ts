import 'server-only';
import { formatDateTime } from '@/core/utils/dates';

/**
 * Emails transactionnels (HTML + texte). Toute valeur dynamique est échappée.
 * Les couleurs sont en ligne : les clients mail ignorent les variables CSS.
 */
export type Email = { subject: string; html: string; text: string };

export const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const COLORS = { bg: '#07111F', surface: '#0D1A2B', text: '#E6EEF9', muted: '#8FA3BC', primary: '#0A84FF', border: '#1E3149' };

function layout(title: string, body: string): string {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;background:${COLORS.bg};font-family:Helvetica,Arial,sans-serif;color:${COLORS.text}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:${COLORS.surface};border:1px solid ${COLORS.border};border-radius:12px">
<tr><td style="padding:32px">
<p style="margin:0 0 24px;font-size:13px;letter-spacing:.2em;color:${COLORS.muted}">AFRINEX</p>
${body}
</td></tr></table>
<p style="margin:16px 0 0;font-size:12px;color:${COLORS.muted}">Message automatique — merci de ne pas y répondre.</p>
</td></tr></table></body></html>`;
}

const heading = (text: string) => `<h1 style="margin:0 0 16px;font-size:22px;font-weight:600">${escapeHtml(text)}</h1>`;
const paragraph = (html: string) => `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:${COLORS.text}">${html}</p>`;
const muted = (html: string) => `<p style="margin:16px 0 0;font-size:13px;line-height:1.5;color:${COLORS.muted}">${html}</p>`;
const button = (href: string, label: string) =>
  `<p style="margin:24px 0"><a href="${escapeHtml(href)}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:${COLORS.primary};color:#FFFFFF;text-decoration:none;font-weight:600">${escapeHtml(label)}</a></p>`;

/** US-014 : lien de réinitialisation, valable 30 min, usage unique. */
export function resetPasswordEmail(input: { name: string; url: string }): Email {
  const subject = 'Réinitialisation de votre mot de passe Afrinex';
  return {
    subject,
    html: layout(
      subject,
      heading('Réinitialiser votre mot de passe') +
        paragraph(`Bonjour ${escapeHtml(input.name)},`) +
        paragraph('Vous avez demandé à réinitialiser le mot de passe de votre compte CMS Afrinex.') +
        button(input.url, 'Choisir un nouveau mot de passe') +
        muted("Ce lien est valable 30 minutes et ne peut servir qu'une fois. Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : votre mot de passe reste inchangé."),
    ),
    text: `Bonjour ${input.name},

Vous avez demandé à réinitialiser le mot de passe de votre compte CMS Afrinex.
Choisissez un nouveau mot de passe : ${input.url}

Ce lien est valable 30 minutes et ne peut servir qu'une fois.
Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.`,
  };
}

/** US-021 : invitation, valable 72 h, rôle fixé. */
export function invitationEmail(input: { inviterName: string; roleLabel: string; url: string; expiresAt: Date }): Email {
  const subject = 'Invitation au CMS Afrinex';
  const expires = formatDateTime(input.expiresAt);
  return {
    subject,
    html: layout(
      subject,
      heading('Vous êtes invité sur le CMS Afrinex') +
        paragraph(`${escapeHtml(input.inviterName)} vous invite à rejoindre l'espace d'édition du site Afrinex avec le rôle <b>${escapeHtml(input.roleLabel)}</b>.`) +
        button(input.url, "Accepter l'invitation") +
        muted(`Cette invitation expire le ${escapeHtml(expires)} (heure de Douala).`),
    ),
    text: `${input.inviterName} vous invite à rejoindre l'espace d'édition du site Afrinex avec le rôle ${input.roleLabel}.

Accepter l'invitation : ${input.url}

Cette invitation expire le ${expires} (heure de Douala).`,
  };
}

/** US-165 : notification d'une nouvelle demande de contact. */
export function newContactRequestEmail(input: {
  name: string;
  company: string;
  email: string;
  phone?: string | null;
  message: string;
  createdAt: Date;
  cmsUrl: string;
}): Email {
  const subject = `Nouvelle demande de contact — ${input.company}`;
  const rows: Array<[string, string]> = [
    ['Nom', input.name],
    ['Entreprise', input.company],
    ['Email', input.email],
    ['Téléphone', input.phone || '—'],
    ['Reçue le', formatDateTime(input.createdAt)],
  ];
  const table = `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 16px;font-size:14px">${rows
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 12px 6px 0;color:${COLORS.muted};white-space:nowrap">${k}</td><td style="padding:6px 0">${escapeHtml(v)}</td></tr>`,
    )
    .join('')}</table>`;
  return {
    subject,
    html: layout(
      subject,
      heading('Nouvelle demande de contact') +
        table +
        `<blockquote style="margin:0 0 16px;padding:12px 16px;border-left:3px solid ${COLORS.primary};background:${COLORS.bg};white-space:pre-wrap;font-size:14px;line-height:1.6">${escapeHtml(input.message)}</blockquote>` +
        button(input.cmsUrl, 'Ouvrir dans le CMS') +
        muted('Répondez directement à cet email pour écrire au prospect.'),
    ),
    text: `Nouvelle demande de contact

${rows.map(([k, v]) => `${k} : ${v}`).join('\n')}

Message :
${input.message}

Ouvrir dans le CMS : ${input.cmsUrl}`,
  };
}
