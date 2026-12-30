import 'server-only';
import { can, type Role } from '@/config/permissions';
import { cmsRoutes } from '@/config/routes';
import { sectionKindLabels } from '@/config/site';
import { contrastPairs } from '@/config/theme/default-theme';
import { passesAA } from '@/core/utils/contrast';
import type { SectionKind } from '@/generated/prisma/enums';
import { partnerFormSchema } from '@/features/partners/schema';
import { productFormSchema } from '@/features/products/schema';
import { projectFormSchema } from '@/features/projects/schema';
import { reasonFormSchema } from '@/features/reasons/schema';
import { sectionSchemas } from '@/features/site/schema';
import { normalizeTokens } from '@/features/site/theme-style';
import { Prisma } from '@/generated/prisma/client';
import { db } from '@/server/db';
import { previewCopy } from './copy';
import { sceneDataSchema } from '@/features/site/three/schema';
import { changedFields, collectionKinds, collectionLabels, firstIssueField, labelFields, LAYOUT_ID, targetKey, type CollectionKind, type PublishableKind, type Target } from './rules';

/**
 * Modifications en attente (US-131) et validation avant publication (US-132 CA4, US-133 CA2) :
 * construites depuis les entités ayant un brouillon, un statut non publié, une suppression
 * demandée ou un ordre en brouillon.
 */
export type PendingChange = {
  key: string;
  type: PublishableKind;
  id: string;
  /** Bloc concerné (« Chapitre · Vision », « Produit · Afrinex Caisse »). */
  label: string;
  action: 'create' | 'update' | 'delete' | 'order';
  /** Champs modifiés, en clair. */
  fields: string[];
  author: string | null;
  at: string | null;
  scheduledAt: string | null;
  /** Raison du refus de publication, sinon `null`. */
  invalid: string | null;
  href: string;
};

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim().replace(/\*/g, '') : null);
const hasDraft = { not: Prisma.DbNull };

// ── Validation ───────────────────────────────────────────────────────

function zodReason(result: { success: boolean; error?: { issues: Array<{ path: PropertyKey[] }> } }): string | null {
  return result.success ? null : previewCopy.invalidContent(firstIssueField(result.error?.issues ?? []));
}

/** Raison du refus de publication d'une cible, ou `null` si elle est publiable. */
export async function validateTarget(t: Target): Promise<string | null> {
  switch (t.type) {
    case 'Section': {
      const row = await db.section.findUnique({ where: { id: t.id }, select: { kind: true, data: true, draftData: true } });
      if (!row) return previewCopy.notFound;
      return zodReason(sectionSchemas[row.kind].safeParse(row.draftData ?? row.data));
    }
    case 'Product': {
      const row = await db.product.findUnique({ where: { id: t.id }, select: { data: true, draftData: true, pendingDelete: true } });
      if (!row) return previewCopy.notFound;
      return row.pendingDelete ? null : zodReason(productFormSchema.safeParse(row.draftData ?? row.data));
    }
    case 'Project': {
      const row = await db.project.findUnique({ where: { id: t.id }, select: { data: true, draftData: true, fallbackMediaId: true, pendingDelete: true } });
      if (!row) return previewCopy.notFound;
      if (row.pendingDelete) return null;
      const fallback = row.draftData ? text(obj(row.draftData).fallbackMediaId) : row.fallbackMediaId;
      return zodReason(projectFormSchema.safeParse(row.draftData ?? row.data)) ?? (fallback ? null : previewCopy.fallbackMissing);
    }
    case 'Partner': {
      const row = await db.partner.findUnique({ where: { id: t.id }, select: { name: true, url: true, logoId: true, draftData: true, pendingDelete: true } });
      if (!row) return previewCopy.notFound;
      if (row.pendingDelete) return null;
      const d = row.draftData ? obj(row.draftData) : { name: row.name, url: row.url ?? '', logoId: row.logoId };
      return zodReason(partnerFormSchema.safeParse({ ...d, url: d.url ?? '' }));
    }
    case 'Reason': {
      const row = await db.reason.findUnique({ where: { id: t.id }, select: { icon: true, title: true, text: true, draftData: true, pendingDelete: true } });
      if (!row) return previewCopy.notFound;
      return row.pendingDelete ? null : zodReason(reasonFormSchema.safeParse(row.draftData ?? { icon: row.icon, title: row.title, text: row.text }));
    }
    case 'Theme': {
      const row = await db.theme.findUnique({ where: { id: t.id }, select: { tokens: true } });
      if (!row) return previewCopy.notFound;
      const { palette } = normalizeTokens(row.tokens);
      const failing = contrastPairs.some(({ fg, bg }) => palette[fg] && palette[bg] && !passesAA(palette[fg]!, palette[bg]!));
      return failing ? previewCopy.contrastBlocking : null; // R7, US-196
    }
    case 'Order':
    case 'Animation':
      return null; // les réglages sont bornés à l'écriture (R10)
    case 'Scene': {
      const row = await db.scene3D.findUnique({ where: { id: t.id } });
      if (!row) return previewCopy.notFound;
      const d = sceneDataSchema.safeParse(row.draftData ?? row);
      if (!d.success) return zodReason(d);
      // R12, US-214 CA2 : jamais de scène publiée sans rendu de secours.
      if (!d.data.fallbackMediaId) return previewCopy.sceneFallbackMissing;
      return d.data.modelMediaId ? null : previewCopy.sceneModelMissing;
    }
    case 'Layout': {
      const rows = await db.section.findMany({ select: { kind: true, position: true, draftPosition: true, visible: true, draftVisible: true } });
      const ordered = [...rows].sort((a, b) => (a.draftPosition ?? a.position) - (b.draftPosition ?? b.position));
      const hero = ordered.findIndex((r) => r.kind === 'HERO');
      const contact = ordered.findIndex((r) => r.kind === 'CONTACT');
      const ok =
        (hero === -1 || (hero === 0 && (ordered[0]!.draftVisible ?? ordered[0]!.visible))) &&
        (contact === -1 || (contact === ordered.length - 1 && (ordered[contact]!.draftVisible ?? ordered[contact]!.visible)));
      return ok ? null : previewCopy.layoutFixed; // US-220 CA2, US-221 CA4
    }
  }
}

/** Valide une sélection : `{ "Product:abc": "raison" }` pour chaque cible refusée. */
export async function validateTargets(targets: Target[]): Promise<Record<string, string>> {
  const results = await Promise.all(targets.map(async (t) => [targetKey(t), await validateTarget(t)] as const));
  return Object.fromEntries(results.filter((r): r is readonly [string, string] => r[1] !== null));
}

// ── Liste des modifications en attente ───────────────────────────────

const collectionHref: Record<CollectionKind, (id: string) => string> = {
  Product: (id) => `${cmsRoutes.products}?produit=${id}`,
  Project: (id) => `${cmsRoutes.projects}?projet=${id}`,
  Partner: () => cmsRoutes.partners,
  Reason: () => cmsRoutes.reasons,
};
const orderHref: Record<CollectionKind, string> = {
  Product: cmsRoutes.products,
  Project: cmsRoutes.projects,
  Partner: cmsRoutes.partners,
  Reason: cmsRoutes.reasons,
};

type Draft = Omit<PendingChange, 'key' | 'author' | 'at' | 'invalid'>;

function collectionAction(row: { status: string; pendingDelete: boolean; draftData: unknown }): PendingChange['action'] {
  if (row.pendingDelete) return 'delete';
  return row.status === 'PUBLISHED' ? 'update' : 'create';
}

/** Modifications visibles par ce rôle (US-133 CA5), les plus récentes d'abord. */
export async function listPendingChanges(role: Role): Promise<PendingChange[]> {
  const content = can(role, 'content');
  const theme = can(role, 'theme');
  const animations = can(role, 'animations');
  const scenes = can(role, 'scenes');
  const builder = can(role, 'builder');
  const pendingWhere = { OR: [{ draftData: hasDraft }, { status: { not: 'PUBLISHED' as const } }, { pendingDelete: true }] };
  const none = Promise.resolve([] as never[]);

  const [sections, products, projects, partners, reasons, themes, ordered] = await Promise.all([
    content
      ? db.section.findMany({
          where: { OR: [{ draftData: hasDraft }, { status: { not: 'PUBLISHED' } }, { publishAt: { not: null } }] },
          orderBy: { position: 'asc' },
          select: { id: true, kind: true, status: true, data: true, draftData: true, publishAt: true },
        })
      : none,
    content ? db.product.findMany({ where: pendingWhere, select: { id: true, status: true, data: true, draftData: true, pendingDelete: true } }) : none,
    content
      ? db.project.findMany({ where: pendingWhere, select: { id: true, status: true, data: true, draftData: true, pendingDelete: true, fallbackMediaId: true, previewMode: true } })
      : none,
    content ? db.partner.findMany({ where: pendingWhere, select: { id: true, status: true, name: true, url: true, logoId: true, draftData: true, pendingDelete: true } }) : none,
    content ? db.reason.findMany({ where: pendingWhere, select: { id: true, status: true, icon: true, title: true, text: true, draftData: true, pendingDelete: true } }) : none,
    theme ? db.theme.findMany({ where: { isActive: false, status: { not: 'PUBLISHED' } }, select: { id: true, name: true, status: true, publishAt: true } }) : none,
    content
      ? Promise.all(
          collectionKinds.map(async (c) => {
            const where = { draftPosition: { not: null } };
            const n =
              c === 'Product'
                ? await db.product.count({ where })
                : c === 'Project'
                  ? await db.project.count({ where })
                  : c === 'Partner'
                    ? await db.partner.count({ where })
                    : await db.reason.count({ where });
            return n > 0 ? c : null;
          }),
        )
      : Promise.resolve([] as Array<CollectionKind | null>),
  ]);

  const drafts: Draft[] = [];

  for (const s of sections) {
    const content = s.draftData ?? s.data;
    const name = text(obj(content).label) ?? text(obj(content).title);
    const kind = sectionKindLabels[s.kind as SectionKind];
    drafts.push({
      type: 'Section',
      id: s.id,
      label: name ? `${kind} · ${name}` : kind,
      action: s.status === 'PUBLISHED' ? 'update' : 'create',
      fields: s.draftData ? labelFields(changedFields(s.data, s.draftData)) : [],
      scheduledAt: s.publishAt?.toISOString() ?? null,
      href: cmsRoutes.section(s.id),
    });
  }

  for (const p of products) {
    const d = p.draftData ?? p.data;
    drafts.push({
      type: 'Product',
      id: p.id,
      label: `Produit · ${text(obj(d).name) ?? 'sans nom'}`,
      action: collectionAction(p),
      fields: p.draftData && !p.pendingDelete ? labelFields(changedFields(p.data, p.draftData)) : [],
      scheduledAt: null,
      href: collectionHref.Product(p.id),
    });
  }

  for (const p of projects) {
    const d = p.draftData ?? p.data;
    const published = { ...obj(p.data), fallbackMediaId: p.fallbackMediaId, previewMode: p.previewMode };
    drafts.push({
      type: 'Project',
      id: p.id,
      label: `Projet · ${text(obj(d).title) ?? 'sans titre'}`,
      action: collectionAction(p),
      fields: p.draftData && !p.pendingDelete ? labelFields(changedFields(published, p.draftData)) : [],
      scheduledAt: null,
      href: collectionHref.Project(p.id),
    });
  }

  for (const p of partners) {
    const d = obj(p.draftData);
    drafts.push({
      type: 'Partner',
      id: p.id,
      label: `Partenaire · ${text(d.name) ?? p.name}`,
      action: collectionAction(p),
      fields: p.draftData && !p.pendingDelete ? labelFields(changedFields({ name: p.name, url: p.url, logoId: p.logoId }, p.draftData)) : [],
      scheduledAt: null,
      href: collectionHref.Partner(p.id),
    });
  }

  for (const r of reasons) {
    const d = obj(r.draftData);
    drafts.push({
      type: 'Reason',
      id: r.id,
      label: `Argument · ${text(d.title) ?? r.title}`,
      action: collectionAction(r),
      fields: r.draftData && !r.pendingDelete ? labelFields(changedFields({ icon: r.icon, title: r.title, text: r.text }, r.draftData)) : [],
      scheduledAt: null,
      href: collectionHref.Reason(r.id),
    });
  }

  for (const c of ordered) {
    if (!c) continue;
    drafts.push({ type: 'Order', id: c, label: `Ordre · ${collectionLabels[c]}`, action: 'order', fields: [], scheduledAt: null, href: orderHref[c] });
  }

  // Design : animations, scènes 3D et mise en page (domaines du designer, R3).
  const [animated, sceneRows, layoutCount] = await Promise.all([
    animations
      ? db.section.findMany({
          where: { OR: [{ draftAnimationsEnabled: { not: null } }, { animations: { some: { draft: hasDraft } } }] },
          orderBy: { position: 'asc' },
          select: { id: true, kind: true, data: true, draftData: true },
        })
      : none,
    scenes
      ? db.scene3D.findMany({
          where: { OR: [{ draftData: hasDraft }, { status: { not: 'PUBLISHED' } }] },
          select: { id: true, status: true, draftData: true, modelMediaId: true, fallbackMediaId: true, lighting: true, cameras: true, followPointer: true, deviceTilt: true, section: { select: { kind: true, data: true, draftData: true } } },
        })
      : none,
    builder ? db.section.count({ where: { OR: [{ draftPosition: { not: null } }, { draftVisible: { not: null } }] } }) : Promise.resolve(0),
  ]);
  const sectionName = (kind: string, content: unknown) => {
    const name = text(obj(content).label) ?? text(obj(content).title);
    const k = sectionKindLabels[kind as SectionKind];
    return name ? `${k} · ${name}` : k;
  };
  for (const s of animated) {
    drafts.push({ type: 'Animation', id: s.id, label: previewCopy.animationsOf(sectionName(s.kind, s.draftData ?? s.data)), action: 'update', fields: [], scheduledAt: null, href: `${cmsRoutes.animations}?section=${s.id}` });
  }
  for (const sc of sceneRows) {
    const published = { modelMediaId: sc.modelMediaId, fallbackMediaId: sc.fallbackMediaId, lighting: sc.lighting, cameras: sc.cameras, followPointer: sc.followPointer, deviceTilt: sc.deviceTilt };
    drafts.push({
      type: 'Scene',
      id: sc.id,
      label: previewCopy.sceneOf(sectionName(sc.section.kind, sc.section.draftData ?? sc.section.data)),
      action: sc.status === 'PUBLISHED' ? 'update' : 'create',
      fields: sc.draftData && sc.status === 'PUBLISHED' ? labelFields(changedFields(published, sc.draftData)) : [],
      scheduledAt: null,
      href: `${cmsRoutes.scenes}?scene=${sc.id}`,
    });
  }
  if (layoutCount > 0) {
    drafts.push({ type: 'Layout', id: LAYOUT_ID, label: previewCopy.layout, action: 'order', fields: [], scheduledAt: null, href: cmsRoutes.builder });
  }

  for (const t of themes) {
    drafts.push({ type: 'Theme', id: t.id, label: `Thème · ${t.name}`, action: 'update', fields: [], scheduledAt: t.publishAt?.toISOString() ?? null, href: cmsRoutes.theme });
  }

  // Auteur et heure : dernière écriture inscrite au journal pour chaque élément.
  const logs = drafts.length
    ? await db.auditLog.findMany({
        where: {
          OR: drafts.map((d) => ({ entityType: d.type, entityId: d.id })),
          action: { in: ['DRAFT', 'CREATE', 'UPDATE', 'DELETE', 'REORDER', 'SCHEDULE'] },
        },
        orderBy: { createdAt: 'desc' },
        take: 500,
        select: { entityType: true, entityId: true, createdAt: true, user: { select: { name: true } } },
      })
    : [];
  const last = new Map<string, (typeof logs)[number]>();
  for (const l of logs) {
    const k = targetKey({ type: l.entityType, id: l.entityId });
    if (!last.has(k)) last.set(k, l);
  }

  const invalid = await validateTargets(drafts.map((d) => ({ type: d.type, id: d.id }) as Target));

  return drafts
    .map((d) => {
      const key = targetKey(d);
      const log = last.get(key);
      return { ...d, key, author: log ? (log.user?.name ?? previewCopy.system) : null, at: log?.createdAt.toISOString() ?? null, invalid: invalid[key] ?? null };
    })
    .sort((a, b) => (b.at ?? '').localeCompare(a.at ?? ''));
}

/** Nombre de brouillons non publiés (tableau de bord, US-072 CA2). */
export async function countPendingChanges(role: Role): Promise<number> {
  return (await listPendingChanges(role)).length;
}

