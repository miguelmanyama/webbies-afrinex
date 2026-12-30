import 'server-only';
import { Conflict, NotFound, ValidationError } from '@/core/errors';
import type { MediaType } from '@/generated/prisma/enums';
import { audit } from '@/server/audit';
import type { DbClient } from '@/server/db';
import { clearMediaUsage, collectMediaRefs, syncMediaUsage } from '@/server/media/usage';
import type { CollectionType } from '@/server/publishing/publish';

/**
 * Écritures en brouillon communes aux collections (produits, projets, partenaires, arguments — étape 13).
 * Rien ici ne touche aux champs publiés d'un élément en ligne (R4) : seul `server/publishing/publish.ts` le fait.
 * - Ajout : en dernière position (US-090 CA3, US-100 CA4, US-110 CA3).
 * - Réordonnancement : `draftPosition`, appliqué à la publication suivante (US-093 CA4, US-107 CA2).
 * - Suppression : immédiate pour un élément jamais publié ; sinon demandée (`pendingDelete`) et
 *   appliquée à la publication suivante (US-092 CA2, US-102 CA2, US-114 CA2). Toujours journalisée (R18).
 */

type Row = { id: string; position: number; draftPosition: number | null };
type Status = { status: 'DRAFT' | 'PUBLISHED' | 'SCHEDULED'; pendingDelete: boolean };

/** Sous-ensemble commun des délégués Prisma des quatre collections. */
type Delegate = {
  findMany(args: { select: { id: true; position: true; draftPosition: true }; where?: { pendingDelete?: boolean } }): Promise<Row[]>;
  findUnique(args: { where: { id: string }; select: { status: true; pendingDelete: true } }): Promise<Status | null>;
  update(args: { where: { id: string }; data: Record<string, unknown> }): Promise<unknown>;
  updateMany(args: { where: Record<string, unknown>; data: Record<string, unknown> }): Promise<{ count: number }>;
  delete(args: { where: { id: string } }): Promise<unknown>;
  count(args?: { where?: Record<string, unknown> }): Promise<number>;
};

export function collectionDelegate(tx: DbClient, type: CollectionType): Delegate {
  const delegates = { Product: tx.product, Project: tx.project, Partner: tx.partner, Reason: tx.reason };
  return delegates[type] as unknown as Delegate;
}

/** Positions d'un nouvel élément : après le dernier, y compris dans l'ordre en brouillon s'il existe. */
export async function appendPosition(tx: DbClient, type: CollectionType): Promise<{ position: number; draftPosition: number | null }> {
  const rows = await collectionDelegate(tx, type).findMany({ select: { id: true, position: true, draftPosition: true } });
  const position = rows.reduce((max, r) => Math.max(max, r.position), -1) + 1;
  const hasDraftOrder = rows.some((r) => r.draftPosition !== null);
  const draftPosition = hasDraftOrder ? rows.reduce((max, r) => Math.max(max, r.draftPosition ?? r.position), -1) + 1 : null;
  return { position, draftPosition };
}

/** Ordre courant tel qu'affiché dans le CMS : ordre en brouillon s'il existe, sinon ordre publié. */
export const draftOrder = <T extends { position: number; draftPosition: number | null }>(rows: T[]): T[] =>
  [...rows].sort((a, b) => (a.draftPosition ?? a.position) - (b.draftPosition ?? b.position) || a.position - b.position);

/**
 * Nouvel ordre complet (identifiants) → `draftPosition` 0…n-1. Refusé si la liste ne correspond pas
 * exactement aux éléments de la collection (élément ajouté ou supprimé entre-temps).
 */
export async function reorderDraft(tx: DbClient, type: CollectionType, ids: string[], userId: string): Promise<void> {
  const delegate = collectionDelegate(tx, type);
  const rows = await delegate.findMany({ select: { id: true, position: true, draftPosition: true } });
  const known = new Set(rows.map((r) => r.id));
  if (ids.length !== rows.length || new Set(ids).size !== ids.length || ids.some((id) => !known.has(id))) {
    throw new Conflict('La liste a changé entre-temps : rechargez la page puis recommencez');
  }
  const current = draftOrder(rows).map((r) => r.id);
  if (current.every((id, i) => id === ids[i])) return;
  for (const [index, id] of ids.entries()) await delegate.update({ where: { id }, data: { draftPosition: index } });
  await audit(tx, { userId, action: 'REORDER', entityType: 'Order', entityId: type, meta: { draft: true } });
}

export type DeleteOutcome = 'deleted' | 'pending';

/** Suppression immédiate (jamais publié) ou demandée (publié : retirée du site à la publication suivante). */
export async function requestDelete(
  tx: DbClient,
  type: CollectionType,
  id: string,
  input: { userId: string; label: string },
): Promise<DeleteOutcome> {
  const delegate = collectionDelegate(tx, type);
  const row = await delegate.findUnique({ where: { id }, select: { status: true, pendingDelete: true } });
  if (!row) throw new NotFound('Élément introuvable', { id });

  if (row.status !== 'PUBLISHED') {
    await clearMediaUsage(tx, type, id);
    await delegate.delete({ where: { id } }); // badges de campagne : suppression en cascade (US-092 CA2)
    await audit(tx, { userId: input.userId, action: 'DELETE', entityType: type, entityId: id, meta: { label: input.label } });
    return 'deleted';
  }
  if (!row.pendingDelete) {
    await delegate.update({ where: { id }, data: { pendingDelete: true } });
    await audit(tx, { userId: input.userId, action: 'DELETE', entityType: type, entityId: id, meta: { label: input.label, pending: true } });
  }
  return 'pending';
}

/** Annule une suppression demandée (les modifications en brouillon sont conservées). */
export async function cancelDelete(tx: DbClient, type: CollectionType, id: string, userId: string): Promise<void> {
  const res = await collectionDelegate(tx, type).updateMany({ where: { id, pendingDelete: true }, data: { pendingDelete: false } });
  if (res.count) await audit(tx, { userId, action: 'DISCARD', entityType: type, entityId: id, meta: { pendingDelete: false } });
}

/**
 * Usages de médias d'un élément en cours d'édition : ceux du contenu publié **et** du brouillon
 * (l'ancien média reste utilisé par la version en ligne jusqu'à publication — US-082 CA4).
 */
export async function syncDraftMediaUsage(tx: DbClient, type: string, id: string, ...contents: unknown[]): Promise<void> {
  await syncMediaUsage(tx, type, id, contents.flatMap((c) => collectMediaRefs(c)));
}

/** Icône importée (`media:<id>`, US-194) : le média existe et est une icône SVG ou une animation Lottie. */
export async function assertIconMedia(tx: DbClient, icon: string): Promise<void> {
  if (icon.startsWith('media:')) await assertMediaOfType(tx, icon.slice(6), ['ICON', 'ANIMATION'], 'icon');
}

/** Le média choisi existe et est d'un type accepté par le champ (un identifiant forgé est refusé). */
export async function assertMediaOfType(
  tx: DbClient,
  mediaId: string,
  types: MediaType[],
  field: string,
): Promise<{ id: string; type: MediaType; mime: string; bytes: number; width: number | null; height: number | null; durationMs: number | null }> {
  const media = await tx.media.findUnique({
    where: { id: mediaId },
    select: { id: true, type: true, mime: true, bytes: true, width: true, height: true, durationMs: true },
  });
  if (!media || !types.includes(media.type)) throw new ValidationError({ [field]: ['Média introuvable ou de type non accepté'] });
  return media;
}
