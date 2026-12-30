import 'server-only';
import type { MediaPickerItem } from '@/components/cms/AfxMediaPicker';
import { mediaServedBudget } from '@/config/budgets';
import { cmsRoutes } from '@/config/routes';
import { sectionKindLabels } from '@/config/site';
import type { Prisma } from '@/generated/prisma/client';
import type { MediaType, SectionKind } from '@/generated/prisma/enums';
import { db } from '@/server/db';
import { cdnUrl } from '@/server/storage/cdn';
import { isOverMediaBudget, listVariants, servedMediaBytes } from './rules';
import { MEDIA_PAGE_SIZE, mediaTypes, type MediaFilters } from './schema';

/** Lectures CMS de la médiathèque (US-123, US-124, US-127). À appeler après le contrôle d'accès. */

export type MediaCard = {
  id: string;
  type: MediaType;
  name: string;
  alt: string;
  bytes: number;
  width: number | null;
  height: number | null;
  durationMs: number | null;
  thumbUrl: string | null;
  createdAt: string;
  usageCount: number;
  overBudget: boolean;
};

export type MediaUsageRef = { label: string; href: string | null };

export type MediaDetail = MediaCard & {
  url: string;
  mime: string;
  posterUrl: string | null;
  uploadedBy: string | null;
  servedBytes: number;
  budgetBytes: number;
  variants: Array<{ name: string; bytes: number }>;
  meta: { triangles: number; textures: number } | null;
  usages: MediaUsageRef[];
};

const cardSelect = {
  id: true,
  type: true,
  name: true,
  alt: true,
  key: true,
  mime: true,
  bytes: true,
  width: true,
  height: true,
  durationMs: true,
  posterKey: true,
  variants: true,
  createdAt: true,
  _count: { select: { usages: true } },
} as const satisfies Prisma.MediaSelect;

type CardRow = Prisma.MediaGetPayload<{ select: typeof cardSelect }>;

/** Vignette : original d'image (le loader en dérive la variante WebP), poster de vidéo, SVG d'icône. */
function thumbOf(m: { type: MediaType; key: string; posterKey: string | null }): string | null {
  if (m.type === 'IMAGE' || m.type === 'ICON') return cdnUrl(m.key);
  if (m.type === 'VIDEO' && m.posterKey) return cdnUrl(m.posterKey);
  return null;
}

function toCard(m: CardRow): MediaCard {
  return {
    id: m.id,
    type: m.type,
    name: m.name,
    alt: m.alt,
    bytes: m.bytes,
    width: m.width,
    height: m.height,
    durationMs: m.durationMs,
    thumbUrl: thumbOf(m),
    createdAt: m.createdAt.toISOString(),
    usageCount: m._count.usages,
    overBudget: isOverMediaBudget(m),
  };
}

function searchWhere(q?: string): Prisma.MediaWhereInput {
  if (!q) return {};
  return { OR: [{ name: { contains: q, mode: 'insensitive' } }, { alt: { contains: q, mode: 'insensitive' } }] };
}

export type MediaPage = {
  items: MediaCard[];
  total: number;
  page: number;
  pageCount: number;
  /** US-123 CA1 : nombre de médias par type (recherche appliquée). */
  counts: Record<MediaType | 'ALL', number>;
};

export async function listMedia(filters: MediaFilters): Promise<MediaPage> {
  const search = searchWhere(filters.q);
  const where: Prisma.MediaWhereInput = { ...search, ...(filters.type ? { type: filters.type } : {}) };
  const [grouped, total] = await Promise.all([
    db.media.groupBy({ by: ['type'], where: search, _count: { _all: true } }),
    db.media.count({ where }),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / MEDIA_PAGE_SIZE));
  const page = Math.min(filters.page, pageCount);
  const rows = await db.media.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: (page - 1) * MEDIA_PAGE_SIZE,
    take: MEDIA_PAGE_SIZE,
    select: cardSelect,
  });

  const counts = Object.fromEntries([['ALL', 0], ...mediaTypes.map((t) => [t, 0])]) as MediaPage['counts'];
  for (const g of grouped) {
    counts[g.type] = g._count._all;
    counts.ALL += g._count._all;
  }
  return { items: rows.map(toCard), total, page, pageCount, counts };
}

// ── « Utilisé dans » (US-124 CA2) ────────────────────────────────────

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const fieldOf = (data: unknown, ...keys: string[]) => {
  const o = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
  for (const k of keys) {
    const v = str(o[k]);
    if (v) return v.replace(/\*/g, '');
  }
  return null;
};

/** Nomme chaque bloc qui référence le média, avec un lien vers son éditeur. */
export async function describeUsages(usages: Array<{ entityType: string; entityId: string; field: string }>): Promise<MediaUsageRef[]> {
  const idsOf = (type: string) => [...new Set(usages.filter((u) => u.entityType === type).map((u) => u.entityId))];
  const [sections, products, projects, partners, campaigns, scenes] = await Promise.all([
    db.section.findMany({ where: { id: { in: idsOf('Section') } }, select: { id: true, kind: true, data: true, draftData: true } }),
    db.product.findMany({ where: { id: { in: idsOf('Product') } }, select: { id: true, data: true, draftData: true } }),
    db.project.findMany({ where: { id: { in: idsOf('Project') } }, select: { id: true, data: true, draftData: true } }),
    db.partner.findMany({ where: { id: { in: idsOf('Partner') } }, select: { id: true, name: true } }),
    db.campaign.findMany({ where: { id: { in: idsOf('Campaign') } }, select: { id: true, name: true } }),
    db.scene3D.findMany({ where: { id: { in: idsOf('Scene3D') } }, select: { id: true, section: { select: { data: true } } } }),
  ]);
  const by = <T extends { id: string }>(rows: T[]) => new Map(rows.map((r) => [r.id, r]));
  const s = by(sections);
  const p = by(products);
  const pr = by(projects);
  const pa = by(partners);
  const c = by(campaigns);
  const sc = by(scenes);

  const seen = new Set<string>();
  const out: MediaUsageRef[] = [];
  for (const u of usages) {
    const id = `${u.entityType}:${u.entityId}`;
    if (seen.has(id)) continue;
    seen.add(id);
    switch (u.entityType) {
      case 'Section': {
        const row = s.get(u.entityId);
        const kind = sectionKindLabels[(row?.kind ?? 'TEXT_MEDIA') as SectionKind];
        const name = row ? fieldOf(row.draftData ?? row.data, 'label', 'title', 'eyebrow') : null;
        out.push({ label: name ? `${kind} · ${name}` : kind, href: cmsRoutes.section(u.entityId) });
        break;
      }
      case 'Product': {
        const row = p.get(u.entityId);
        out.push({ label: `Produit · ${(row && fieldOf(row.draftData ?? row.data, 'name')) ?? 'sans nom'}`, href: `${cmsRoutes.products}?produit=${u.entityId}` });
        break;
      }
      case 'Project': {
        const row = pr.get(u.entityId);
        out.push({ label: `Projet · ${(row && fieldOf(row.draftData ?? row.data, 'title')) ?? 'sans titre'}`, href: `${cmsRoutes.projects}?projet=${u.entityId}` });
        break;
      }
      case 'Partner':
        out.push({ label: `Partenaire · ${pa.get(u.entityId)?.name ?? 'sans nom'}`, href: cmsRoutes.partners });
        break;
      case 'Campaign':
        out.push({ label: `Campagne · ${c.get(u.entityId)?.name ?? 'sans nom'}`, href: `${cmsRoutes.campaigns}?campagne=${u.entityId}` });
        break;
      case 'Scene3D': {
        const label = fieldOf(sc.get(u.entityId)?.section.data, 'label', 'title');
        out.push({ label: `Scène 3D${label ? ` · ${label}` : ''}`, href: cmsRoutes.scenes });
        break;
      }
      case 'SiteSettings':
        out.push({ label: 'Réglages · image de partage', href: null });
        break;
      default:
        out.push({ label: u.entityType, href: null });
    }
  }
  return out;
}

export async function getMediaDetail(id: string): Promise<MediaDetail | null> {
  const m = await db.media.findUnique({ where: { id }, select: { ...cardSelect, meta: true, uploadedById: true, usages: true } });
  if (!m) return null;
  const [uploader, usages] = await Promise.all([
    db.user.findUnique({ where: { id: m.uploadedById }, select: { name: true } }),
    describeUsages(m.usages),
  ]);
  const meta = m.meta as { triangles?: unknown; textures?: unknown } | null;
  return {
    ...toCard(m),
    url: cdnUrl(m.key),
    mime: m.mime,
    posterUrl: m.posterKey ? cdnUrl(m.posterKey) : null,
    uploadedBy: uploader?.name ?? null,
    servedBytes: servedMediaBytes(m),
    budgetBytes: mediaServedBudget[m.type],
    variants: listVariants(m.variants),
    meta: meta && typeof meta.triangles === 'number' && typeof meta.textures === 'number' ? { triangles: meta.triangles, textures: meta.textures } : null,
    usages,
  };
}

// ── Sélecteur (US-127) ───────────────────────────────────────────────

const pickerSelect = {
  id: true,
  type: true,
  name: true,
  alt: true,
  key: true,
  posterKey: true,
  bytes: true,
  _count: { select: { usages: true } },
} as const satisfies Prisma.MediaSelect;

function toPickerItem(m: Prisma.MediaGetPayload<{ select: typeof pickerSelect }>): MediaPickerItem {
  return { id: m.id, type: m.type, name: m.name, alt: m.alt, thumbUrl: thumbOf(m), bytes: m.bytes, usageCount: m._count.usages };
}

export async function searchPickerMedia(query: { types?: MediaType[]; search?: string }): Promise<MediaPickerItem[]> {
  const rows = await db.media.findMany({
    where: { ...(query.types?.length ? { type: { in: query.types } } : {}), ...searchWhere(query.search && query.search.length >= 2 ? query.search : undefined) },
    orderBy: { createdAt: 'desc' },
    take: 60,
    select: pickerSelect,
  });
  return rows.map(toPickerItem);
}

/** Médias déjà sélectionnés dans un formulaire, pour l'aperçu sans aller-retour (`AfxMediaPicker.selected`). */
export async function getPickerItems(ids: Array<string | null | undefined>): Promise<Record<string, MediaPickerItem>> {
  const wanted = [...new Set(ids.filter((v): v is string => Boolean(v)))];
  if (!wanted.length) return {};
  const rows = await db.media.findMany({ where: { id: { in: wanted } }, select: pickerSelect });
  return Object.fromEntries(rows.map((m) => [m.id, toPickerItem(m)]));
}
