import { z } from 'zod';
import type { Domain } from '@/config/permissions';

/**
 * Règles pures de la publication (testées) : domaine d'une cible, champs modifiés, libellés.
 * Les types reprennent ceux de `server/publishing/publish.ts` (module serveur).
 */
/** Identifiant unique de la cible « mise en page » du constructeur (US-220, US-221). */
export const LAYOUT_ID = 'sections';

export const publishableTypes = ['Section', 'Product', 'Project', 'Partner', 'Reason', 'Theme', 'Order', 'Animation', 'Scene', 'Layout'] as const;
export type PublishableKind = (typeof publishableTypes)[number];
export const collectionKinds = ['Product', 'Project', 'Partner', 'Reason'] as const;
export type CollectionKind = (typeof collectionKinds)[number];

export const targetSchema = z
  .object({ type: z.enum(publishableTypes), id: z.string().trim().min(1).max(64) })
  .refine((t) => t.type !== 'Order' || (collectionKinds as readonly string[]).includes(t.id), 'Collection inconnue')
  .refine((t) => t.type !== 'Layout' || t.id === LAYOUT_ID, 'Mise en page inconnue');
export type Target = z.infer<typeof targetSchema>;

export const selectionSchema = z.object({ targets: z.array(targetSchema).min(1, 'Sélectionnez au moins un élément').max(200) });
export const scheduleSelectionSchema = selectionSchema.extend({ publishAt: z.coerce.date() });

/** Domaine de permission dont relève la publication d'une cible (R3, US-133 CA5). */
const domains: Record<PublishableKind, Domain> = {
  Section: 'content',
  Product: 'content',
  Project: 'content',
  Partner: 'content',
  Reason: 'content',
  Order: 'content',
  Theme: 'theme',
  Animation: 'animations',
  Scene: 'scenes',
  Layout: 'builder',
};
export const domainOf = (type: PublishableKind): Domain => domains[type];

/** Seules les sections et les thèmes portent une date de publication (`publishAt`). */
export const isSchedulable = (type: PublishableKind): boolean => type === 'Section' || type === 'Theme';

export const targetKey = (t: { type: string; id: string }) => `${t.type}:${t.id}`;

/** Sélection sans doublon, dans l'ordre d'origine. */
export function uniqueTargets<T extends { type: string; id: string }>(targets: T[]): T[] {
  const seen = new Set<string>();
  return targets.filter((t) => {
    const k = targetKey(t);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export const collectionLabels: Record<CollectionKind, string> = {
  Product: 'Produits',
  Project: 'Projets',
  Partner: 'Partenaires',
  Reason: 'Pourquoi Afrinex',
};

/** Libellés des champs de contenu (liste des modifications en attente, US-131 CA1). */
export const fieldLabels: Record<string, string> = {
  eyebrow: 'Sur-titre',
  title: 'Titre',
  subtitle: 'Sous-titre',
  paragraph: 'Paragraphe',
  label: 'Libellé',
  index: 'Numéro',
  intro: 'Introduction',
  text: 'Texte',
  mediaId: 'Visuel',
  posterMediaId: 'Image d’attente',
  videoMediaId: 'Vidéo',
  ctaPrimary: 'Bouton principal',
  ctaSecondary: 'Bouton secondaire',
  filmLabel: 'Lien du film',
  items: 'Éléments',
  quote: 'Citation',
  author: 'Auteur',
  role: 'Fonction',
  caption: 'Légende',
  mediaIds: 'Images',
  mediaPosition: 'Position du média',
  cta: 'Bouton',
  name: 'Nom',
  description: 'Description',
  icon: 'Icône',
  url: 'Adresse du site',
  year: 'Année',
  client: 'Client',
  category: 'Catégorie',
  logoId: 'Logo',
  fallbackMediaId: 'Aperçu de secours',
  previewMode: 'Mode d’aperçu',
  modelMediaId: 'Modèle 3D',
  lighting: 'Éclairage',
  cameras: 'Caméras',
  followPointer: 'Suivi du curseur',
  deviceTilt: 'Inclinaison mobile',
};

/** Sérialisation à clés triées : deux objets égaux donnent la même chaîne quel que soit l'ordre des clés. */
export function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableJson(v)}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

/** Champs de premier niveau qui diffèrent entre le contenu publié et le brouillon. */
export function changedFields(published: unknown, draft: unknown): string[] {
  const a = (published && typeof published === 'object' ? published : {}) as Record<string, unknown>;
  const b = (draft && typeof draft === 'object' ? draft : {}) as Record<string, unknown>;
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
  return keys.filter((k) => stableJson(a[k]) !== stableJson(b[k])).sort((x, y) => x.localeCompare(y));
}

export const labelFields = (keys: string[]): string[] => keys.map((k) => fieldLabels[k] ?? k);

/** Premier champ fautif d'une erreur zod, en clair (« Titre »). */
export function firstIssueField(issues: Array<{ path: PropertyKey[] }>): string {
  const key = issues[0]?.path[0];
  return typeof key === 'string' ? (fieldLabels[key] ?? key) : 'contenu';
}

const typeNames: Record<PublishableKind, [string, string]> = {
  Section: ['section', 'sections'],
  Product: ['produit', 'produits'],
  Project: ['projet', 'projets'],
  Partner: ['partenaire', 'partenaires'],
  Reason: ['argument', 'arguments'],
  Theme: ['thème', 'thèmes'],
  Order: ['ordre', 'ordres'],
  Animation: ['réglage d’animation', 'réglages d’animation'],
  Scene: ['scène 3D', 'scènes 3D'],
  Layout: ['mise en page', 'mises en page'],
};

/** Résumé de version (historique) : « Publication : 2 produits, 1 section ». */
export function versionSummary(targets: Array<{ type: PublishableKind }>): string {
  const counts = new Map<PublishableKind, number>();
  for (const t of targets) counts.set(t.type, (counts.get(t.type) ?? 0) + 1);
  const parts = [...counts].map(([type, n]) => `${n} ${typeNames[type][n > 1 ? 1 : 0]}`);
  return `Publication : ${parts.join(', ')}`;
}
