import { z } from 'zod';
import type { AuditAction } from '@/server/audit';
import { contentTypes, historyCopy, type ContentType } from './copy';

/**
 * Filtres de l'historique lus dans l'URL (US-230 CA3, US-233 CA3) et entrée de la restauration (US-232).
 * Une valeur d'URL invalide retombe silencieusement sur sa valeur par défaut.
 */
export const historyTabs = ['versions', 'journal'] as const;
export type HistoryTab = (typeof historyTabs)[number];

export const VERSIONS_PAGE_SIZE = 20;
export const AUDIT_PAGE_SIZE = 50;

/** Valeur d'URL de l'auteur « Système » (tâche planifiée, `authorId` / `userId` nuls). */
export const SYSTEM_PARAM = 'systeme';

export const auditActions = Object.keys(historyCopy.actions) as AuditAction[];

const userParam = z.union([z.literal(SYSTEM_PARAM), z.string().regex(/^[A-Za-z0-9_-]{1,64}$/)]);
const dayParam = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const opt = <T extends z.ZodType>(s: T) => s.optional().catch(undefined);

export const historySearchSchema = z.object({
  onglet: z.enum(historyTabs).catch('versions').default('versions'),
  type: opt(z.enum(contentTypes)),
  auteur: opt(userParam),
  version: opt(z.coerce.number().int().positive().max(2_147_483_647)),
  utilisateur: opt(userParam),
  action: opt(z.enum(auditActions as [AuditAction, ...AuditAction[]])),
  du: opt(dayParam),
  au: opt(dayParam),
  page: z.coerce.number().int().min(1).max(10_000).catch(1).default(1),
});

export type VersionFilters = { type?: ContentType; author?: string; page: number; selected?: number };
export type AuditFilters = { user?: string; action?: AuditAction; from?: string; to?: string; page: number };
export type HistoryFilters = { tab: HistoryTab; versions: VersionFilters; audit: AuditFilters };

export function parseHistoryFilters(raw: Record<string, unknown>): HistoryFilters {
  const f = historySearchSchema.parse(raw);
  return {
    tab: f.onglet,
    versions: { type: f.type, author: f.auteur, page: f.page, selected: f.version },
    audit: { user: f.utilisateur, action: f.action, from: f.du, to: f.au, page: f.page },
  };
}

/** US-232 : restauration d'une version. */
export const restoreSchema = z.object({ versionId: z.coerce.number().int().positive().max(2_147_483_647) });
