'use server';
import { refresh } from 'next/cache';
import { site } from '@/config/site';
import { fail, ok, type ActionResult } from '@/core/action-result';
import { NotFound, ValidationError } from '@/core/errors';
import type { Prisma } from '@/generated/prisma/client';
import { audit } from '@/server/audit';
import { assertCan } from '@/server/auth/guards';
import { appendPosition, assertMediaOfType, syncDraftMediaUsage } from '@/server/content/collections';
import { db, type DbClient } from '@/server/db';
import { checkFrame, frameRefusalMessages } from '@/server/frame-check';
import { fallbackProblem, isBlockingRefusal, sameUrl } from './rules';
import { projectIdSchema, projectSaveSchema, type ProjectDraft } from './schema';

/**
 * Projets (US-110 → US-115, R15). Le brouillon porte le contenu **et** l'aperçu de secours et le mode
 * d'aperçu : rien ne change en ligne avant publication (R4). L'URL est testée à l'enregistrement
 * (US-111) puis à chaque changement d'URL (US-113 CA2) ; « Revérifier » relance le test (US-111 CA4).
 */

export type FrameStatus = { mode: 'LIVE' | 'FALLBACK'; message: string | null };

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** Vérification d'intégration (délai 4 s, SSRF couvert par `server/frame-check.ts`). */
async function frameStatus(url: string): Promise<FrameStatus> {
  const result = await checkFrame(url, { siteOrigin: new URL(site.url).origin });
  if (result.mode === 'LIVE') return { mode: 'LIVE', message: null };
  if (isBlockingRefusal(result.reason)) throw new ValidationError({ url: [frameRefusalMessages[result.reason]] }, frameRefusalMessages[result.reason]);
  return { mode: 'FALLBACK', message: frameRefusalMessages[result.reason] };
}

/** Aperçu de secours : média existant, image ou vidéo, conforme aux limites (US-112). */
async function assertFallback(tx: DbClient, mediaId: string): Promise<void> {
  const media = await assertMediaOfType(tx, mediaId, ['IMAGE', 'VIDEO'], 'fallbackMediaId');
  const problem = fallbackProblem(media);
  if (problem) throw new ValidationError({ fallbackMediaId: [problem] }, problem);
}

export async function saveProject(raw: unknown): Promise<ActionResult<{ id: string; created: boolean; frame: FrameStatus }>> {
  try {
    const { user } = await assertCan('content');
    const { id, fallbackMediaId, ...fields } = projectSaveSchema.parse(raw);

    // Mode d'aperçu courant (brouillon, sinon publié) : la vérification n'est relancée que si l'URL change.
    const existing = id
      ? await db.project.findUnique({ where: { id }, select: { data: true, draftData: true, previewMode: true, fallbackMediaId: true } })
      : null;
    if (id && !existing) throw new NotFound('Projet introuvable', { id });
    const current = existing ? obj(existing.draftData ?? existing.data) : {};
    const currentMode = existing ? (obj(existing.draftData).previewMode ?? existing.previewMode) : null;
    const frame: FrameStatus =
      existing && sameUrl(String(current.url ?? ''), fields.url) && (currentMode === 'LIVE' || currentMode === 'FALLBACK')
        ? { mode: currentMode, message: null }
        : await frameStatus(fields.url);

    const draft: ProjectDraft = { ...fields, fallbackMediaId, previewMode: frame.mode };

    const result = await db.$transaction(async (tx) => {
      if (fallbackMediaId) await assertFallback(tx, fallbackMediaId);

      if (!existing) {
        const created = await tx.project.create({
          data: {
            ...(await appendPosition(tx, 'Project')),
            data: fields as Prisma.InputJsonValue,
            draftData: draft as Prisma.InputJsonValue,
            status: 'DRAFT',
          },
        });
        await syncDraftMediaUsage(tx, 'Project', created.id, { fallbackMediaId });
        await audit(tx, { userId: user.id, action: 'CREATE', entityType: 'Project', entityId: created.id, meta: { title: fields.title, previewMode: frame.mode } });
        return { id: created.id, created: true };
      }

      await tx.project.update({ where: { id: id! }, data: { draftData: draft as Prisma.InputJsonValue } });
      await syncDraftMediaUsage(tx, 'Project', id!, existing.data, { fallbackMediaId: existing.fallbackMediaId }, { fallbackMediaId });
      await audit(tx, { userId: user.id, action: 'DRAFT', entityType: 'Project', entityId: id!, meta: { title: fields.title, previewMode: frame.mode } });
      return { id: id!, created: false };
    });

    refresh();
    return ok({ ...result, frame });
  } catch (error) {
    return fail(error);
  }
}

/** US-111 CA4 : relance le test d'intégration sur l'URL courante ; le résultat est enregistré dans le brouillon. */
export async function recheckProject(raw: unknown): Promise<ActionResult<FrameStatus>> {
  try {
    const { user } = await assertCan('content');
    const { id } = projectIdSchema.parse(raw);
    const row = await db.project.findUnique({ where: { id }, select: { data: true, draftData: true, previewMode: true, fallbackMediaId: true } });
    if (!row) throw new NotFound('Projet introuvable', { id });

    const content = obj(row.draftData ?? row.data);
    const frame = await frameStatus(String(content.url ?? ''));
    const currentMode = obj(row.draftData).previewMode ?? row.previewMode;

    if (frame.mode !== currentMode) {
      // Le nouveau mode ne s'applique au site qu'à la publication (R4) : il est porté par le brouillon.
      const base = row.draftData ? obj(row.draftData) : { ...obj(row.data), fallbackMediaId: row.fallbackMediaId };
      await db.$transaction(async (tx) => {
        await tx.project.update({ where: { id }, data: { draftData: { ...base, previewMode: frame.mode } as Prisma.InputJsonValue } });
        await audit(tx, { userId: user.id, action: 'DRAFT', entityType: 'Project', entityId: id, meta: { previewMode: frame.mode, recheck: true } });
      });
      refresh();
    }
    return ok(frame);
  } catch (error) {
    return fail(error);
  }
}
