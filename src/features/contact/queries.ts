import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import type { RequestStatus } from '@/generated/prisma/enums';
import { db } from '@/server/db';
import { excerpt, INBOX_PAGE_SIZE, requestStatuses } from './inbox-schema';

/**
 * Lectures CMS des demandes de contact : compteur de la barre latérale (US-160 CA4) et
 * boîte de réception (onglets, recherche, pagination — US-160 → US-164). À appeler après le contrôle d'accès.
 */
export function countNewRequests(): Promise<number> {
  return db.contactRequest.count({ where: { status: 'NEW' } });
}

export type RequestListItem = { id: string; name: string; company: string; excerpt: string; status: RequestStatus; createdAt: string };

export type RequestDetail = {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string | null;
  message: string;
  status: RequestStatus;
  createdAt: string;
};

export type InboxPage = { items: RequestListItem[]; counts: Record<RequestStatus, number>; total: number; page: number; pageCount: number };

function searchWhere(q?: string): Prisma.ContactRequestWhereInput {
  if (!q) return {};
  const contains = { contains: q, mode: 'insensitive' as const };
  return { OR: [{ name: contains }, { company: contains }, { email: contains }] };
}

export async function listRequests(filters: { status: RequestStatus; q?: string; page: number }): Promise<InboxPage> {
  const search = searchWhere(filters.q);
  const where = { ...search, status: filters.status };
  const [grouped, total] = await Promise.all([
    db.contactRequest.groupBy({ by: ['status'], where: search, _count: { _all: true } }),
    db.contactRequest.count({ where }),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / INBOX_PAGE_SIZE));
  const page = Math.min(filters.page, pageCount);
  const rows = await db.contactRequest.findMany({
    where,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: (page - 1) * INBOX_PAGE_SIZE,
    take: INBOX_PAGE_SIZE,
    select: { id: true, name: true, company: true, message: true, status: true, createdAt: true },
  });
  const counts = Object.fromEntries(requestStatuses.map((s) => [s, 0])) as Record<RequestStatus, number>;
  for (const g of grouped) counts[g.status] = g._count._all;
  return {
    items: rows.map((r) => ({ id: r.id, name: r.name, company: r.company, excerpt: excerpt(r.message), status: r.status, createdAt: r.createdAt.toISOString() })),
    counts,
    total,
    page,
    pageCount,
  };
}

export async function getRequest(id: string): Promise<RequestDetail | null> {
  const r = await db.contactRequest.findUnique({
    where: { id },
    select: { id: true, name: true, company: true, email: true, phone: true, message: true, status: true, createdAt: true },
  });
  return r ? { ...r, createdAt: r.createdAt.toISOString() } : null;
}

/** Dernières demandes (tableau de bord, US-071). */
export async function latestRequests(limit: number): Promise<RequestListItem[]> {
  const rows = await db.contactRequest.findMany({
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: { id: true, name: true, company: true, message: true, status: true, createdAt: true },
  });
  return rows.map((r) => ({ id: r.id, name: r.name, company: r.company, excerpt: excerpt(r.message, 70), status: r.status, createdAt: r.createdAt.toISOString() }));
}
