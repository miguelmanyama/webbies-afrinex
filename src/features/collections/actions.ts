'use server';
import { refresh } from 'next/cache';
import { fail, ok, type ActionResult } from '@/core/action-result';
import { Conflict } from '@/core/errors';
import { REASON_LIMITS } from '@/features/reasons/schema';
import { assertCan } from '@/server/auth/guards';
import { cancelDelete, requestDelete, reorderDraft, type DeleteOutcome } from '@/server/content/collections';
import { db, type DbClient } from '@/server/db';
import { itemRefSchema, reorderSchema } from './schema';

/**
 * Actions communes aux collections (US-092/093, US-102/103, US-106/107, US-114/115) :
 * garde `content` → zod → écriture en brouillon → journal. Aucune invalidation du site (US-243 CA3) :
 * l'ordre et les suppressions s'appliquent à la publication suivante.
 */

const TX = { isolationLevel: 'Serializable' as const, timeout: 15_000 };

/** US-093, US-103, US-107, US-115 : nouvel ordre enregistré dès le dépôt, en brouillon. */
export async function reorderCollection(raw: unknown): Promise<ActionResult> {
  try {
    const { user } = await assertCan('content');
    const { type, ids } = reorderSchema.parse(raw);
    await db.$transaction((tx) => reorderDraft(tx, type, ids, user.id), TX);
    refresh();
    return ok();
  } catch (error) {
    return fail(error);
  }
}

/** Suppression confirmée (US-092, US-102, US-106, US-114) ; minimum de 3 arguments vérifié ici aussi (US-106 CA2). */
export async function deleteCollectionItem(raw: unknown): Promise<ActionResult<{ outcome: DeleteOutcome }>> {
  try {
    const { user } = await assertCan('content');
    const { type, id } = itemRefSchema.parse(raw);
    const outcome = await db.$transaction(async (tx) => {
      if (type === 'Reason') {
        const remaining = await tx.reason.count({ where: { pendingDelete: false } });
        if (remaining <= REASON_LIMITS.min) throw new Conflict(`Minimum ${REASON_LIMITS.min} arguments`);
      }
      const label = await labelOf(tx, type, id);
      return requestDelete(tx, type, id, { userId: user.id, label });
    }, TX);
    refresh();
    return ok({ outcome });
  } catch (error) {
    return fail(error);
  }
}

/** Annule une suppression demandée, avant publication. */
export async function cancelCollectionDelete(raw: unknown): Promise<ActionResult> {
  try {
    const { user } = await assertCan('content');
    const { type, id } = itemRefSchema.parse(raw);
    await db.$transaction(async (tx) => {
      if (type === 'Reason') {
        const remaining = await tx.reason.count({ where: { pendingDelete: false } });
        if (remaining >= REASON_LIMITS.max) throw new Conflict(`Maximum ${REASON_LIMITS.max} arguments`);
      }
      await cancelDelete(tx, type, id, user.id);
    }, TX);
    refresh();
    return ok();
  } catch (error) {
    return fail(error);
  }
}

const text = (v: unknown) => (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;

/** Nom de l'élément pour le journal (« Afrinex Stock »). */
async function labelOf(tx: DbClient, type: 'Product' | 'Project' | 'Partner' | 'Reason', id: string): Promise<string> {
  switch (type) {
    case 'Product': {
      const row = await tx.product.findUnique({ where: { id }, select: { data: true, draftData: true } });
      return String(text(row?.draftData ?? row?.data).name ?? '');
    }
    case 'Project': {
      const row = await tx.project.findUnique({ where: { id }, select: { data: true, draftData: true } });
      return String(text(row?.draftData ?? row?.data).title ?? '');
    }
    case 'Partner':
      return (await tx.partner.findUnique({ where: { id }, select: { name: true } }))?.name ?? '';
    case 'Reason':
      return (await tx.reason.findUnique({ where: { id }, select: { title: true } }))?.title ?? '';
  }
}
