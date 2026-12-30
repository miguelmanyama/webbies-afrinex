import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { draftMode } from 'next/headers';
import { cacheTags } from '@/config/routes';
import { site } from '@/config/site';
import type { PaletteKey, ThemeTokens } from '@/config/theme/default-theme';
import type { BadgeKind, CampaignFormat, PreviewMode, SectionKind } from '@/generated/prisma/enums';
import { db } from '@/server/db';
import { resolveMedia, type MediaMap } from './media';
import { resolveSectionMotion, type AnimationRow, type SectionMotion } from './motion/resolve';
import { sceneDataSchema, type SceneData } from './three/schema';
import { parseIconRef } from './icons';
import { productDataSchema, projectDataSchema, sectionSchemas, seoSchema, type ProductData, type ProjectData, type SectionData } from './schema';
import { isPaletteKey, normalizeTokens, themeCssVars } from './theme-style';

/**
 * Lectures du site public, mises en cache (`'use cache'` + tag `site`) :
 * une publication appelle `updateTag('site')`, la tâche planifiée `revalidateTag('site', 'max')`,
 * et `cacheLife('minutes')` sert de filet si le cron tarde (début / fin de campagne).
 * En prévisualisation (Draft Mode), les fonctions sont réexécutées à chaque requête et lisent
 * les brouillons (`draftData ?? data`).
 */

// ── Types publics ────────────────────────────────────────────────────

/** Scène 3D d'un chapitre (identifiants de médias ; URLs résolues dans `media`). */
export type SiteSceneRef = Omit<SceneData, 'modelMediaId' | 'fallbackMediaId'> & { id: string; modelMediaId: string; fallbackMediaId: string };

export type SiteSection = {
  [K in SectionKind]: {
    id: string;
    kind: K;
    animationsEnabled: boolean;
    data: SectionData<K>;
    /** Réglages d'animation résolus et bornés (US-171 CA3, R10). */
    motion: SectionMotion;
    scene: SiteSceneRef | null;
  };
}[SectionKind];

/** Icône importée résolue (US-194, US-178) : SVG teinté ou animation Lottie. */
export type SiteIconUrls = { iconSvgUrl: string | null; iconLottieUrl: string | null };
export type SiteProduct = { id: string; data: ProductData; badge: BadgeKind | null } & SiteIconUrls;
export type SiteProject = { id: string; data: ProjectData; previewMode: PreviewMode; fallbackMediaId: string };
export type SitePartner = { id: string; name: string; url: string | null; logoId: string };
export type SiteReason = { id: string; icon: string; title: string; text: string } & SiteIconUrls;
export type SiteCampaign = {
  id: string;
  name: string;
  format: CampaignFormat;
  text: string | null;
  link: string | null;
  mediaId: string | null;
  accentToken: PaletteKey;
  endsAt: string; // ISO (sérialisable)
  /** Badge du produit vedette de la campagne, pour l'encart (« Promo »). */
  badge: BadgeKind | null;
};
export type SiteSettings = {
  contactEmail: string;
  phone: string;
  whatsapp: string | null;
  address: string;
  seo: { title: string; description: string; ogImageId: string | null };
};
export type SiteTheme = { tokens: ThemeTokens; cssVars: Record<string, string> };

export type PublishedSite = {
  preview: boolean;
  settings: SiteSettings;
  theme: SiteTheme;
  sections: SiteSection[];
  products: SiteProduct[];
  projects: SiteProject[];
  partners: SitePartner[];
  reasons: SiteReason[];
  campaign: SiteCampaign | null;
  media: MediaMap;
  /**
   * Prévisualisation uniquement (US-131 CA2) : sections ayant un brouillon, et collections ayant un
   * élément modifié, ajouté, à supprimer ou un ordre en brouillon. Toujours vide pour le public.
   */
  pending: { sections: string[]; collections: { products: boolean; projects: boolean; partners: boolean; reasons: boolean } };
};

const noPending: PublishedSite['pending'] = { sections: [], collections: { products: false, projects: false, partners: false, reasons: false } };

/** Ordre affiché : position publiée, ou ordre en brouillon en prévisualisation (US-093 CA4). */
function byPosition<T extends { position: number; draftPosition?: number | null }>(rows: T[], preview: boolean): T[] {
  if (!preview) return rows;
  return [...rows].sort((a, b) => (a.draftPosition ?? a.position) - (b.draftPosition ?? b.position) || a.position - b.position);
}

const draftObj = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const draftStr = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);

const noIconUrls: SiteIconUrls = { iconSvgUrl: null, iconLottieUrl: null };

function iconUrls(icon: string, media: MediaMap): SiteIconUrls {
  const ref = parseIconRef(icon);
  const asset = ref.kind === 'media' ? media[ref.mediaId] : undefined;
  if (!asset) return noIconUrls;
  return { iconSvgUrl: asset.type === 'ICON' ? asset.url : null, iconLottieUrl: asset.type === 'ANIMATION' ? asset.url : null };
}

// ── Validation ───────────────────────────────────────────────────────

/** Valide le JSON d'une section selon son type ; une section invalide est écartée (et journalisée), jamais rendue cassée. */
export function parseSection(row: {
  id: string;
  kind: SectionKind;
  animationsEnabled: boolean;
  data: unknown;
  animations?: AnimationRow[];
  scene?: SiteSceneRef | null;
}): SiteSection | null {
  const result = sectionSchemas[row.kind].safeParse(row.data);
  if (!result.success) {
    console.error(`[site] section ${row.id} (${row.kind}) ignorée : contenu invalide`, result.error.issues);
    return null;
  }
  return {
    id: row.id,
    kind: row.kind,
    animationsEnabled: row.animationsEnabled,
    data: result.data,
    motion: resolveSectionMotion(row.kind, row.animationsEnabled, row.animations ?? []),
    scene: row.kind === 'CHAPTER' ? (row.scene ?? null) : null,
  } as SiteSection;
}

type AnimationColumns = AnimationRow & { draft: unknown };
type SceneColumns = {
  id: string;
  status: string;
  modelMediaId: string | null;
  fallbackMediaId: string | null;
  lighting: string;
  cameras: unknown;
  followPointer: boolean;
  deviceTilt: boolean;
  draftData: unknown;
};

/** Réglage d'animation lu : brouillon en prévisualisation (US-201 CA3), publié sinon. */
export function pickAnimation(a: AnimationColumns, preview: boolean): AnimationRow {
  const d = preview ? draftObj(a.draft) : null;
  if (!d) return { elementKey: a.elementKey, preset: a.preset, params: a.params, enabled: a.enabled };
  return {
    elementKey: a.elementKey,
    preset: typeof d.preset === 'string' ? d.preset : a.preset,
    params: d.params ?? a.params,
    enabled: typeof d.enabled === 'boolean' ? d.enabled : a.enabled,
  };
}

/** Scène lue (R12 : jamais sans modèle ni rendu de secours) ; brouillon en prévisualisation. */
export function pickScene(row: SceneColumns | null, preview: boolean): SiteSceneRef | null {
  if (!row) return null;
  const source = preview && row.draftData != null ? row.draftData : row.status === 'PUBLISHED' ? row : null;
  const parsed = source ? sceneDataSchema.safeParse(source) : null;
  if (!parsed?.success) return null;
  const { modelMediaId, fallbackMediaId, ...rest } = parsed.data;
  return modelMediaId && fallbackMediaId ? { id: row.id, modelMediaId, fallbackMediaId, ...rest } : null;
}

const fallbackSettings: SiteSettings = {
  contactEmail: `contact@${site.domain}`,
  phone: '',
  whatsapp: null,
  address: '',
  seo: { title: site.defaultTitle, description: site.defaultDescription, ogImageId: null },
};

function toSettings(row: { contactEmail: string; phone: string; whatsapp: string | null; address: string; seo: unknown } | null): SiteSettings {
  if (!row) return fallbackSettings;
  const seo = seoSchema.safeParse(row.seo);
  return {
    contactEmail: row.contactEmail,
    phone: row.phone,
    whatsapp: row.whatsapp,
    address: row.address,
    seo: {
      title: (seo.success && seo.data.title) || site.defaultTitle,
      description: (seo.success && seo.data.description) || site.defaultDescription,
      ogImageId: seo.success ? seo.data.ogImageId : null,
    },
  };
}

/** Une base indisponible ne doit pas casser le développement local ; en production l'erreur remonte. */
function onReadError(scope: string, error: unknown): void {
  // Au build (image Docker, aucune base joignable), le prérendu reçoit le repli ; le cache `minutes`
  // le remplace par les vraies données dès l'exécution. En production, l'erreur remonte pour ne
  // jamais mettre en cache un repli.
  const building = process.env.NEXT_PHASE === 'phase-production-build';
  if (!building) console.error(`[site] lecture ${scope} impossible`, error);
  if (process.env.NODE_ENV === 'production' && !building) throw error;
}

// ── Campagne active (R5) ─────────────────────────────────────────────

const activeCampaignWhere = (now: Date) => ({ enabled: true, startsAt: { lte: now }, endsAt: { gt: now } });

// ── Thème ────────────────────────────────────────────────────────────

/** Thème actif + accent de campagne (US-036, US-146). Lu par le layout racine et la coque CMS. */
export async function getSiteTheme(): Promise<SiteTheme> {
  'use cache';
  cacheTag(cacheTags.site, cacheTags.theme);
  cacheLife('minutes');
  try {
    const now = new Date();
    // US-195 CA3 : en prévisualisation, le thème en préparation (brouillon ou programmé) remplace l'actif.
    const { isEnabled: preview } = await draftMode();
    const draftTheme = preview
      ? await db.theme.findFirst({ where: { isActive: false, status: { not: 'PUBLISHED' } }, orderBy: { updatedAt: 'desc' }, select: { tokens: true } })
      : null;
    const [theme, accentCampaign] = await Promise.all([
      draftTheme ?? db.theme.findFirst({ where: { isActive: true }, select: { tokens: true } }),
      db.campaign.findFirst({
        where: { ...activeCampaignWhere(now), themeAccent: true },
        orderBy: { startsAt: 'desc' },
        select: { accentToken: true },
      }),
    ]);
    const tokens = normalizeTokens(theme?.tokens);
    const accent = isPaletteKey(accentCampaign?.accentToken) ? accentCampaign.accentToken : null;
    return { tokens, cssVars: themeCssVars(tokens, accent) };
  } catch (error) {
    onReadError('du thème', error);
    const tokens = normalizeTokens(null);
    return { tokens, cssVars: themeCssVars(tokens) };
  }
}

// ── Réglages (métadonnées, Open Graph) ───────────────────────────────

export async function getSiteSettings(): Promise<SiteSettings & { ogImageUrl: string | null }> {
  'use cache';
  cacheTag(cacheTags.site);
  cacheLife('minutes');
  try {
    const row = await db.siteSettings.findUnique({ where: { id: 1 } });
    const settings = toSettings(row);
    const media = settings.seo.ogImageId ? await resolveMedia(db, { ogImageId: settings.seo.ogImageId }) : {};
    return { ...settings, ogImageUrl: settings.seo.ogImageId ? (media[settings.seo.ogImageId]?.url ?? null) : null };
  } catch (error) {
    onReadError('des réglages', error);
    return { ...fallbackSettings, ogImageUrl: null };
  }
}

// ── Site complet ─────────────────────────────────────────────────────

export async function getPublishedSite(): Promise<PublishedSite> {
  'use cache';
  cacheTag(cacheTags.site, cacheTags.campaigns);
  cacheLife('minutes');
  const { isEnabled: preview } = await draftMode();
  const theme = await getSiteTheme();

  try {
    const now = new Date();
    // R4 : seul le publié est visible ; en prévisualisation, tout ce qui n'est pas retiré, brouillon compris,
    // sauf les éléments dont la suppression est demandée (ils disparaîtront à la publication).
    const status = preview ? undefined : ('PUBLISHED' as const);
    const collectionWhere = preview ? { pendingDelete: false } : { status: 'PUBLISHED' as const };
    const [sectionRows, productRows, projectRows, partnerRows, reasonRows, campaignRows, settingsRow] = await Promise.all([
      db.section.findMany({
        // R17 : une section masquée n'est jamais rendue ; US-045 CA4 : retrait programmé respecté même si le cron tarde.
        // En prévisualisation, la visibilité en brouillon du constructeur est appliquée plus bas (US-220 CA3).
        where: { ...(preview ? {} : { visible: true }), status, OR: [{ unpublishAt: null }, { unpublishAt: { gt: now } }] },
        orderBy: { position: 'asc' },
        select: {
          id: true,
          kind: true,
          status: true,
          position: true,
          visible: true,
          draftPosition: true,
          draftVisible: true,
          animationsEnabled: true,
          draftAnimationsEnabled: true,
          data: true,
          draftData: true,
          animations: { select: { elementKey: true, preset: true, params: true, enabled: true, draft: true } },
          scene: {
            select: {
              id: true,
              status: true,
              modelMediaId: true,
              fallbackMediaId: true,
              lighting: true,
              cameras: true,
              followPointer: true,
              deviceTilt: true,
              draftData: true,
            },
          },
        },
      }),
      db.product.findMany({
        where: collectionWhere,
        orderBy: { position: 'asc' },
        select: { id: true, status: true, position: true, draftPosition: true, data: true, draftData: true },
      }),
      db.project.findMany({
        where: collectionWhere,
        orderBy: { position: 'asc' },
        select: { id: true, status: true, position: true, draftPosition: true, data: true, draftData: true, previewMode: true, fallbackMediaId: true },
      }),
      db.partner.findMany({
        where: collectionWhere,
        orderBy: { position: 'asc' },
        select: { id: true, status: true, position: true, draftPosition: true, name: true, url: true, logoId: true, draftData: true },
      }),
      db.reason.findMany({
        where: collectionWhere,
        orderBy: { position: 'asc' },
        select: { id: true, status: true, position: true, draftPosition: true, icon: true, title: true, text: true, draftData: true },
      }),
      db.campaign.findMany({
        // Prévisualisation (US-141 CA4) : la campagne en préparation la plus récente, même inactive ou à venir.
        where: preview ? { endsAt: { gt: now } } : activeCampaignWhere(now),
        orderBy: preview ? { updatedAt: 'desc' } : { startsAt: 'desc' },
        include: { badges: { select: { productId: true, kind: true } } },
      }),
      db.siteSettings.findUnique({ where: { id: 1 } }),
    ]);

    const pick = <T extends { data: unknown; draftData: unknown }>(row: T) => (preview && row.draftData != null ? row.draftData : row.data);
    const isPending = (row: { status: string; draftData: unknown; draftPosition?: number | null }) =>
      preview && (row.draftData != null || row.status !== 'PUBLISHED' || (row.draftPosition ?? null) !== null);
    // Section : contenu, mise en page (constructeur), animations ou scène en brouillon.
    const isSectionPending = (r: (typeof sectionRows)[number]) =>
      isPending(r) ||
      (preview &&
        (r.draftVisible !== null ||
          r.draftAnimationsEnabled !== null ||
          r.animations.some((a) => a.draft != null) ||
          (r.scene !== null && (r.scene.draftData != null || r.scene.status !== 'PUBLISHED'))));

    const sections = byPosition(sectionRows, preview)
      .filter((r) => (preview ? (r.draftVisible ?? r.visible) : true))
      .map((r) =>
        parseSection({
          id: r.id,
          kind: r.kind,
          animationsEnabled: preview ? (r.draftAnimationsEnabled ?? r.animationsEnabled) : r.animationsEnabled,
          data: pick(r),
          animations: r.animations.map((a) => pickAnimation(a, preview)),
          scene: pickScene(r.scene, preview),
        }),
      )
      .filter((s): s is SiteSection => s !== null);

    // R5 : badges des campagnes actives uniquement ; le plus récent l'emporte.
    const badgeOf = new Map<string, BadgeKind>();
    for (const c of campaignRows) for (const b of c.badges) if (!badgeOf.has(b.productId)) badgeOf.set(b.productId, b.kind);

    const products = byPosition(productRows, preview).flatMap((r) => {
      const parsed = productDataSchema.safeParse(pick(r));
      return parsed.success ? [{ id: r.id, data: parsed.data, badge: badgeOf.get(r.id) ?? null, ...noIconUrls }] : [];
    });

    const projects = byPosition(projectRows, preview).flatMap((r) => {
      // Le brouillon d'un projet porte aussi son aperçu de secours et son mode d'aperçu.
      const draft = preview ? draftObj(r.draftData) : null;
      const fallbackMediaId = draft ? (draftStr(draft.fallbackMediaId) ?? null) : r.fallbackMediaId;
      const previewMode = draft?.previewMode === 'LIVE' || draft?.previewMode === 'FALLBACK' ? draft.previewMode : r.previewMode;
      const parsed = projectDataSchema.safeParse(pick(r));
      // R15 : un projet sans aperçu de secours n'est jamais affiché.
      return parsed.success && fallbackMediaId ? [{ id: r.id, data: parsed.data, previewMode, fallbackMediaId }] : [];
    });

    const partners: SitePartner[] = byPosition(partnerRows, preview).map((r) => {
      const d = preview ? draftObj(r.draftData) : null;
      return {
        id: r.id,
        name: draftStr(d?.name) ?? r.name,
        url: d ? (draftStr(d.url) ?? null) : r.url,
        logoId: draftStr(d?.logoId) ?? r.logoId,
      };
    });

    const reasons: SiteReason[] = byPosition(reasonRows, preview)
      .map((r) => {
        const d = preview ? draftObj(r.draftData) : null;
        return { id: r.id, icon: draftStr(d?.icon) ?? r.icon, title: draftStr(d?.title) ?? r.title, text: draftStr(d?.text) ?? r.text, ...noIconUrls };
      })
      .slice(0, 6); // US-042 : 6 au plus (garanti aussi côté CMS)

    // US-044 CA4 : une seule campagne affichée à la fois (la plus récente).
    const c = campaignRows.find((x) => x.format !== 'NONE') ?? null;
    const campaign: SiteCampaign | null = c
      ? {
          id: c.id,
          name: c.name,
          format: c.format,
          text: c.text,
          link: c.link,
          mediaId: c.mediaId,
          accentToken: isPaletteKey(c.accentToken) ? c.accentToken : 'accent',
          endsAt: c.endsAt.toISOString(),
          badge: c.badges[0]?.kind ?? null,
        }
      : null;

    const settings = toSettings(settingsRow);
    const media = await resolveMedia(
      db,
      sections.map((s) => s.data),
      sections.map((s) => (s.scene ? { modelMediaId: s.scene.modelMediaId, fallbackMediaId: s.scene.fallbackMediaId } : null)),
      products.map((p) => p.data),
      projects.map((p) => ({ fallbackMediaId: p.fallbackMediaId })),
      partners.map((p) => ({ logoId: p.logoId })),
      reasons.map((r) => ({ icon: r.icon })),
      campaign ? { mediaId: campaign.mediaId } : null,
    );

    for (const p of products) Object.assign(p, iconUrls(p.data.icon, media));
    for (const r of reasons) Object.assign(r, iconUrls(r.icon, media));

    const pending: PublishedSite['pending'] = preview
      ? {
          sections: sectionRows.filter(isSectionPending).map((r) => r.id),
          collections: {
            products: productRows.some(isPending),
            projects: projectRows.some(isPending),
            partners: partnerRows.some(isPending),
            reasons: reasonRows.some(isPending),
          },
        }
      : noPending;

    return { preview, settings, theme, sections, products, projects, partners, reasons, campaign, media, pending };
  } catch (error) {
    onReadError('du site', error);
    return {
      preview,
      settings: fallbackSettings,
      theme,
      sections: [],
      products: [],
      projects: [],
      partners: [],
      reasons: [],
      campaign: null,
      media: {},
      pending: noPending,
    };
  }
}
