import type { SectionKind } from '@/generated/prisma/enums';
import { builderCopy as t } from './copy';

/**
 * Règles pures du constructeur (testées) : Hero premier, Contact dernier, jamais masqués (US-220, US-221),
 * modèles fermés (US-222, R20), copie « [Nom] (copie) » (US-223).
 */
export type OrderItem = { id: string; kind: SectionKind };

export const isFixedKind = (kind: SectionKind) => kind === 'HERO' || kind === 'CONTACT';

/** Modèles de la galerie, dans l'ordre d'affichage (CA2 : aucune mise en page libre). */
export const templateKinds = ['CHAPTER', 'TEXT_MEDIA', 'GRID3', 'QUOTE', 'STATS', 'VIDEO_FULL', 'GALLERY'] as const satisfies readonly SectionKind[];
export type TemplateKind = (typeof templateKinds)[number];
export const isTemplateKind = (k: unknown): k is TemplateKind => (templateKinds as readonly unknown[]).includes(k);

/** Les sections de collection et les blocs fixes sont uniques : seuls les modèles se dupliquent. */
export const canDuplicate = (kind: SectionKind) => isTemplateKind(kind);

/** Ordre valide : Hero en tête et Contact en fin, s'ils existent (US-220 CA2). */
export function orderError(items: OrderItem[]): string | null {
  const hero = items.findIndex((i) => i.kind === 'HERO');
  const contact = items.findIndex((i) => i.kind === 'CONTACT');
  if (hero > 0 || (contact !== -1 && contact !== items.length - 1)) return t.orderInvalid;
  return null;
}

/** Index d'insertion sous la section choisie, jamais avant le Hero ni après le Contact (US-222 CA3). */
export function insertIndex(items: OrderItem[], afterId: string | null): number {
  const contact = items.findIndex((i) => i.kind === 'CONTACT');
  const end = contact === -1 ? items.length : contact;
  const at = afterId ? items.findIndex((i) => i.id === afterId) : -1;
  const wanted = at === -1 ? end : at + 1;
  const hero = items.findIndex((i) => i.kind === 'HERO');
  return Math.min(end, Math.max(hero + 1, wanted));
}

export function insertAt<T>(list: T[], index: number, item: T): T[] {
  return [...list.slice(0, index), item, ...list.slice(index)];
}

/** Champ qui porte le nom d'une section (celui que lit `sectionLabel`). */
export function nameFieldOf(kind: SectionKind): 'label' | 'author' | 'title' {
  if (kind === 'CHAPTER') return 'label';
  if (kind === 'QUOTE') return 'author';
  return 'title';
}

const nameMax: Record<'label' | 'author' | 'title', number> = { label: 40, author: 80, title: 160 };

/** Contenu de la copie : « [Nom] (copie) », tronqué pour rester dans la longueur permise (US-223 CA1). */
export function copyData(kind: SectionKind, data: Record<string, unknown>): Record<string, unknown> {
  const field = nameFieldOf(kind);
  const current = typeof data[field] === 'string' ? (data[field] as string).trim() : '';
  const max = nameMax[field] - t.copySuffix.length;
  const base = current.length > max ? current.slice(0, max).trimEnd() : current;
  return { ...data, [field]: `${base}${t.copySuffix}`.trim() };
}
