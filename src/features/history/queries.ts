import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import type { MediaType } from '@/generated/prisma/enums';
import { initials } from '@/core/utils/initials';
import { db } from '@/server/db';
import { snapshotMediaIds } from '@/server/publishing/snapshot';
import { cdnUrl } from '@/server/storage/cdn';
import { historyCopy, type ContentType } from './copy';
import {
  actionLabel,
  auditTarget,
  auditTone,
  authorParamToId,
  contentTypeMap,
  diffSnapshots,
  metaVersion,
  periodRange,
  typesFromAudit,
  typesFromDiff,
  versionActions,
  type AuditTone,
  type SnapshotDiff,
} from './rules';
import { AUDIT_PAGE_SIZE, SYSTEM_PARAM, VERSIONS_PAGE_SIZE, type AuditFilters, type VersionFilters } from './schema';

/**
 * Lectures de l'historique (US-230 → US-233), en lecture seule. À appeler après `assertCanOrRedirect('history')`.
 * La version « Actuelle » est la plus récente : chaque publication et chaque restauration en crée une.
 */

export type FilterOption = { value: string; label: string };

async function userNames(): Promise<Map<string, string>> {
  const users = await db.user.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } });
  return new Map(users.map((u) => [u.id, u.name]));
}

const nameOf = (names: Map<string, string>, id: string | null) => (id === null ? historyCopy.system : (names.get(id) ?? historyCopy.unknownUser));

function userOptions(names: Map<string, string>, ids: Array<string | null>): FilterOption[] {
  const known = ids.filter((id): id is string => id !== null);
  const options = known.map((id) => ({ value: id, label: nameOf(names, id) })).sort((a, b) => a.label.localeCompare(b.label, 'fr'));
  return ids.includes(null) ? [...options, { value: SYSTEM_PARAM, label: historyCopy.system }] : options;
}

// ── Versions (US-230) ───────────────────────────────────────────

export type VersionListItem = {
  id: number;
  createdAt: string;
  author: string;
  summary: string;
  restoredFrom: number | null;
  isCurrent: boolean;
  types: ContentType[];
};

export type VersionsPage = {
  items: VersionListItem[];
  total: number;
  page: number;
  pageCount: number;
  currentId: number | null;
  authors: FilterOption[];
};

async function snapshotOf(id: number): Promise<unknown> {
  return (await db.version.findUnique({ where: { id }, select: { snapshot: true } }))?.snapshot ?? null;
}

async function predecessorOf(id: number) {
  return db.version.findFirst({ where: { id: { lt: id } }, orderBy: { id: 'desc' }, select: { id: true, snapshot: true } });
}

/** Une restauration n'est pas détaillée dans le journal : ses types se lisent dans la comparaison avec la version précédente. */
async function restoreTypes(ids: number[]): Promise<Map<number, ContentType[]>> {
  const entries = await Promise.all(
    ids.map(async (id) => {
      const [snap, prev] = await Promise.all([snapshotOf(id), predecessorOf(id)]);
      return [id, typesFromDiff(diffSnapshots(prev?.snapshot ?? {}, snap))] as const;
    }),
  );
  return new Map(entries);
}

/** Types de contenu publiés dans chaque version, lus dans le journal (`meta.version`). */
async function versionTypes(rows: Array<{ id: number; restoredFrom: number | null }>): Promise<Map<number, ContentType[]>> {
  const published = rows.filter((r) => r.restoredFrom === null).map((r) => r.id);
  const [entries, restored] = await Promise.all([
    published.length
      ? db.auditLog.findMany({
          where: { action: { in: [...versionActions] }, OR: published.map((id) => ({ meta: { path: ['version'], equals: id } })) },
          select: { entityType: true, entityId: true, meta: true },
        })
      : [],
    restoreTypes(rows.filter((r) => r.restoredFrom !== null).map((r) => r.id)),
  ]);
  const byVersion = new Map<number, Array<{ entityType: string; entityId: string }>>();
  for (const e of entries) {
    const v = metaVersion(e.meta);
    if (v !== null) byVersion.set(v, [...(byVersion.get(v) ?? []), e]);
  }
  return new Map(rows.map((r) => [r.id, restored.get(r.id) ?? typesFromAudit(byVersion.get(r.id) ?? [])]));
}

/** Versions où un type de contenu a été publié, retiré ou réordonné (US-230 CA3). */
async function versionIdsForType(type: ContentType): Promise<number[]> {
  const { entity } = contentTypeMap[type];
  const [entries, restores] = await Promise.all([
    db.auditLog.findMany({
      where: { action: { in: [...versionActions] }, OR: [{ entityType: entity }, { entityType: 'Order', entityId: entity }] },
      select: { meta: true },
    }),
    db.version.findMany({ where: { restoredFrom: { not: null } }, select: { id: true }, orderBy: { id: 'desc' }, take: 100 }),
  ]);
  const ids = new Set(entries.map((e) => metaVersion(e.meta)).filter((v): v is number => v !== null));
  for (const [id, types] of await restoreTypes(restores.map((r) => r.id))) if (types.includes(type)) ids.add(id);
  return [...ids];
}

export async function listVersions(filters: VersionFilters): Promise<VersionsPage> {
  const where: Prisma.VersionWhereInput = {};
  const authorId = authorParamToId(filters.author);
  if (authorId !== undefined) where.authorId = authorId;
  if (filters.type) where.id = { in: await versionIdsForType(filters.type) };

  const [total, latest, authorGroups, names] = await Promise.all([
    db.version.count({ where }),
    db.version.findFirst({ orderBy: { id: 'desc' }, select: { id: true } }),
    db.version.groupBy({ by: ['authorId'] }),
    userNames(),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / VERSIONS_PAGE_SIZE));
  const page = Math.min(filters.page, pageCount);
  const rows = await db.version.findMany({
    where,
    orderBy: { id: 'desc' },
    skip: (page - 1) * VERSIONS_PAGE_SIZE,
    take: VERSIONS_PAGE_SIZE,
    select: { id: true, createdAt: true, summary: true, authorId: true, restoredFrom: true },
  });
  const types = await versionTypes(rows);
  return {
    items: rows.map((r) => ({
      id: r.id,
      createdAt: r.createdAt.toISOString(),
      author: nameOf(names, r.authorId),
      summary: r.summary,
      restoredFrom: r.restoredFrom,
      isCurrent: r.id === latest?.id,
      types: types.get(r.id) ?? [],
    })),
    total,
    page,
    pageCount,
    currentId: latest?.id ?? null,
    authors: userOptions(names, authorGroups.map((g) => g.authorId)),
  };
}

// ── Comparaison (US-231) et restauration (US-232) ───────────────

export type MediaThumb = { id: string; type: MediaType; name: string; alt: string; url: string | null };
export type VersionMeta = { id: number; createdAt: string; author: string; summary: string };

export type VersionComparison = {
  selected: VersionMeta;
  isCurrent: boolean;
  /** Versions comparées : `from` (en rouge) → `to` (en vert). `from` nul pour la première version. */
  from: VersionMeta | null;
  to: VersionMeta;
  toIsCurrent: boolean;
  diff: SnapshotDiff | null;
  /** Vignettes des médias comparés ; `null` = média supprimé depuis. */
  media: Record<string, MediaThumb | null>;
  /** Médias de la version sélectionnée supprimés depuis : la restauration est bloquée (US-232). */
  missingMedia: Array<{ id: string; name: string }>;
};

function variantKey(variants: unknown, name: string): string | null {
  const v = variants && typeof variants === 'object' ? (variants as Record<string, unknown>)[name] : null;
  return v && typeof v === 'object' && typeof (v as { key?: unknown }).key === 'string' ? (v as { key: string }).key : null;
}

async function mediaThumbs(ids: string[]): Promise<Record<string, MediaThumb | null>> {
  if (!ids.length) return {};
  const rows = await db.media.findMany({
    where: { id: { in: ids } },
    select: { id: true, type: true, key: true, name: true, alt: true, posterKey: true, variants: true },
  });
  const out: Record<string, MediaThumb | null> = Object.fromEntries(ids.map((id) => [id, null]));
  for (const m of rows) {
    const poster = m.posterKey ?? variantKey(m.variants, 'poster');
    const url = m.type === 'IMAGE' || m.type === 'ICON' ? cdnUrl(m.key) : m.type === 'VIDEO' && poster ? cdnUrl(poster) : null;
    out[m.id] = { id: m.id, type: m.type, name: m.name, alt: m.alt, url };
  }
  return out;
}

/** Noms des médias supprimés, relus dans le journal (`MEDIA_DELETE`, `meta.name`). */
export async function deletedMediaNames(ids: string[]): Promise<Array<{ id: string; name: string }>> {
  if (!ids.length) return [];
  const entries = await db.auditLog.findMany({ where: { action: 'MEDIA_DELETE', entityType: 'Media', entityId: { in: ids } }, select: { entityId: true, meta: true } });
  const names = new Map(entries.map((e) => [e.entityId, (e.meta as { name?: unknown } | null)?.name]));
  return ids.map((id) => {
    const name = names.get(id);
    return { id, name: typeof name === 'string' && name ? name : id };
  });
}

export async function getVersionComparison(selectedId: number): Promise<VersionComparison | null> {
  const select = { id: true, createdAt: true, summary: true, authorId: true, snapshot: true } as const;
  const [selected, latest, names] = await Promise.all([
    db.version.findUnique({ where: { id: selectedId }, select }),
    db.version.findFirst({ orderBy: { id: 'desc' }, select }),
    userNames(),
  ]);
  if (!selected || !latest) return null;
  const meta = (v: { id: number; createdAt: Date; summary: string; authorId: string | null }): VersionMeta => ({
    id: v.id,
    createdAt: v.createdAt.toISOString(),
    author: nameOf(names, v.authorId),
    summary: v.summary,
  });

  const isCurrent = selected.id === latest.id;
  // Version en ligne : ce qu'elle a changé par rapport à la précédente ; sinon : écart avec la version en ligne.
  const from = isCurrent ? await db.version.findFirst({ where: { id: { lt: selected.id } }, orderBy: { id: 'desc' }, select }) : selected;
  const diff = from ? diffSnapshots(from.snapshot, latest.snapshot) : null;

  let missingMedia: VersionComparison['missingMedia'] = [];
  if (!isCurrent) {
    const ids = snapshotMediaIds(selected.snapshot as never);
    const present = new Set((await db.media.findMany({ where: { id: { in: ids } }, select: { id: true } })).map((m) => m.id));
    missingMedia = await deletedMediaNames(ids.filter((id) => !present.has(id)));
  }

  return {
    selected: meta(selected),
    isCurrent,
    from: from ? meta(from) : null,
    to: meta(latest),
    toIsCurrent: true,
    diff,
    media: await mediaThumbs(diff?.mediaIds ?? []),
    missingMedia,
  };
}

// ── Journal d'activité (US-233) ─────────────────────────────────

export type AuditRow = {
  id: string;
  createdAt: string;
  user: string;
  userInitials: string;
  isSystem: boolean;
  action: string;
  actionLabel: string;
  tone: AuditTone;
  target: string;
};

export type AuditPage = { items: AuditRow[]; total: number; page: number; pageCount: number; users: FilterOption[] };

const text = (v: unknown) => (typeof v === 'string' ? v.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim() : '');
const dataText = (data: unknown, ...keys: string[]) => {
  const d = data && typeof data === 'object' ? (data as Record<string, unknown>) : {};
  for (const k of keys) if (text(d[k])) return text(d[k]);
  return '';
};

/** Noms actuels des éléments cités par une page du journal (`Type:id` → nom) ; les éléments supprimés retombent sur `meta`. */
async function entityNames(entries: Array<{ entityType: string; entityId: string }>, users: Map<string, string>): Promise<Record<string, string>> {
  const idsOf = (type: string) => [...new Set(entries.filter((e) => e.entityType === type).map((e) => e.entityId))];
  const q = <T>(type: string, fetch: (ids: string[]) => Promise<T[]>) => (idsOf(type).length ? fetch(idsOf(type)) : Promise.resolve([] as T[]));
  const [sections, products, projects, partners, reasons, themes, media, campaigns, requests, invitations] = await Promise.all([
    q('Section', (ids) => db.section.findMany({ where: { id: { in: ids } }, select: { id: true, kind: true, data: true } })),
    q('Product', (ids) => db.product.findMany({ where: { id: { in: ids } }, select: { id: true, data: true } })),
    q('Project', (ids) => db.project.findMany({ where: { id: { in: ids } }, select: { id: true, data: true } })),
    q('Partner', (ids) => db.partner.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })),
    q('Reason', (ids) => db.reason.findMany({ where: { id: { in: ids } }, select: { id: true, title: true } })),
    q('Theme', (ids) => db.theme.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })),
    q('Media', (ids) => db.media.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })),
    q('Campaign', (ids) => db.campaign.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })),
    q('ContactRequest', (ids) => db.contactRequest.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, company: true } })),
    q('Invitation', (ids) => db.invitation.findMany({ where: { id: { in: ids } }, select: { id: true, email: true } })),
  ]);
  const out: Record<string, string> = {};
  const set = (type: string, id: string, name: string) => name && (out[`${type}:${id}`] = name);
  sections.forEach((s) => set('Section', s.id, dataText(s.data, 'title', 'eyebrow', 'label') || s.kind.toLowerCase()));
  products.forEach((p) => set('Product', p.id, dataText(p.data, 'name', 'title')));
  projects.forEach((p) => set('Project', p.id, dataText(p.data, 'title', 'name')));
  partners.forEach((p) => set('Partner', p.id, p.name));
  reasons.forEach((r) => set('Reason', r.id, r.title));
  themes.forEach((t) => set('Theme', t.id, t.name));
  media.forEach((m) => set('Media', m.id, m.name));
  campaigns.forEach((c) => set('Campaign', c.id, c.name));
  requests.forEach((r) => set('ContactRequest', r.id, r.company ? `${r.name} (${r.company})` : r.name));
  invitations.forEach((i) => set('Invitation', i.id, i.email));
  for (const id of idsOf('User')) if (users.has(id)) set('User', id, users.get(id)!);
  return out;
}

export async function listAudit(filters: AuditFilters): Promise<AuditPage> {
  const where: Prisma.AuditLogWhereInput = {};
  const userId = authorParamToId(filters.user);
  if (userId !== undefined) where.userId = userId;
  if (filters.action) where.action = filters.action;
  const range = periodRange(filters.from, filters.to);
  if (range.gte || range.lt) where.createdAt = range;

  const [total, names, actors] = await Promise.all([
    db.auditLog.count({ where }),
    userNames(),
    db.auditLog.groupBy({ by: ['userId'] }),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE));
  const page = Math.min(filters.page, pageCount);
  const rows = await db.auditLog.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: (page - 1) * AUDIT_PAGE_SIZE,
    take: AUDIT_PAGE_SIZE,
    select: { id: true, createdAt: true, userId: true, action: true, entityType: true, entityId: true, meta: true },
  });
  const entity = await entityNames(rows, names);
  return {
    items: rows.map((r) => {
      const user = nameOf(names, r.userId);
      return {
        id: r.id,
        createdAt: r.createdAt.toISOString(),
        user,
        userInitials: initials(user),
        isSystem: r.userId === null,
        action: r.action,
        actionLabel: actionLabel(r.action),
        tone: auditTone(r.action),
        target: auditTarget(r, entity),
      };
    }),
    total,
    page,
    pageCount,
    users: userOptions(names, actors.map((a) => a.userId)),
  };
}
