import { z } from 'zod';

/** Entrées communes des actions de collections (produits, projets, partenaires, arguments). */
export const collectionTypes = ['Product', 'Project', 'Partner', 'Reason'] as const;
export type CollectionKind = (typeof collectionTypes)[number];

const entityId = z.string().trim().min(1).max(64);

export const itemRefSchema = z.object({ type: z.enum(collectionTypes), id: entityId });
export const reorderSchema = z.object({ type: z.enum(collectionTypes), ids: z.array(entityId).min(1).max(200) });

/** État éditorial d'un élément de collection, sérialisable pour les composants clients. */
export type ItemState = {
  id: string;
  /** Publié au moins une fois ? */
  published: boolean;
  /** Brouillon en attente (modification non publiée). */
  hasDraft: boolean;
  pendingDelete: boolean;
};
