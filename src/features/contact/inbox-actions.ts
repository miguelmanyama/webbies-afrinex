'use server';
import { revalidatePath } from 'next/cache';
import { cmsRoutes } from '@/config/routes';
import { fail, ok, type ActionResult } from '@/core/action-result';
import { Conflict, NotFound } from '@/core/errors';
import { audit } from '@/server/audit';
import { assertCan } from '@/server/auth/guards';
import { db } from '@/server/db';
import { inboxCopy } from './inbox-copy';
import { allowedTransitions, setStatusSchema } from './inbox-schema';

/**
 * US-162 / US-163 : Nouveau → Traité, Nouveau ou Traité → Archivé. Inscrit au journal (R18) ;
 * la revalidation de la mise en page met à jour le compteur « Demandes » de la barre latérale (US-162 CA2).
 */
export async function setRequestStatus(raw: unknown): Promise<ActionResult> {
  try {
    const { user } = await assertCan('requests');
    const { id, status } = setStatusSchema.parse(raw);
    await db.$transaction(async (tx) => {
      const current = await tx.contactRequest.findUnique({ where: { id }, select: { status: true } });
      if (!current) throw new NotFound(inboxCopy.notFound);
      if (!allowedTransitions(current.status).includes(status)) throw new Conflict(inboxCopy.transitionRefused);
      // Condition sur le statut lu : deux clics concurrents n'écrivent qu'une fois.
      const res = await tx.contactRequest.updateMany({ where: { id, status: current.status }, data: { status } });
      if (!res.count) throw new Conflict(inboxCopy.transitionRefused);
      await audit(tx, { userId: user.id, action: 'REQUEST_STATUS', entityType: 'ContactRequest', entityId: id, meta: { from: current.status, to: status } });
    });
    revalidatePath(cmsRoutes.dashboard, 'layout'); // coque CMS : compteur du menu
    return ok();
  } catch (error) {
    return fail(error);
  }
}
