import type { AfxStatus } from '@/components/cms/AfxStatusBadge';
import { sectionKindLabels } from '@/config/site';
import { plainRichTitle } from '@/core/utils/rich-title';
import type { SectionKind } from '@/generated/prisma/enums';
import { sectionsCopy } from './copy';

/** Règles pures de l'écran « Sections et chapitres » (testées). */

/** Limites de caractères affichées par les compteurs (US-081 CA3) ; reprennent `site/schema.ts`, paragraphe à 400 (US-081). */
export const SECTION_LIMITS = {
  heroEyebrow: 80,
  eyebrow: 60,
  title: 160,
  subtitle: 300,
  filmLabel: 60,
  ctaLabel: 40,
  ctaHref: 300,
  label: 40,
  paragraph: 400,
  intro: 300,
  text: 1200,
  quote: 400,
  author: 80,
  role: 120,
  caption: 200,
  gridTitle: 80,
  gridText: 300,
  statValue: 12,
  statLabel: 60,
} as const;

/** Bornes des listes d'éléments par type de section (schémas du site). */
export const ITEM_BOUNDS = {
  GRID3: { min: 1, max: 3 },
  STATS: { min: 1, max: 4 },
  GALLERY: { min: 1, max: 12 },
} as const;

/** Sections dont les éléments viennent d'une collection gérée sur sa propre page. */
export const collectionPageOf: Partial<Record<SectionKind, string>> = {
  PRODUCTS: 'Produits',
  PROJECTS: 'Projets',
  PARTNERS: 'Partenaires',
  REASONS: 'Pourquoi Afrinex',
};

/** Types de section sans champ média. */
export const kindsWithoutMedia: readonly SectionKind[] = ['PRODUCTS', 'PROJECTS', 'PARTNERS', 'REASONS', 'CONTACT', 'STATS'];

type StatusInput = { status: 'DRAFT' | 'PUBLISHED' | 'SCHEDULED'; draftData: unknown; publishAt: Date | string | null };

/**
 * Statut affiché (US-080 CA1) : « Programmé » si une publication est datée, « Brouillon » si un brouillon
 * attend ou si la section n'a jamais été publiée, sinon « Publié ».
 */
export function sectionStatus(row: StatusInput): Extract<AfxStatus, 'DRAFT' | 'PUBLISHED' | 'SCHEDULED'> {
  if (row.publishAt || row.status === 'SCHEDULED') return 'SCHEDULED';
  if (row.status !== 'PUBLISHED' || (row.draftData !== null && row.draftData !== undefined)) return 'DRAFT';
  return 'PUBLISHED';
}

const textOf = (data: unknown, key: string): string | null => {
  const v = data && typeof data === 'object' ? (data as Record<string, unknown>)[key] : undefined;
  return typeof v === 'string' && v.trim() ? plainRichTitle(v.trim()) : null;
};

/** Nom d'un bloc : « Chapitre · Vision », « Texte et média · Notre méthode », « Hero ». */
export function sectionLabel(kind: SectionKind, data: unknown): string {
  const kindLabel = sectionKindLabels[kind];
  if (kind === 'CHAPTER') {
    const name = textOf(data, 'label');
    return name ? `${kindLabel} · ${name}` : kindLabel;
  }
  if (kind === 'HERO' || kind in collectionPageOf || kind === 'CONTACT') return kindLabel;
  const name = textOf(data, 'title') ?? textOf(data, 'author');
  return name ? `${kindLabel} · ${name}` : kindLabel;
}

/** Numéro d'ordre affiché (« 00 », « 01 »…). */
export const blockNumber = (index: number): string => String(index).padStart(2, '0');

/** Contrôle d'une programmation (US-084 CA2, R6) ; renvoie les erreurs par champ, vide si valide. */
export function scheduleErrors(
  input: { publishAt: Date | null; unpublishAt: Date | null },
  ctx: { now: Date; published: boolean; previous?: { publishAt: Date | null; unpublishAt: Date | null } },
): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  const add = (field: string, message: string) => (errors[field] ??= []).push(message);
  const { publishAt, unpublishAt } = input;
  const unchanged = (a: Date | null, b: Date | null | undefined) => (a?.getTime() ?? null) === (b?.getTime() ?? null);

  if (!publishAt && !unpublishAt) add('_form', sectionsCopy.scheduleEmpty);
  // Une date déjà enregistrée et inchangée n'est pas re-contrôlée (le tick peut avoir quelques minutes de retard).
  if (publishAt && publishAt <= ctx.now && !unchanged(publishAt, ctx.previous?.publishAt)) add('publishAt', sectionsCopy.scheduleFuture);
  if (unpublishAt && unpublishAt <= ctx.now && !unchanged(unpublishAt, ctx.previous?.unpublishAt)) add('unpublishAt', sectionsCopy.scheduleFuture);
  if (publishAt && unpublishAt && unpublishAt <= publishAt) add('unpublishAt', sectionsCopy.unpublishAfterPublish);
  if (unpublishAt && !publishAt && !ctx.published) add('unpublishAt', sectionsCopy.unpublishNeedsPublished);
  return errors;
}

/** Statut enregistré après programmation : « Programmé » pour une section pas encore en ligne. */
export function statusAfterSchedule(current: StatusInput['status'], publishAt: Date | null): StatusInput['status'] {
  if (current === 'PUBLISHED') return 'PUBLISHED';
  return publishAt ? 'SCHEDULED' : 'DRAFT';
}
