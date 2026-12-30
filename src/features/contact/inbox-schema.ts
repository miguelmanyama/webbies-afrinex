import { z } from 'zod';
import { format } from 'date-fns';
import { formatTime, inDouala } from '@/core/utils/dates';
import type { RequestStatus } from '@/generated/prisma/enums';

/** Boîte de réception des demandes (US-160 → US-164) : filtres d'URL et changements de statut. */
export const requestStatuses = ['NEW', 'HANDLED', 'ARCHIVED'] as const satisfies readonly RequestStatus[];

export const INBOX_PAGE_SIZE = 25;

/** Valeur d'URL de chaque onglet (`?statut=traite`). */
export const statusParams = { NEW: 'nouveau', HANDLED: 'traite', ARCHIVED: 'archive' } as const satisfies Record<RequestStatus, string>;
const statusFromParam = Object.fromEntries(Object.entries(statusParams).map(([k, v]) => [v, k])) as Record<string, RequestStatus>;

const requestId = z.string().regex(/^[A-Za-z0-9_-]{8,64}$/, 'Identifiant invalide');

export const inboxFiltersSchema = z.object({
  statut: z
    .string()
    .optional()
    .transform((v) => (v && statusFromParam[v]) || 'NEW')
    .catch('NEW' as const),
  q: z
    .string()
    .trim()
    .max(100)
    .optional()
    .catch(undefined)
    .transform((v) => (v && v.length >= 2 ? v : undefined)),
  page: z.coerce.number().int().min(1).max(10_000).catch(1).default(1),
  demande: requestId.optional().catch(undefined),
});
export type InboxFilters = { status: RequestStatus; q?: string; page: number; selected?: string };

export function parseInboxFilters(raw: Record<string, unknown>): InboxFilters {
  const f = inboxFiltersSchema.parse(raw);
  return { status: f.statut as RequestStatus, q: f.q, page: f.page, selected: f.demande };
}

/** US-162 / US-163 : seuls les passages vers Traité ou Archivé sont proposés. */
export const setStatusSchema = z.object({ id: requestId, status: z.enum(['HANDLED', 'ARCHIVED']) });

/** US-163 CA1 : « Archiver » depuis Nouveau et Traité ; « Marquer traité » depuis Nouveau. */
export function allowedTransitions(status: RequestStatus): Array<'HANDLED' | 'ARCHIVED'> {
  if (status === 'NEW') return ['HANDLED', 'ARCHIVED'];
  if (status === 'HANDLED') return ['ARCHIVED'];
  return [];
}

/** URL de la boîte de réception avec les filtres courants modifiés (US-160 : état dans l'URL). */
export function inboxHref(base: string, current: InboxFilters, patch: Partial<{ status: RequestStatus; q: string | null; page: number | null; selected: string | null }>): string {
  const status = patch.status ?? current.status;
  const q = patch.q === undefined ? current.q : patch.q;
  const page = patch.page === undefined ? current.page : patch.page;
  const selected = patch.selected === undefined ? current.selected : patch.selected;
  const params = new URLSearchParams();
  if (status !== 'NEW') params.set('statut', statusParams[status]);
  if (q) params.set('q', q);
  if (page && page > 1) params.set('page', String(page));
  if (selected) params.set('demande', selected);
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

/** US-164 CA1 : objet imposé de la réponse. */
export const REPLY_SUBJECT = 'Votre demande Afrinex';
export const mailtoHref = (email: string) => `mailto:${email}?subject=${encodeURIComponent(REPLY_SUBJECT)}`;
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

/** Extrait d'une ligne de la liste (US-160 CA2). */
export const excerpt = (message: string, max = 90): string => {
  const flat = message.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat;
};

/** Heure de réception dans la liste (US-160 CA2) : « 09:47 » aujourd'hui, « Hier », sinon « 12/01 ». */
export function receivedLabel(iso: string, now: Date, yesterdayLabel: string): string {
  const day = (d: Date | string) => format(inDouala(d), 'yyyy-MM-dd');
  if (day(iso) === day(now)) return formatTime(iso);
  if (day(iso) === day(new Date(now.getTime() - 86_400_000))) return yesterdayLabel;
  return format(inDouala(iso), 'dd/MM');
}
