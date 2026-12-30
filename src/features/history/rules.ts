import { TZDate } from '@date-fns/tz';
import { roleLabels, isRole } from '@/config/permissions';
import { cmsRoutes } from '@/config/routes';
import { formatDateTime, TIME_ZONE } from '@/core/utils/dates';
import { fieldLabels, stableJson } from '@/features/preview/rules';
import type { AuditAction } from '@/server/audit';
import { historyCopy, type ContentType } from './copy';
import { SYSTEM_PARAM, type AuditFilters, type HistoryFilters, type HistoryTab, type VersionFilters } from './schema';

/**
 * Règles pures de l'historique (testées) : URL des filtres, période, types de contenu d'une version,
 * comparaison de deux instantanés (US-231) et présentation des entrées du journal (US-233).
 */

// ── URL ─────────────────────────────────────────────────────────

type HrefPatch = { tab?: HistoryTab; versions?: Partial<VersionFilters>; audit?: Partial<AuditFilters> };

/** URL de la page avec les filtres courants modifiés ; seuls les paramètres de l'onglet actif sont conservés. */
export function historyHref(current: HistoryFilters, patch: HrefPatch = {}): string {
  const tab = patch.tab ?? current.tab;
  const switching = tab !== current.tab;
  const params = new URLSearchParams();
  if (tab === 'journal') {
    params.set('onglet', 'journal');
    const a = { ...(switching ? { page: 1 } : current.audit), ...patch.audit };
    if (a.user) params.set('utilisateur', a.user);
    if (a.action) params.set('action', a.action);
    if (a.from) params.set('du', a.from);
    if (a.to) params.set('au', a.to);
    if (a.page && a.page > 1) params.set('page', String(a.page));
  } else {
    const v = { ...(switching ? { page: 1 } : current.versions), ...patch.versions };
    if (v.type) params.set('type', v.type);
    if (v.author) params.set('auteur', v.author);
    if (v.page && v.page > 1) params.set('page', String(v.page));
    if (v.selected) params.set('version', String(v.selected));
  }
  const qs = params.toString();
  return qs ? `${cmsRoutes.history}?${qs}` : cmsRoutes.history;
}

/** Auteur d'une version / d'une entrée : `null` → « Système » (R18). */
export const authorParamToId = (param: string | undefined): string | null | undefined =>
  param === undefined ? undefined : param === SYSTEM_PARAM ? null : param;

// ── Période (US-233 CA3) ────────────────────────────────────────

/**
 * Bornes UTC d'une période saisie en jours de Douala (`du` inclus, `au` inclus jusqu'à minuit).
 * Des bornes inversées sont remises dans l'ordre.
 */
export function periodRange(from?: string, to?: string): { gte?: Date; lt?: Date } {
  const day = (v: string) => {
    const [y, m, d] = v.split('-').map(Number);
    const date = new TZDate(y, m - 1, d, 0, 0, TIME_ZONE);
    return date.getMonth() === m - 1 && date.getDate() === d ? date : null;
  };
  let a = from ? day(from) : null;
  let b = to ? day(to) : null;
  if (a && b && a.getTime() > b.getTime()) [a, b] = [b, a];
  const range: { gte?: Date; lt?: Date } = {};
  if (a) range.gte = new Date(a.getTime());
  if (b) {
    const next = new TZDate(b.getFullYear(), b.getMonth(), b.getDate() + 1, 0, 0, TIME_ZONE);
    range.lt = new Date(next.getTime());
  }
  return range;
}

// ── Types de contenu d'une version (US-230 CA3) ─────────────────

/** Type de contenu ↔ collection de l'instantané ↔ `AuditLog.entityType`. */
export const contentTypeMap: Record<ContentType, { collection: string; entity: string }> = {
  sections: { collection: 'sections', entity: 'Section' },
  produits: { collection: 'products', entity: 'Product' },
  projets: { collection: 'projects', entity: 'Project' },
  partenaires: { collection: 'partners', entity: 'Partner' },
  arguments: { collection: 'reasons', entity: 'Reason' },
  theme: { collection: 'theme', entity: 'Theme' },
  scenes: { collection: 'scenes', entity: 'Scene' },
};
const typeOfEntity = new Map(Object.entries(contentTypeMap).map(([t, m]) => [m.entity, t as ContentType]));
// Réglages d'animation et mise en page du constructeur : rattachés aux sections.
typeOfEntity.set('Animation', 'sections');
typeOfEntity.set('Layout', 'sections');
const typeOfCollection = new Map(Object.entries(contentTypeMap).map(([t, m]) => [m.collection, t as ContentType]));

/** Actions du journal qui accompagnent la création d'une version (`meta.version`). */
export const versionActions = ['PUBLISH', 'UNPUBLISH', 'DELETE', 'REORDER'] as const satisfies readonly AuditAction[];

/** Types de contenu touchés, déduits des entrées du journal d'une publication (« Order » → sa collection). */
export function typesFromAudit(entries: Array<{ entityType: string; entityId: string }>): ContentType[] {
  const set = new Set<ContentType>();
  for (const e of entries) {
    const t = typeOfEntity.get(e.entityType === 'Order' ? e.entityId : e.entityType);
    if (t) set.add(t);
  }
  return sortTypes(set);
}

/** Types de contenu touchés par une comparaison d'instantanés (versions restaurées). */
export const typesFromDiff = (diff: SnapshotDiff): ContentType[] =>
  sortTypes(new Set(diff.changes.map((c) => typeOfCollection.get(c.collection)).filter((t): t is ContentType => !!t)));

const typeOrder = Object.keys(contentTypeMap) as ContentType[];
const sortTypes = (set: Set<ContentType>) => typeOrder.filter((t) => set.has(t));

/** Version de l'instantané citée par une entrée du journal (`meta.version`). */
export function metaVersion(meta: unknown): number | null {
  const v = meta && typeof meta === 'object' ? (meta as Record<string, unknown>).version : null;
  return typeof v === 'number' && Number.isInteger(v) ? v : null;
}

// ── Comparaison d'instantanés (US-231) ──────────────────────────

export type FieldChange = { path: string; label: string; before: unknown; after: unknown };
/** Médias d'un champ, avant / après (vignettes US-231 CA3). */
export type MediaChange = { path: string; label: string; before: string[]; after: string[] };
export type EntityChange = {
  collection: string;
  id: string;
  label: string;
  kind: 'added' | 'removed' | 'changed';
  fields: FieldChange[];
  media: MediaChange[];
};
export type SnapshotDiff = { changes: EntityChange[]; mediaIds: string[] };

/** Même motif que `server/media/usage.ts` (`collectMediaRefs`) : champs portant un identifiant de média. */
const MEDIA_FIELD = /(^|[a-z])(media|logo|poster|video|fallbackMedia|modelMedia|ogImage)Id$/i;
const MEDIA_LIST = /mediaIds$/i;
const IGNORED_KEYS = new Set(['generatedAt']);
const collectionOrder = ['sections', 'products', 'projects', 'partners', 'reasons', 'scenes', 'theme', 'settings'];

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const isEntity = (v: unknown): v is Obj & { id: string } => isObj(v) && typeof v.id === 'string';
const isEntityList = (v: unknown): v is Array<Obj & { id: string }> => Array.isArray(v) && v.every(isEntity);

/** Feuilles d'une valeur JSON (`data.items.0.title` → valeur). Les listes de médias restent entières. */
export function flatten(value: unknown, path = '', out = new Map<string, unknown>()): Map<string, unknown> {
  const last = path.split('.').pop() ?? '';
  if (Array.isArray(value) && !MEDIA_LIST.test(last)) {
    value.forEach((v, i) => flatten(v, path ? `${path}.${i}` : String(i), out));
  } else if (isObj(value)) {
    for (const [k, v] of Object.entries(value)) if (v !== undefined) flatten(v, path ? `${path}.${k}` : k, out);
  } else if (path) {
    out.set(path, value);
  }
  return out;
}

const segmentLabel = (s: string) => fieldLabels[s] ?? historyCopy.fields[s] ?? s;

/** « data.items.2.title » → « Éléments n°3 · Titre ». */
export function fieldPathLabel(path: string): string {
  const parts: string[] = [];
  for (const s of path.split('.')) {
    if (s === 'data') continue;
    if (/^\d+$/.test(s)) {
      if (parts.length) parts[parts.length - 1] += ` n°${Number(s) + 1}`;
      else parts.push(`n°${Number(s) + 1}`);
    } else parts.push(segmentLabel(s));
  }
  return parts.join(' · ') || path;
}

const stripTags = (s: string) => s.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
const clip = (s: string, max = 60) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

/** Nom lisible d'un élément d'instantané : nom, titre ou libellé, sinon son type. */
export function entityLabel(collection: string, entity: unknown): string {
  const base = historyCopy.collections[collection] ?? collection;
  if (!isObj(entity)) return base;
  const data = isObj(entity.data) ? entity.data : {};
  for (const v of [entity.name, entity.title, entity.label, data.title, data.name, data.label, data.eyebrow]) {
    if (typeof v === 'string' && stripTags(v)) return `${base} « ${clip(stripTags(v))} »`;
  }
  return typeof entity.kind === 'string' ? `${base} ${entity.kind.toLowerCase()}` : base;
}

const asIds = (v: unknown): string[] =>
  (Array.isArray(v) ? v : [v]).filter((x): x is string => typeof x === 'string' && x.length > 0);

function compareEntity(collection: string, id: string, before: unknown, after: unknown): EntityChange | null {
  const kind = before === undefined || before === null ? 'added' : after === undefined || after === null ? 'removed' : 'changed';
  if (kind === 'added' && (after === undefined || after === null)) return null;
  const a = flatten(before);
  const b = flatten(after);
  if (isEntity(before) || isEntity(after)) {
    // L'identifiant d'un élément de liste sert de clé ; seul celui d'un élément unique (thème) compte.
    if (collection !== 'theme' && collection !== 'settings') {
      a.delete('id');
      b.delete('id');
    }
  }
  const fields: FieldChange[] = [];
  const media: MediaChange[] = [];
  for (const path of new Set([...a.keys(), ...b.keys()])) {
    const x = a.get(path);
    const y = b.get(path);
    if (stableJson(x) === stableJson(y)) continue;
    const last = path.split('.').pop() ?? '';
    if (MEDIA_FIELD.test(last) || MEDIA_LIST.test(last)) {
      media.push({ path, label: fieldPathLabel(path), before: asIds(x), after: asIds(y) });
    } else {
      fields.push({ path, label: fieldPathLabel(path), before: x, after: y });
    }
  }
  if (kind === 'changed' && !fields.length && !media.length) return null;
  return { collection, id, label: entityLabel(collection, after ?? before), kind, fields, media };
}

/**
 * Compare deux instantanés élément par élément (US-231) : générique sur toute liste `{ id, … }`
 * de premier niveau (sections, produits… et toute collection future comme `scenes`) ;
 * les autres valeurs (thème, réglages) sont comparées comme un élément unique.
 */
export function diffSnapshots(before: unknown, after: unknown): SnapshotDiff {
  const a = isObj(before) ? before : {};
  const b = isObj(after) ? after : {};
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !IGNORED_KEYS.has(k));
  const rank = (k: string) => (collectionOrder.includes(k) ? collectionOrder.indexOf(k) : collectionOrder.length);
  keys.sort((x, y) => rank(x) - rank(y) || x.localeCompare(y));

  const changes: EntityChange[] = [];
  for (const key of keys) {
    const x = a[key];
    const y = b[key];
    const listX = x === undefined || x === null ? [] : x;
    const listY = y === undefined || y === null ? [] : y;
    if (isEntityList(listX) && isEntityList(listY) && (Array.isArray(x) || Array.isArray(y))) {
      const byId = new Map(listX.map((e) => [e.id, e]));
      const seen = new Set<string>();
      for (const e of listY) {
        seen.add(e.id);
        const c = compareEntity(key, e.id, byId.get(e.id), e);
        if (c) changes.push(c);
      }
      for (const e of listX) if (!seen.has(e.id)) changes.push(compareEntity(key, e.id, e, undefined)!);
    } else {
      const c = compareEntity(key, key, x, y);
      if (c) changes.push(c);
    }
  }
  const mediaIds = [...new Set(changes.flatMap((c) => c.media.flatMap((m) => [...m.before, ...m.after])))];
  return { changes, mediaIds };
}

/** Valeur affichable d'un champ comparé. */
export function formatValue(v: unknown): string {
  if (v === undefined || v === null || v === '') return historyCopy.empty;
  if (typeof v === 'boolean') return v ? historyCopy.yes : historyCopy.no;
  if (typeof v === 'string') return v;
  if (typeof v === 'number') return String(v);
  return JSON.stringify(v);
}

export type DiffSegment = { type: 'same' | 'added' | 'removed'; text: string };

/**
 * Différence mot à mot de deux textes (plus longue sous-suite commune) : les segments `removed`
 * s'affichent côté « avant », `added` côté « après ». `null` si les textes sont trop longs.
 */
export function wordDiff(before: string, after: string, maxCells = 60_000): DiffSegment[] | null {
  const a = before.split(/(\s+)/).filter(Boolean);
  const b = after.split(/(\s+)/).filter(Boolean);
  if (a.length * b.length > maxCells) return null;
  const n = a.length;
  const m = b.length;
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  }
  const out: DiffSegment[] = [];
  const push = (type: DiffSegment['type'], text: string) => {
    const prev = out[out.length - 1];
    if (prev && prev.type === type) prev.text += text;
    else out.push({ type, text });
  };
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      push('same', a[i]);
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) push('removed', a[i++]);
    else push('added', b[j++]);
  }
  while (i < n) push('removed', a[i++]);
  while (j < m) push('added', b[j++]);
  return out;
}

// ── Journal d'activité (US-233) ─────────────────────────────────

export type AuditTone = 'success' | 'warning' | 'info' | 'danger' | 'neutral';

/** Couleur sémantique du badge d'action (doublée par le libellé : pas d'information par la couleur seule). */
export function auditTone(action: string): AuditTone {
  if (action === 'PUBLISH' || action === 'RESTORE' || action === 'CREATE' || action === 'MEDIA_UPLOAD') return 'success';
  if (action === 'SCHEDULE' || action === 'UNPUBLISH' || action === 'DISCARD') return 'warning';
  if (action === 'DELETE' || action === 'MEDIA_DELETE' || action === 'USER_DEACTIVATE') return 'danger';
  if (action.startsWith('USER_') || ['LOGIN', 'LOGOUT', 'PASSWORD_RESET', 'TWO_FACTOR_ENABLED'].includes(action)) return 'info';
  return 'neutral';
}

export const actionLabel = (action: string): string => (historyCopy.actions as Record<string, string>)[action] ?? action;
export const entityTypeLabel = (type: string): string => historyCopy.entities[type] ?? type;

type AuditEntryLike = { action: string; entityType: string; entityId: string; meta: unknown };

const metaString = (meta: Obj, ...keys: string[]) => {
  for (const k of keys) if (typeof meta[k] === 'string' && meta[k]) return meta[k] as string;
  return null;
};
const label = (map: Record<string, string>, v: unknown) => (typeof v === 'string' ? (map[v] ?? v) : null);
const roleLabel = (v: unknown) => (isRole(v) ? roleLabels[v] : typeof v === 'string' ? v : null);

/**
 * « Élément concerné » d'une entrée (US-233 CA1) : type + nom (lu dans `names` ou dans `meta`),
 * complété du détail utile (version, transition de statut ou de rôle, date de programmation).
 */
export function auditTarget(entry: AuditEntryLike, names: Record<string, string> = {}): string {
  const meta = isObj(entry.meta) ? entry.meta : {};
  const type = entityTypeLabel(entry.entityType);
  const version = metaVersion(meta);

  if (entry.entityType === 'Version') {
    return version ? `${type} v${entry.entityId} → v${version}` : `${type} v${entry.entityId}`;
  }
  if (entry.entityType === 'Order') {
    const collection = typeOfEntity.get(entry.entityId);
    return `${type} · ${collection ? historyCopy.contentTypes[collection] : entry.entityId}`;
  }

  const name = names[`${entry.entityType}:${entry.entityId}`] ?? metaString(meta, 'name', 'title', 'label', 'email');
  const parts = [name ? `${type} « ${clip(name)} »` : `${type} ${entry.entityId.slice(0, 8)}`];
  if (entry.action === 'REQUEST_STATUS') {
    const from = label(historyCopy.requestStatus, meta.from);
    const to = label(historyCopy.requestStatus, meta.to);
    if (from && to) parts.push(`${from} → ${to}`);
  } else if (entry.action === 'USER_ROLE') {
    const from = roleLabel(meta.from);
    const to = roleLabel(meta.to);
    if (from && to) parts.push(`${from} → ${to}`);
  } else if (entry.action === 'USER_INVITE' && roleLabel(meta.role)) {
    parts.push(roleLabel(meta.role)!);
  } else if (entry.action === 'SCHEDULE' && typeof meta.publishAt === 'string') {
    parts.push(formatDateTime(meta.publishAt));
  }
  if (version) parts.push(`v${version}`);
  return parts.join(' · ');
}

/** Version ouverte sans filtre (après une restauration, la nouvelle version peut ne pas correspondre aux filtres). */
export const versionHref = (id: number): string => `${cmsRoutes.history}?version=${id}`;
