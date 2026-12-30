'use server';
import { refresh } from 'next/cache';
import { fail, ok, type ActionResult } from '@/core/action-result';
import { NotFound } from '@/core/errors';
import { audit } from '@/server/audit';
import { assertCan } from '@/server/auth/guards';
import { appendPosition, assertMediaOfType, syncDraftMediaUsage } from '@/server/content/collections';
import { db } from '@/server/db';
import { partnerSaveSchema } from './schema';

/**
 * Partenaires (US-100 → US-103) : brouillon `{ name, url, logoId }` (R4), appliqué aux colonnes à la publication.
 * Logo : SVG (assaini à l'import, US-100 CA2) ou image ; lien HTTPS facultatif (US-100 CA3).
 */
export async function savePartner(raw: unknown): Promise<ActionResult<{ id: string; created: boolean }>> {
  try {
    const { user } = await assertCan('content');
    const { id, ...draft } = partnerSaveSchema.parse(raw);

    const result = await db.$transaction(async (tx) => {
      await assertMediaOfType(tx, draft.logoId, ['ICON', 'IMAGE'], 'logoId');

      if (!id) {
        const created = await tx.partner.create({
          data: { ...(await appendPosition(tx, 'Partner')), name: draft.name, url: draft.url, logoId: draft.logoId, draftData: draft, status: 'DRAFT' },
        });
        await syncDraftMediaUsage(tx, 'Partner', created.id, { logoId: draft.logoId });
        await audit(tx, { userId: user.id, action: 'CREATE', entityType: 'Partner', entityId: created.id, meta: { name: draft.name } });
        return { id: created.id, created: true };
      }

      const row = await tx.partner.findUnique({ where: { id }, select: { logoId: true } });
      if (!row) throw new NotFound('Partenaire introuvable', { id });
      await tx.partner.update({ where: { id }, data: { draftData: draft } });
      await syncDraftMediaUsage(tx, 'Partner', id, { logoId: row.logoId }, { logoId: draft.logoId });
      await audit(tx, { userId: user.id, action: 'DRAFT', entityType: 'Partner', entityId: id, meta: { name: draft.name } });
      return { id, created: false };
    });

    refresh();
    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
