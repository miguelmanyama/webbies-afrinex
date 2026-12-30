import { z } from 'zod';
import { chapterSchema, sectionSchemas } from '@/features/site/schema';
import type { SectionKind } from '@/generated/prisma/enums';
import { sectionsCopy } from './copy';
import { SECTION_LIMITS } from './rules';

/**
 * Écriture d'une section depuis le CMS (US-081 CA4). Mêmes schémas que la lecture publique
 * (`site/schema.ts`), sauf le paragraphe d'un chapitre limité à 400 caractères (US-081 CA3) :
 * la lecture reste tolérante aux contenus plus longs déjà en base.
 */
export const cmsSectionSchemas = {
  ...sectionSchemas,
  CHAPTER: chapterSchema.extend({
    paragraph: z.string().trim().max(SECTION_LIMITS.paragraph, sectionsCopy.tooLong(SECTION_LIMITS.paragraph)).default(''),
  }),
} as const satisfies Record<SectionKind, z.ZodType>;

/** Messages zod en français pour les règles génériques des schémas du site (longueurs, listes). */
export const sectionErrorMap: z.core.$ZodErrorMap = (issue) => {
  if (issue.code === 'too_big') {
    const max = Number(issue.maximum);
    return issue.origin === 'array' ? sectionsCopy.tooManyItems(max) : sectionsCopy.tooLong(max);
  }
  if (issue.code === 'too_small') {
    const min = Number(issue.minimum);
    return issue.origin === 'array' ? sectionsCopy.tooFewItems(min) : sectionsCopy.required;
  }
  if (issue.code === 'invalid_type' && (issue.input === undefined || issue.input === null || issue.input === '')) return sectionsCopy.required;
  return sectionsCopy.invalidValue;
};

/** Valide le contenu d'une section selon son type ; lève une `ZodError` aux messages français. */
export const parseSectionData = (kind: SectionKind, data: unknown) =>
  (cmsSectionSchemas[kind] as unknown as z.ZodType<Record<string, unknown>>).parse(data, { error: sectionErrorMap });

const id = z.string().trim().min(1).max(64);

export const sectionIdSchema = z.object({ id });
export const saveDraftSchema = z.object({ id, data: z.record(z.string(), z.unknown()) });

const optionalDate = z
  .union([z.iso.datetime({ offset: true }), z.null()])
  .transform((v) => (v ? new Date(v) : null));

export const scheduleSchema = z.object({ id, publishAt: optionalDate, unpublishAt: optionalDate });
export type ScheduleInput = z.input<typeof scheduleSchema>;
