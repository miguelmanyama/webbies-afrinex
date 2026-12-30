import type { PaletteKey, ThemeTokens } from '@/config/theme/default-theme';
import { contrastRatio, isHexColor, WCAG_AA } from '@/core/utils/contrast';
import { cmsRoutes } from '@/config/routes';
import type { CampaignTab } from './schema';

/** Règles pures des campagnes (testées). */

/** Statut calculé (US-140, US-241 CA3) : jamais stocké, toujours dérivé des dates et de l'interrupteur. */
export type CampaignStatus = 'DRAFT' | 'SCHEDULED' | 'ACTIVE' | 'ENDED';

export function campaignStatus(c: { enabled: boolean; startsAt: Date; endsAt: Date }, now = new Date()): CampaignStatus {
  if (c.endsAt.getTime() <= now.getTime()) return 'ENDED';
  if (!c.enabled) return 'DRAFT';
  if (c.startsAt.getTime() > now.getTime()) return 'SCHEDULED';
  return 'ACTIVE';
}

/** US-140 CA3 : période incohérente (fin ≤ début). */
export const isIncoherentPeriod = (c: { startsAt: Date; endsAt: Date }): boolean => c.endsAt.getTime() <= c.startsAt.getTime();

const tabStatus: Record<Exclude<CampaignTab, 'toutes'>, CampaignStatus> = { actives: 'ACTIVE', programmees: 'SCHEDULED', terminees: 'ENDED' };

export const matchesTab = (status: CampaignStatus, tab: CampaignTab): boolean => tab === 'toutes' || tabStatus[tab] === status;

export function tabCounts(statuses: CampaignStatus[]): Record<CampaignTab, number> {
  return {
    toutes: statuses.length,
    actives: statuses.filter((s) => s === 'ACTIVE').length,
    programmees: statuses.filter((s) => s === 'SCHEDULED').length,
    terminees: statuses.filter((s) => s === 'ENDED').length,
  };
}

/**
 * US-146 CA3 (R7) : l'accent appliqué au site sert de couleur de texte d'accent sur le fond ;
 * il doit atteindre le contraste AA. Un token absent ou invalide n'est jamais conforme.
 */
export function accentContrast(tokens: Pick<ThemeTokens, 'palette'>, token: PaletteKey): { ratio: number; ok: boolean } {
  const fg = tokens.palette[token];
  const bg = tokens.palette.background;
  if (!fg || !bg || !isHexColor(fg) || !isHexColor(bg)) return { ratio: 0, ok: false };
  const ratio = contrastRatio(fg, bg);
  return { ratio, ok: ratio >= WCAG_AA };
}

/** Résumé du contenu associé (« Badge sur Afrinex Stock », « Bandeau + 3 badges »). */
export function campaignSummary(c: { text: string | null; badges: Array<{ productName: string }> }): string {
  const n = c.badges.length;
  if (n === 1) return `Badge sur ${c.badges[0].productName}`;
  if (n > 1) return `${n} badges produits`;
  return c.text?.trim() || 'Sans badge';
}

/** URL de la liste (onglet) avec, éventuellement, le formulaire ouvert (`?campagne=id` ou `nouvelle`). */
export const campaignHref = (tab: CampaignTab, campagne?: string | null) => {
  const params = new URLSearchParams();
  if (tab !== 'toutes') params.set('onglet', tab);
  if (campagne) params.set('campagne', campagne);
  const qs = params.toString();
  return qs ? `${cmsRoutes.campaigns}?${qs}` : cmsRoutes.campaigns;
};
