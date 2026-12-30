'use server';
import { refresh } from 'next/cache';
import { fail, ok, type ActionResult } from '@/core/action-result';
import { NotFound } from '@/core/errors';
import type { Prisma } from '@/generated/prisma/client';
import { audit } from '@/server/audit';
import { assertCan } from '@/server/auth/guards';
import { appendPosition, assertIconMedia, assertMediaOfType, syncDraftMediaUsage } from '@/server/content/collections';
import { db } from '@/server/db';
import { productSaveSchema } from './schema';

/**
 * Produits (US-090 → US-093) : garde `content` → zod → écriture du brouillon uniquement (R4) →
 * usages de médias → journal. Le site ne change qu'à la publication (US-090 CA4, US-091 CA2).
 * Les badges de campagne ne se modifient jamais ici (US-091 CA4) : ils dépendent de la campagne.
 */
export async function saveProduct(raw: unknown): Promise<ActionResult<{ id: string; created: boolean }>> {
  try {
    const { user } = await assertCan('content');
    const { id, ...values } = productSaveSchema.parse(raw);
    const draft = values as Prisma.InputJsonValue;

    const result = await db.$transaction(async (tx) => {
      await assertMediaOfType(tx, values.mediaId, ['IMAGE'], 'mediaId');
      await assertIconMedia(tx, values.icon);

      if (!id) {
        // US-090 CA3 : brouillon, en dernière position. `data` reçoit la même valeur (colonne requise) ;
        // l'élément reste invisible tant qu'il n'est pas publié (statut Brouillon).
        const created = await tx.product.create({ data: { ...(await appendPosition(tx, 'Product')), data: draft, draftData: draft, status: 'DRAFT' } });
        await syncDraftMediaUsage(tx, 'Product', created.id, values);
        await audit(tx, { userId: user.id, action: 'CREATE', entityType: 'Product', entityId: created.id, meta: { name: values.name } });
        return { id: created.id, created: true };
      }

      const row = await tx.product.findUnique({ where: { id }, select: { data: true, pendingDelete: true } });
      if (!row) throw new NotFound('Produit introuvable', { id });
      await tx.product.update({ where: { id }, data: { draftData: draft } });
      await syncDraftMediaUsage(tx, 'Product', id, row.data, values);
      await audit(tx, { userId: user.id, action: 'DRAFT', entityType: 'Product', entityId: id, meta: { name: values.name } });
      return { id, created: false };
    });

    refresh(); // brouillon : aucune invalidation du site (US-243 CA3)
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
