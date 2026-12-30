import 'server-only';
import type { MediaPickerItem } from '@/components/cms/AfxMediaPicker';
import { defaultTheme, logoSlots, type LogoSlot, type ThemeTokens } from '@/config/theme/default-theme';
import { getPickerItems } from '@/features/media/queries';
import { normalizeTokens } from '@/features/site/theme-style';
import { db } from '@/server/db';
import { cdnUrl } from '@/server/storage/cdn';
import type { ThemeDraftInput } from './schema';

/**
 * Lectures de l'éditeur de thème. Le brouillon est une ligne `Theme` non active et non publiée
 * (au plus une à la fois) ; à défaut, l'éditeur part du thème actif.
 */
export type IconUsage = { mediaId: string; count: number };

export type ThemeEditorData = {
  draft: { id: string; status: 'DRAFT' | 'SCHEDULED'; publishAt: string | null; updatedAt: string } | null;
  activeName: string;
  values: ThemeDraftInput;
  /** Logos affichés (URL), par emplacement. */
  logoUrls: Record<LogoSlot, string | null>;
  media: Record<string, MediaPickerItem>;
  /** Icônes importées et nombre de contenus qui les utilisent (US-194 CA3). */
  icons: Array<{ mediaId: string; name: string; url: string | null; usage: number }>;
};

export const findDraftTheme = () =>
  db.theme.findFirst({ where: { isActive: false, status: { not: 'PUBLISHED' } }, orderBy: { updatedAt: 'desc' } });

/** Usages d'icônes hors thème (produits, arguments…). */
export async function iconUsageCounts(mediaIds: string[]): Promise<Map<string, number>> {
  if (!mediaIds.length) return new Map();
  const rows = await db.mediaUsage.groupBy({
    by: ['mediaId'],
    where: { mediaId: { in: mediaIds }, entityType: { not: 'Theme' } },
    _count: { _all: true },
  });
  return new Map(rows.map((r) => [r.mediaId, r._count._all]));
}

export function toDraftValues(tokens: ThemeTokens): ThemeDraftInput {
  return {
    palette: tokens.palette,
    fonts: tokens.fonts,
    typeScale: tokens.typeScale,
    logoMediaIds: tokens.logoMediaIds ?? {},
    icons: tokens.icons ?? [],
  };
}

export async function getThemeEditor(): Promise<ThemeEditorData> {
  const [active, draft] = await Promise.all([db.theme.findFirst({ where: { isActive: true } }), findDraftTheme()]);
  const tokens = normalizeTokens(draft?.tokens ?? active?.tokens);
  const values = toDraftValues(tokens);
  const iconIds = values.icons.map((i) => i.mediaId);
  const [media, usage, iconRows] = await Promise.all([
    getPickerItems([...Object.values(values.logoMediaIds), ...iconIds]),
    iconUsageCounts(iconIds),
    iconIds.length ? db.media.findMany({ where: { id: { in: iconIds } }, select: { id: true, key: true } }) : Promise.resolve([]),
  ]);
  const keyOf = new Map(iconRows.map((m) => [m.id, m.key]));
  const logoUrls = Object.fromEntries(
    logoSlots.map((slot) => [slot, slot === 'favicon' || slot === 'animated' ? (tokens.logo[slot] ?? null) : tokens.logo[slot]]),
  ) as Record<LogoSlot, string | null>;

  return {
    draft: draft
      ? {
          id: draft.id,
          status: draft.status === 'SCHEDULED' ? 'SCHEDULED' : 'DRAFT',
          publishAt: draft.publishAt?.toISOString() ?? null,
          updatedAt: draft.updatedAt.toISOString(),
        }
      : null,
    activeName: active?.name ?? 'Afrinex',
    values,
    logoUrls,
    media,
    icons: values.icons.map((i) => {
      const key = keyOf.get(i.mediaId);
      return { ...i, url: key ? cdnUrl(key) : null, usage: usage.get(i.mediaId) ?? 0 };
    }),
  };
}

/** Icônes importées du thème actif, proposées par les sélecteurs d'icônes des contenus (US-194). */
export async function getCustomIcons(): Promise<Array<{ value: string; name: string; url: string }>> {
  const active = await db.theme.findFirst({ where: { isActive: true }, select: { tokens: true } });
  const icons = normalizeTokens(active?.tokens).icons ?? [];
  if (!icons.length) return [];
  const rows = await db.media.findMany({ where: { id: { in: icons.map((i) => i.mediaId) }, type: 'ICON' }, select: { id: true, key: true } });
  const keyOf = new Map(rows.map((m) => [m.id, m.key]));
  return icons.flatMap((i) => {
    const key = keyOf.get(i.mediaId);
    return key ? [{ value: `media:${i.mediaId}`, name: i.name, url: cdnUrl(key) }] : [];
  });
}

export const defaultLogoUrls: Record<LogoSlot, string | null> = {
  onDark: defaultTheme.logo.onDark,
  onLight: defaultTheme.logo.onLight,
  favicon: null,
  animated: null,
};
