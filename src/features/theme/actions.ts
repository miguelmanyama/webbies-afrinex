'use server';
import { refresh } from 'next/cache';
import { defaultTheme, logoSlots, type LogoSlot, type ThemeTokens } from '@/config/theme/default-theme';
import { fail, ok, type ActionResult } from '@/core/action-result';
import { Conflict, NotFound, ValidationError } from '@/core/errors';
import type { MediaType } from '@/generated/prisma/enums';
import type { Prisma } from '@/generated/prisma/client';
import { normalizeTokens } from '@/features/site/theme-style';
import { audit } from '@/server/audit';
import { assertCan } from '@/server/auth/guards';
import { db } from '@/server/db';
import { clearMediaUsage, syncMediaUsage } from '@/server/media/usage';
import { cdnUrl } from '@/server/storage/cdn';
import { themeCopy } from './copy';
import { findDraftTheme, iconUsageCounts } from './queries';
import { failingCount } from './rules';
import { themeDraftSchema, themeIdSchema } from './schema';

/**
 * Brouillon de thème (US-190 → US-194, R4) : rien n'est public avant publication, qui passe par
 * le flux commun (`publishOne` / `scheduleSelection` de `features/preview`, contraste revérifié — R7).
 */

/** Types de média acceptés par emplacement de logo (US-193 CA2). */
const logoTypes: Record<LogoSlot, MediaType[]> = {
  onDark: ['IMAGE', 'ICON'],
  onLight: ['IMAGE', 'ICON'],
  favicon: ['IMAGE', 'ICON'],
  animated: ['ANIMATION'],
};

export async function saveThemeDraft(raw: unknown): Promise<ActionResult<{ id: string; contrastFailures: number }>> {
  try {
    const { user } = await assertCan('theme');
    const input = themeDraftSchema.parse(raw);

    const [active, draft] = await Promise.all([db.theme.findFirst({ where: { isActive: true } }), findDraftTheme()]);
    const base = normalizeTokens(draft?.tokens ?? active?.tokens);

    // Médias : existants et du bon type (un identifiant forgé est refusé).
    const logoIds = Object.entries(input.logoMediaIds).filter((e): e is [LogoSlot, string] => typeof e[1] === 'string');
    const iconIds = input.icons.map((i) => i.mediaId);
    const rows = await db.media.findMany({ where: { id: { in: [...logoIds.map((e) => e[1]), ...iconIds] } }, select: { id: true, type: true, key: true } });
    const byId = new Map(rows.map((m) => [m.id, m]));
    for (const [slot, id] of logoIds) {
      const m = byId.get(id);
      if (!m || !logoTypes[slot].includes(m.type)) throw new ValidationError({ [`logoMediaIds.${slot}`]: ['Format de logo non accepté'] });
    }
    for (const id of iconIds) if (byId.get(id)?.type !== 'ICON') throw new ValidationError({ icons: ['Seules les icônes SVG importées sont acceptées'] });

    // US-194 CA3 : une icône utilisée par un contenu ne peut pas quitter le jeu.
    const removed = (base.icons ?? []).map((i) => i.mediaId).filter((id) => !iconIds.includes(id));
    const used = [...(await iconUsageCounts(removed)).entries()].filter(([, n]) => n > 0);
    if (used.length) throw new Conflict(themeCopy.iconInUse(used.reduce((s, [, n]) => s + n, 0)), { icons: used.map(([id]) => id) });

    const logo: ThemeTokens['logo'] = { ...defaultTheme.logo };
    for (const slot of logoSlots) {
      const id = input.logoMediaIds[slot];
      const m = id ? byId.get(id) : undefined;
      if (m) logo[slot] = cdnUrl(m.key);
    }
    const tokens: ThemeTokens = {
      ...base,
      palette: input.palette as ThemeTokens['palette'], // fond, texte et primaire garantis par le schéma
      fonts: input.fonts as ThemeTokens['fonts'],
      typeScale: input.typeScale,
      logo,
      logoMediaIds: Object.fromEntries(logoIds),
      icons: input.icons,
    };
    const failures = failingCount(tokens.palette);

    const id = await db.$transaction(async (tx) => {
      const json = tokens as unknown as Prisma.InputJsonValue;
      let themeId: string;
      if (draft) {
        // Un thème programmé dont le contraste échoue repasse en brouillon : le cron ne l'appliquera pas (R7).
        const unschedule = draft.status === 'SCHEDULED' && failures > 0 ? { status: 'DRAFT' as const, publishAt: null } : {};
        await tx.theme.update({ where: { id: draft.id }, data: { tokens: json, ...unschedule } });
        themeId = draft.id;
      } else {
        themeId = (await tx.theme.create({ data: { name: active?.name ?? 'Afrinex', tokens: json, status: 'DRAFT', isActive: false }, select: { id: true } })).id;
      }
      await syncMediaUsage(tx, 'Theme', themeId, [
        ...logoIds.map(([slot, mediaId]) => ({ field: `logo.${slot}`, mediaId })),
        ...iconIds.map((mediaId, i) => ({ field: `icons.${i}`, mediaId })),
      ]);
      await audit(tx, { userId: user.id, action: 'DRAFT', entityType: 'Theme', entityId: themeId, meta: { contrastFailures: failures } });
      return themeId;
    });
    refresh();
    return ok({ id, contrastFailures: failures });
  } catch (error) {
    return fail(error);
  }
}

/** Abandon du brouillon de thème : la ligne est supprimée, le thème en ligne est intact. */
export async function discardThemeDraft(raw: unknown): Promise<ActionResult> {
  try {
    const { user } = await assertCan('theme');
    const { id } = themeIdSchema.parse(raw);
    await db.$transaction(async (tx) => {
      const row = await tx.theme.findUnique({ where: { id }, select: { isActive: true, status: true } });
      if (!row || row.isActive || row.status === 'PUBLISHED') throw new NotFound(themeCopy.notFound);
      await clearMediaUsage(tx, 'Theme', id);
      await tx.theme.delete({ where: { id } });
      await audit(tx, { userId: user.id, action: 'DISCARD', entityType: 'Theme', entityId: id });
    });
    refresh();
    return ok();
  } catch (error) {
    return fail(error);
  }
}

/** Annule la programmation d'un thème (le brouillon est conservé). */
export async function unscheduleTheme(raw: unknown): Promise<ActionResult> {
  try {
    const { user } = await assertCan('theme');
    const { id } = themeIdSchema.parse(raw);
    await db.$transaction(async (tx) => {
      const res = await tx.theme.updateMany({ where: { id, status: 'SCHEDULED' }, data: { status: 'DRAFT', publishAt: null } });
      if (!res.count) throw new NotFound(themeCopy.notFound);
      await audit(tx, { userId: user.id, action: 'SCHEDULE', entityType: 'Theme', entityId: id, meta: { publishAt: null } });
    });
    refresh();
    return ok();
  } catch (error) {
    return fail(error);
  }
}
