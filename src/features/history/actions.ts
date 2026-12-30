'use server';
import { updateTag } from 'next/cache';
import { cacheTags } from '@/config/routes';
import { fail, ok, type ActionResult } from '@/core/action-result';
import { AppError, Conflict } from '@/core/errors';
import { assertCan } from '@/server/auth/guards';
import { db } from '@/server/db';
import { restoreVersion as restore } from '@/server/publishing/restore';
import { historyCopy } from './copy';
import { deletedMediaNames } from './queries';
import { restoreSchema } from './schema';

export type RestoreOutcome = { versionId: number; overBudget: boolean };

/**
 * US-232 : restauration non destructive (ADMIN, R3). `server/publishing/restore.ts` crée une **nouvelle**
 * version et l'inscrit au journal (CA2, CA4) ; `updateTag('site')` rend le site public à jour dès la
 * requête suivante (CA3) et rafraîchit la page. Média supprimé → refus avec la liste des médias manquants.
 */
export async function restoreVersion(raw: unknown): Promise<ActionResult<RestoreOutcome>> {
  try {
    const { user } = await assertCan('history');
    const { versionId } = restoreSchema.parse(raw);
    const latest = await db.version.findFirst({ orderBy: { id: 'desc' }, select: { id: true } });
    if (latest?.id === versionId) throw new Conflict(historyCopy.alreadyCurrent);

    const result = await restore(versionId, user.id);
    updateTag(cacheTags.site);
    return ok({ versionId: result.versionId, overBudget: result.overBudget });
  } catch (error) {
    const missing = error instanceof AppError ? error.details?.missing : undefined;
    if (Array.isArray(missing)) {
      const named = await deletedMediaNames(missing.filter((id): id is string => typeof id === 'string')).catch(() => []);
      return fail(new Conflict(historyCopy.missingMediaTitle, { missing: named }));
    }
    return fail(error);
  }
}
