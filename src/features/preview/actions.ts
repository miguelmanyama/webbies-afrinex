'use server';
import { refresh, updateTag } from 'next/cache';
import { draftMode } from 'next/headers';
import { redirect } from 'next/navigation';
import { budgets, formatBytes } from '@/config/budgets';
import { can } from '@/config/permissions';
import { cacheTags } from '@/config/routes';
import { fail, ok, type ActionResult } from '@/core/action-result';
import { formatDateTime } from '@/core/utils/dates';
import { Conflict, Forbidden, ValidationError } from '@/core/errors';
import { audit } from '@/server/audit';
import { assertCan, requireSession } from '@/server/auth/guards';
import { db } from '@/server/db';
import { discardDraft, publishEntities, type PublishTarget } from '@/server/publishing/publish';
import { previewCopy } from './copy';
import { validateTargets } from './pending';
import { domainOf, isSchedulable, scheduleSelectionSchema, selectionSchema, targetSchema, uniqueTargets, versionSummary, type Target } from './rules';

/**
 * Publication (US-132, US-133), programmation (US-133 CA4) et abandon de brouillon (US-134).
 * Toute publication : contrôle de rôle **par élément** → validation → une transaction
 * (contenu + `Version` + journal) → `updateTag('site')` (US-243). Les brouillons n'invalident rien.
 */

export type PublishOutcome = {
  versionId: number;
  count: number;
  pageBytes: number;
  overBudget: boolean;
  /** Message d'avertissement de budget (US-132 CA5), `null` sous le budget. */
  warning: string | null;
};


async function publishTargets(targets: Target[]): Promise<PublishOutcome> {
  const { user } = await requireSession();
  const list = uniqueTargets(targets);
  // R3, US-133 CA5 : un seul élément hors rôle refuse toute la sélection, sans aucune écriture.
  if (list.some((t) => !can(user.role, domainOf(t.type)))) throw new Forbidden(undefined, previewCopy.forbidden);

  // US-132 CA4, US-133 CA2 : un élément invalide n'est jamais publié ; la raison est renvoyée.
  const invalid = await validateTargets(list);
  if (Object.keys(invalid).length) {
    throw new ValidationError(Object.fromEntries(Object.entries(invalid).map(([k, v]) => [k, [v]])), Object.values(invalid)[0] ?? previewCopy.invalidSelection);
  }

  const result = await publishEntities(list as PublishTarget[], { userId: user.id, summary: versionSummary(list) });
  if (!result) throw new Conflict(previewCopy.nothingToPublish);

  updateTag(cacheTags.site); // US-243 CA1 : le site est à jour dès la requête suivante
  return {
    versionId: result.versionId,
    count: result.published.length,
    pageBytes: result.pageBytes,
    overBudget: result.overBudget,
    warning: result.overBudget ? `Publication effectuée, mais la page pèse ${formatBytes(result.pageBytes)} (budget ${formatBytes(budgets.pageBytes)}).` : null,
  };
}

/** US-132 : publier un contenu depuis son éditeur. */
export async function publishOne(raw: unknown): Promise<ActionResult<PublishOutcome>> {
  try {
    return ok(await publishTargets([targetSchema.parse(raw)]));
  } catch (error) {
    return fail(error);
  }
}

/** US-133 : publier une sélection en une seule version. */
export async function publishSelection(raw: unknown): Promise<ActionResult<PublishOutcome>> {
  try {
    return ok(await publishTargets(selectionSchema.parse(raw).targets));
  } catch (error) {
    return fail(error);
  }
}

/**
 * US-133 CA4 : programmer la sélection (sections et thèmes, seuls porteurs d'une date de publication).
 * Une section déjà en ligne le reste jusqu'à l'échéance ; la tâche planifiée publie son brouillon (US-240).
 */
export async function scheduleSelection(raw: unknown): Promise<ActionResult<{ count: number; label: string }>> {
  try {
    const { user } = await requireSession();
    const { targets, publishAt } = scheduleSelectionSchema.parse(raw);
    const list = uniqueTargets(targets);
    if (list.some((t) => !can(user.role, domainOf(t.type)))) throw new Forbidden(undefined, previewCopy.forbidden);
    if (list.some((t) => !isSchedulable(t.type))) throw new Conflict(previewCopy.scheduleOnlySections);
    if (publishAt.getTime() <= Date.now()) throw new ValidationError({ publishAt: [previewCopy.scheduleFuture] }, previewCopy.scheduleFuture);

    const invalid = await validateTargets(list);
    if (Object.keys(invalid).length) throw new ValidationError({}, Object.values(invalid)[0] ?? previewCopy.invalidSelection);

    await db.$transaction(async (tx) => {
      for (const t of list) {
        if (t.type === 'Section') {
          const row = await tx.section.findUnique({ where: { id: t.id }, select: { status: true, unpublishAt: true } });
          if (!row) throw new Conflict(previewCopy.notFound);
          if (row.unpublishAt && row.unpublishAt <= publishAt) throw new ValidationError({ publishAt: ['La date de retrait doit être postérieure à la date de publication'] });
          await tx.section.update({ where: { id: t.id }, data: { publishAt, ...(row.status === 'PUBLISHED' ? {} : { status: 'SCHEDULED' }) } });
        } else {
          await tx.theme.update({ where: { id: t.id }, data: { publishAt, status: 'SCHEDULED' } });
        }
        await audit(tx, { userId: user.id, action: 'SCHEDULE', entityType: t.type, entityId: t.id, meta: { publishAt: publishAt.toISOString() } });
      }
    });
    refresh(); // aucune invalidation du site : rien n'est encore public (US-243 CA3)
    return ok({ count: list.length, label: formatDateTime(publishAt) });
  } catch (error) {
    return fail(error);
  }
}

/** US-134 : abandonner le brouillon d'un élément (le contenu publié est inchangé, aucune invalidation). */
export async function discardChange(raw: unknown): Promise<ActionResult<{ discarded: boolean }>> {
  try {
    const target = targetSchema.parse(raw);
    const { user } = await assertCan(domainOf(target.type));
    const discarded = await discardDraft(target as PublishTarget, user.id);
    refresh();
    return ok({ discarded });
  } catch (error) {
    return fail(error);
  }
}

/** Quitter la prévisualisation (bandeau du site, US-130 CA2). */
export async function exitPreview(): Promise<void> {
  (await draftMode()).disable();
  redirect('/');
}

