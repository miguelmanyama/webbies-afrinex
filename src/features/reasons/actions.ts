'use server';
import { refresh } from 'next/cache';
import { fail, ok, type ActionResult } from '@/core/action-result';
import { Conflict, NotFound } from '@/core/errors';
import { audit } from '@/server/audit';
import { assertCan } from '@/server/auth/guards';
import { appendPosition, assertIconMedia, syncDraftMediaUsage } from '@/server/content/collections';
import { db } from '@/server/db';
import { canAddReason, REASON_LIMITS, reasonSaveSchema } from './schema';

/**
 * Arguments « Pourquoi Afrinex » (US-104 → US-107) : brouillon `{ icon, title, text }` (R4).
 * La limite de 6 arguments est vérifiée ici aussi, dans une transaction sérialisable (US-104 notes).
 */
export async function saveReason(raw: unknown): Promise<ActionResult<{ id: string; created: boolean }>> {
  try {
    const { user } = await assertCan('content');
    const { id, ...draft } = reasonSaveSchema.parse(raw);

    const result = await db.$transaction(
      async (tx) => {
        await assertIconMedia(tx, draft.icon);
        if (!id) {
          const count = await tx.reason.count({ where: { pendingDelete: false } });
          if (!canAddReason(count)) throw new Conflict(`Maximum ${REASON_LIMITS.max} arguments`);
          const created = await tx.reason.create({ data: { ...(await appendPosition(tx, 'Reason')), ...draft, draftData: draft, status: 'DRAFT' } });
          await syncDraftMediaUsage(tx, 'Reason', created.id, draft);
          await audit(tx, { userId: user.id, action: 'CREATE', entityType: 'Reason', entityId: created.id, meta: { title: draft.title } });
          return { id: created.id, created: true };
        }

        const row = await tx.reason.findUnique({ where: { id }, select: { icon: true } });
        if (!row) throw new NotFound('Argument introuvable', { id });
        await tx.reason.update({ where: { id }, data: { draftData: draft } });
        await syncDraftMediaUsage(tx, 'Reason', id, row, draft);
        await audit(tx, { userId: user.id, action: 'DRAFT', entityType: 'Reason', entityId: id, meta: { title: draft.title } });
        return { id, created: false };
      },
      { isolationLevel: 'Serializable' },
    );

    refresh();
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
