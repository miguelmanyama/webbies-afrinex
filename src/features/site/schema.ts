import { z } from 'zod';
import type { SectionKind } from '@/generated/prisma/enums';

/**
 * Schémas du contenu JSON des sections et collections (`data` / `draftData`).
 * Source unique : le site public les utilise pour lire (`parseSection`), les éditeurs du CMS
 * (étape 13) pour valider l'écriture. Les valeurs par défaut rendent la lecture tolérante
 * aux contenus créés avant l'ajout d'un champ.
 */
const text = (max: number) => z.string().trim().max(max);
const required = (max: number) => z.string().trim().min(1, 'Ce champ est obligatoire').max(max);
/** Titre riche : *emphase* entre astérisques (core/utils/rich-title). */
const richTitle = required(160);
const mediaId = z
  .string()
  .min(1)
  .nullish()
  .transform((v) => v ?? null);

/** Lien interne (#ancre, /chemin) ou externe https. Jamais `javascript:`. */
export const hrefSchema = z
  .string()
  .trim()
  .max(300)
  .refine((v) => /^(#[\w-]+|\/(?!\/)[^\s]*|https:\/\/[^\s]+|mailto:[^\s]+|tel:[+\d\s]+)$/.test(v), 'Lien invalide');

const cta = z.object({ label: required(40), href: hrefSchema });

export const heroSchema = z.object({
  eyebrow: text(80).default(''),
  title: richTitle,
  subtitle: text(300).default(''),
  ctaPrimary: cta.default({ label: 'Nous contacter', href: '#contact' }),
  ctaSecondary: cta.nullish().transform((v) => v ?? null),
  posterMediaId: mediaId,
  videoMediaId: mediaId,
  /** Libellé du lien vers le film (« Voir le film · 1 min 20 »), facultatif. */
  filmLabel: text(60).default(''),
});

export const chapterSchema = z.object({
  index: z.number().int().min(1).max(9).optional(),
  label: required(40),
  title: richTitle,
  paragraph: text(600).default(''),
  mediaId: mediaId,
});

/** En-tête commun des sections de collection (Produits, Projets, Partenaires, Pourquoi). */
export const collectionIntroSchema = z.object({ eyebrow: text(60).default(''), title: richTitle, intro: text(300).default('') });

export const contactSectionSchema = z.object({ eyebrow: text(60).default('Contact'), title: richTitle, intro: text(300).default('') });

// ── Modèles de sections (US-045, US-222, R20) ─────────────────────────

export const textMediaSchema = z.object({
  eyebrow: text(60).default(''),
  title: richTitle,
  text: text(1200).default(''),
  mediaId: mediaId,
  mediaPosition: z.enum(['left', 'right']).default('right'),
  cta: cta.nullish().transform((v) => v ?? null),
});

export const grid3Schema = z.object({
  eyebrow: text(60).default(''),
  title: richTitle,
  items: z
    .array(z.object({ title: required(80), text: text(300).default(''), mediaId: mediaId }))
    .min(1)
    .max(3),
});

export const quoteSchema = z.object({ quote: required(400), author: required(80), role: text(120).default(''), mediaId: mediaId });

export const statsSchema = z.object({
  eyebrow: text(60).default(''),
  title: z.string().trim().max(160).default(''),
  items: z
    .array(z.object({ value: required(12), label: required(60) }))
    .min(1)
    .max(4),
});

export const videoFullSchema = z.object({
  title: z.string().trim().max(160).default(''),
  caption: text(200).default(''),
  videoMediaId: mediaId,
  posterMediaId: mediaId,
});

export const gallerySchema = z.object({
  eyebrow: text(60).default(''),
  title: z.string().trim().max(160).default(''),
  mediaIds: z.array(z.string().min(1)).min(1).max(12),
});

export const sectionSchemas = {
  HERO: heroSchema,
  CHAPTER: chapterSchema,
  PRODUCTS: collectionIntroSchema,
  PROJECTS: collectionIntroSchema,
  PARTNERS: collectionIntroSchema,
  REASONS: collectionIntroSchema,
  CONTACT: contactSectionSchema,
  TEXT_MEDIA: textMediaSchema,
  GRID3: grid3Schema,
  QUOTE: quoteSchema,
  STATS: statsSchema,
  VIDEO_FULL: videoFullSchema,
  GALLERY: gallerySchema,
} as const satisfies Record<SectionKind, z.ZodType>;

export type SectionData<K extends SectionKind> = z.infer<(typeof sectionSchemas)[K]>;

// ── Collections ──────────────────────────────────────────────────────

export const productDataSchema = z.object({
  name: required(60),
  description: required(200),
  /** Nom d'icône (catalogue `features/site/icons.tsx`). */
  icon: text(40).default('package'),
  mediaId: mediaId,
});
export type ProductData = z.infer<typeof productDataSchema>;

export const projectDataSchema = z.object({
  title: required(80),
  client: text(80).default(''),
  description: text(160).default(''),
  url: z.url({ protocol: /^https$/, message: 'Adresse https:// complète requise' }),
  year: z.number().int().min(2000).max(2100),
  category: text(60).default(''),
});
export type ProjectData = z.infer<typeof projectDataSchema>;

export const seoSchema = z.object({
  title: z.string().trim().max(70).default(''),
  description: z.string().trim().max(200).default(''),
  ogImageId: mediaId,
});
