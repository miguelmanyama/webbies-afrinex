'use server';
import { refresh } from 'next/cache';
import { fail, ok, type ActionResult } from '@/core/action-result';
import { NotFound, ValidationError } from '@/core/errors';
import { elementKeysOf, motionElements, SECTION_KEY, sectionPresetsOf } from '@/config/motion/elements';
import { presets, type PresetKey } from '@/config/motion/presets';
import type { Prisma } from '@/generated/prisma/client';
import { audit } from '@/server/audit';
import { assertCan } from '@/server/auth/guards';
import { db, type DbClient } from '@/server/db';
import { animationsCopy as t } from './copy';
import { blockState } from './rules';
import { saveAnimationSchema, toggleAnimationSchema } from './schema';

/**
 * Réglages d'animation (US-201 → US-204), toujours en brouillon (`AnimationSetting.draft`, R4) ;
 * la publication passe par le flux commun (`publishOne({ type: 'Animation', id: sectionId })`).
 */
type Kind = keyof typeof motionElements;

async function sectionKind(tx: DbClient, sectionId: string): Promise<Kind> {
  const section = await tx.section.findUnique({ where: { id: sectionId }, select: { kind: true } });
  if (!section) throw new NotFound('Section introuvable', { id: sectionId });
  return section.kind;
}

/** Valeur publiée d'une ligne créée par l'éditeur : le comportement par défaut, inchangé pour le visiteur. */
function defaultsOf(kind: Kind, elementKey: string): { preset: PresetKey; params: Prisma.InputJsonValue; enabled: boolean } {
  const spec = motionElements[kind];
  const preset = elementKey === SECTION_KEY ? spec.section : (spec.elements.find((e) => e.key === elementKey)?.preset ?? 'none');
  return { preset, params: { ...presets[preset].defaults }, enabled: true };
}

async function writeDraft(tx: DbClient, kind: Kind, sectionId: string, elementKey: string, patch: Record<string, unknown>) {
  const where = { sectionId_elementKey: { sectionId, elementKey } };
  const row = await tx.animationSetting.findUnique({ where });
  const target = elementKey === SECTION_KEY ? 'section' : 'element';
  const fallback = defaultsOf(kind, elementKey).preset;
  const current = blockState(kind, { key: elementKey, target, fallback }, row ?? undefined);
  const draft = { ...current, ...patch } as Prisma.InputJsonValue;
  if (row) await tx.animationSetting.update({ where, data: { draft } });
  else await tx.animationSetting.create({ data: { sectionId, elementKey, ...defaultsOf(kind, elementKey), draft } });
}

export async function saveAnimation(raw: unknown): Promise<ActionResult<{ sectionId: string }>> {
  try {
    const { user } = await assertCan('animations');
    const input = saveAnimationSchema.parse(raw);
    await db.$transaction(async (tx) => {
      const kind = await sectionKind(tx, input.sectionId);
      if (!elementKeysOf(kind).includes(input.elementKey)) throw new ValidationError({ elementKey: [t.unknownElement] });
      // US-201 CA2 : pin / scrub réservés aux sections qui savent les rendre.
      if (input.elementKey === SECTION_KEY && !sectionPresetsOf(kind).includes(input.preset)) throw new ValidationError({ preset: [t.presetRefused] });
      await writeDraft(tx, kind, input.sectionId, input.elementKey, { preset: input.preset, params: input.params });
      await audit(tx, { userId: user.id, action: 'DRAFT', entityType: 'Animation', entityId: input.sectionId, meta: { element: input.elementKey, preset: input.preset } });
    });
    refresh(); // brouillon : le site public ne change pas
    return ok({ sectionId: input.sectionId });
  } catch (error) {
    return fail(error);
  }
}

/** Interrupteur d'une section (ses éléments gardent leurs réglages — US-204 CA2) ou d'un élément. */
export async function toggleAnimation(raw: unknown): Promise<ActionResult<{ sectionId: string }>> {
  try {
    const { user } = await assertCan('animations');
    const input = toggleAnimationSchema.parse(raw);
    await db.$transaction(async (tx) => {
      const kind = await sectionKind(tx, input.sectionId);
      if (input.elementKey === undefined) {
        const s = await tx.section.findUniqueOrThrow({ where: { id: input.sectionId }, select: { animationsEnabled: true } });
        // Revenir à la valeur publiée efface le brouillon : rien à publier.
        await tx.section.update({ where: { id: input.sectionId }, data: { draftAnimationsEnabled: input.enabled === s.animationsEnabled ? null : input.enabled } });
      } else {
        if (!elementKeysOf(kind).includes(input.elementKey)) throw new ValidationError({ elementKey: [t.unknownElement] });
        await writeDraft(tx, kind, input.sectionId, input.elementKey, { enabled: input.enabled });
      }
      await audit(tx, {
        userId: user.id,
        action: 'DRAFT',
        entityType: 'Animation',
        entityId: input.sectionId,
        meta: { element: input.elementKey ?? SECTION_KEY, enabled: input.enabled },
      });
    });
    refresh();
    return ok({ sectionId: input.sectionId });
  } catch (error) {
    return fail(error);
  }
}
