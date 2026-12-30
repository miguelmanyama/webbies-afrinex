import 'server-only';
import type { MediaPickerItem } from '@/components/cms/AfxMediaPicker';
import { paletteLabels, type PaletteKey, type ThemeTokens } from '@/config/theme/default-theme';
import { formatRatio } from '@/core/utils/contrast';
import type { BadgeKind, CampaignFormat } from '@/generated/prisma/enums';
import { getPickerItems } from '@/features/media/queries';
import { normalizeTokens } from '@/features/site/theme-style';
import { db } from '@/server/db';
import { accentContrast, campaignStatus, campaignSummary, isIncoherentPeriod, matchesTab, tabCounts, type CampaignStatus } from './rules';
import { accentTokens, type CampaignTab } from './schema';

/** Lectures CMS des campagnes (US-140 → US-146). À appeler après `assertCanOrRedirect('campaigns')`. */

const productName = (data: unknown): string => {
  const name = data && typeof data === 'object' ? (data as { name?: unknown }).name : null;
  return typeof name === 'string' && name.trim() ? name.trim() : 'Produit sans nom';
};

export type CampaignRow = {
  id: string;
  name: string;
  summary: string;
  format: CampaignFormat;
  startsAt: string;
  endsAt: string;
  status: CampaignStatus;
  enabled: boolean;
  incoherent: boolean;
};

export async function listCampaigns(tab: CampaignTab, now = new Date()): Promise<{ rows: CampaignRow[]; counts: Record<CampaignTab, number> }> {
  const rows = await db.campaign.findMany({
    orderBy: [{ startsAt: 'desc' }, { id: 'asc' }],
    include: { badges: { select: { product: { select: { data: true, draftData: true } } } } },
  });
  const all = rows.map<CampaignRow>((c) => ({
    id: c.id,
    name: c.name,
    summary: campaignSummary({ text: c.text, badges: c.badges.map((b) => ({ productName: productName(b.product.data) })) }),
    format: c.format,
    startsAt: c.startsAt.toISOString(),
    endsAt: c.endsAt.toISOString(),
    status: campaignStatus(c, now),
    enabled: c.enabled,
    incoherent: isIncoherentPeriod(c),
  }));
  return { rows: all.filter((r) => matchesTab(r.status, tab)), counts: tabCounts(all.map((r) => r.status)) };
}

export type PaletteSwatch = { key: PaletteKey; label: string; value: string; contrastOk: boolean; ratioLabel: string };

/** Palette du thème actif (US-142 CA1) avec le contraste de chaque couleur sur le fond (US-146 CA3). */
export async function getActiveTokens(): Promise<ThemeTokens> {
  const theme = await db.theme.findFirst({ where: { isActive: true }, select: { tokens: true } });
  return normalizeTokens(theme?.tokens);
}

export function paletteSwatches(tokens: ThemeTokens): PaletteSwatch[] {
  return accentTokens.flatMap((key) => {
    const value = tokens.palette[key];
    if (!value) return [];
    const { ok, ratio } = accentContrast(tokens, key);
    return [{ key, label: paletteLabels[key], value, contrastOk: ok, ratioLabel: formatRatio(ratio) }];
  });
}

export type BadgeProduct = { id: string; name: string };

/** Produits proposés pour les badges (US-143 CA1) : publiés, plus ceux déjà badgés par la campagne. */
export async function listBadgeProducts(include: string[] = []): Promise<BadgeProduct[]> {
  const rows = await db.product.findMany({
    where: { OR: [{ status: 'PUBLISHED' }, { id: { in: include } }] },
    orderBy: { position: 'asc' },
    select: { id: true, data: true },
  });
  return rows.map((p) => ({ id: p.id, name: productName(p.data) }));
}

export type CampaignFormValues = {
  id: string | null;
  name: string;
  format: CampaignFormat;
  text: string;
  link: string;
  mediaId: string | null;
  accentToken: PaletteKey;
  themeAccent: boolean;
  startsAt: string | null;
  endsAt: string | null;
  enabled: boolean;
  badges: Array<{ productId: string; kind: BadgeKind }>;
  status: CampaignStatus | null;
};

export const emptyCampaign: CampaignFormValues = {
  id: null,
  name: '',
  format: 'BANNER',
  text: '',
  link: '',
  mediaId: null,
  accentToken: 'accent',
  themeAccent: false,
  startsAt: null,
  endsAt: null,
  enabled: false,
  badges: [],
  status: null,
};

export async function getCampaignForm(id: string, now = new Date()): Promise<{ values: CampaignFormValues; media: MediaPickerItem | null } | null> {
  const c = await db.campaign.findUnique({ where: { id }, include: { badges: { select: { productId: true, kind: true } } } });
  if (!c) return null;
  const media = c.mediaId ? ((await getPickerItems([c.mediaId]))[c.mediaId] ?? null) : null;
  const token = (accentTokens as readonly string[]).includes(c.accentToken) ? (c.accentToken as PaletteKey) : 'accent';
  return {
    media,
    values: {
      id: c.id,
      name: c.name,
      format: c.format,
      text: c.text ?? '',
      link: c.link ?? '',
      mediaId: c.mediaId,
      accentToken: token,
      themeAccent: c.themeAccent,
      startsAt: c.startsAt.toISOString(),
      endsAt: c.endsAt.toISOString(),
      enabled: c.enabled,
      badges: c.badges,
      status: campaignStatus(c, now),
    },
  };
}

export type ProductBadgeInfo = { campaignId: string; campaignName: string; kind: BadgeKind; endsAt: string };

/**
 * Badge de campagne de chaque produit (US-091 CA3, US-143 CA4) : campagnes non terminées,
 * la plus récente l'emporte (même règle que le site public).
 */
export async function getProductBadges(productIds: string[], now = new Date()): Promise<Record<string, ProductBadgeInfo>> {
  if (!productIds.length) return {};
  const rows = await db.campaignBadge.findMany({
    where: { productId: { in: productIds }, campaign: { endsAt: { gt: now } } },
    orderBy: { campaign: { startsAt: 'desc' } },
    select: { productId: true, kind: true, campaign: { select: { id: true, name: true, endsAt: true } } },
  });
  const out: Record<string, ProductBadgeInfo> = {};
  for (const r of rows) {
    out[r.productId] ??= { campaignId: r.campaign.id, campaignName: r.campaign.name, kind: r.kind, endsAt: r.campaign.endsAt.toISOString() };
  }
  return out;
}
