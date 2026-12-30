import { z } from 'zod';
import type { PaletteKey } from '@/config/theme/default-theme';
import type { BadgeKind, CampaignFormat } from '@/generated/prisma/enums';

/** Campagne (US-140 → US-146), schéma partagé client / serveur. */
export const CAMPAIGN_LIMITS = { name: 80, text: 140, link: 300, badges: 20 } as const;

export const campaignFormats = ['BANNER', 'FLOATING', 'NONE'] as const satisfies readonly CampaignFormat[];
export const badgeKinds = ['PROMO', 'NEW'] as const satisfies readonly BadgeKind[];
/** US-142 : seuls les noms de tokens de la palette sont acceptés, jamais un code couleur. */
export const accentTokens = ['background', 'foreground', 'muted', 'primary', 'secondary', 'accent'] as const satisfies readonly PaletteKey[];

/** Message imposé par US-144 CA2 (R6). */
export const END_BEFORE_START = 'La date de fin doit être postérieure à la date de début';

const id = z.string().min(1).max(64);

/** Lien de la bannière : ancre du site (#contact) ou adresse https://. */
const linkSchema = z
  .string()
  .trim()
  .max(CAMPAIGN_LIMITS.link)
  .default('')
  .refine((v) => v === '' || /^#[\w-]+$/.test(v) || /^https:\/\/[^\s]+$/.test(v), 'Lien invalide : ancre (#contact) ou adresse https://')
  .transform((v) => (v === '' ? null : v));

export const badgeSchema = z.object({ productId: id, kind: z.enum(badgeKinds) });

export const campaignSaveSchema = z
  .object({
    id: id.optional(),
    name: z.string().trim().min(1, 'Le nom est obligatoire').max(CAMPAIGN_LIMITS.name, `${CAMPAIGN_LIMITS.name} caractères maximum`),
    format: z.enum(campaignFormats),
    text: z.string().trim().max(CAMPAIGN_LIMITS.text, `${CAMPAIGN_LIMITS.text} caractères maximum`).default(''),
    link: linkSchema,
    mediaId: id.nullable().default(null),
    accentToken: z.enum(accentTokens, { message: 'Choisissez une couleur de la palette' }),
    themeAccent: z.boolean().default(false),
    startsAt: z.coerce.date({ message: 'Date de début invalide' }),
    endsAt: z.coerce.date({ message: 'Date de fin invalide' }),
    /** Brouillon (`false`) ou programmée (`true`) — US-141 CA3. */
    enabled: z.boolean().default(false),
    badges: z.array(badgeSchema).max(CAMPAIGN_LIMITS.badges).default([]),
  })
  .superRefine((v, ctx) => {
    if (v.endsAt.getTime() <= v.startsAt.getTime()) ctx.addIssue({ code: 'custom', path: ['endsAt'], message: END_BEFORE_START });
    // US-141 CA2 : champs demandés selon le format.
    if (v.format === 'BANNER' && !v.text) ctx.addIssue({ code: 'custom', path: ['text'], message: 'Le texte du bandeau est obligatoire' });
    if (v.format === 'FLOATING' && !v.mediaId) ctx.addIssue({ code: 'custom', path: ['mediaId'], message: 'Le visuel est obligatoire pour un encart' });
    // US-143 CA2 : un badge par produit et par campagne.
    const seen = new Set<string>();
    v.badges.forEach((b, i) => {
      if (seen.has(b.productId)) ctx.addIssue({ code: 'custom', path: ['badges', i], message: 'Un produit ne peut avoir qu’un badge par campagne' });
      seen.add(b.productId);
    });
  });
export type CampaignSaveInput = z.input<typeof campaignSaveSchema>;
export type CampaignSave = z.output<typeof campaignSaveSchema>;

export const campaignIdSchema = z.object({ id });
export const toggleSchema = z.object({ id, enabled: z.boolean() });

/** Onglets de la liste (US-140 CA1), lus dans l'URL. */
export const campaignTabs = ['toutes', 'actives', 'programmees', 'terminees'] as const;
export type CampaignTab = (typeof campaignTabs)[number];
export const campaignTabSchema = z.enum(campaignTabs).catch('toutes');
