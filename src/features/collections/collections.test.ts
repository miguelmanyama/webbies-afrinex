// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { fallbackProblem, isBlockingRefusal, sameUrl } from '@/features/projects/rules';
import { canAddReason, canDeleteReason } from '@/features/reasons/schema';
import { appendPosition, draftOrder, reorderDraft, requestDelete } from '@/server/content/collections';
import type { DbClient } from '@/server/db';
import { issuesToErrors } from './form-errors';

type Item = { id: string; position: number; draftPosition: number | null; status: 'DRAFT' | 'PUBLISHED'; pendingDelete: boolean };

/** Base simulée : une collection de produits + journal + usages de médias. */
function fakeDb(items: Item[]) {
  const rows = items.map((i) => ({ ...i }));
  const audits: Array<{ action: string; entityId: string; meta?: unknown }> = [];
  const product = {
    findMany: vi.fn(async () => rows.map(({ id, position, draftPosition }) => ({ id, position, draftPosition }))),
    findUnique: vi.fn(async ({ where }: { where: { id: string } }) => rows.find((r) => r.id === where.id) ?? null),
    update: vi.fn(async ({ where, data }: { where: { id: string }; data: Partial<Item> }) => Object.assign(rows.find((r) => r.id === where.id)!, data)),
    delete: vi.fn(async ({ where }: { where: { id: string } }) => rows.splice(rows.findIndex((r) => r.id === where.id), 1)),
  };
  const tx = {
    product,
    auditLog: { create: vi.fn(async ({ data }: { data: (typeof audits)[number] }) => void audits.push(data)) },
    mediaUsage: { deleteMany: vi.fn(async () => ({ count: 0 })) },
  } as unknown as DbClient;
  return { tx, rows, audits, product };
}

const item = (id: string, position: number, extra: Partial<Item> = {}): Item => ({ id, position, draftPosition: null, status: 'PUBLISHED', pendingDelete: false, ...extra });

describe('appendPosition (US-090 CA3)', () => {
  it('place un nouvel élément après le dernier', async () => {
    const { tx } = fakeDb([item('a', 0), item('b', 1)]);
    expect(await appendPosition(tx, 'Product')).toEqual({ position: 2, draftPosition: null });
  });
  it('le place aussi en dernier dans un ordre en brouillon existant', async () => {
    const { tx } = fakeDb([item('a', 0, { draftPosition: 1 }), item('b', 1, { draftPosition: 0 })]);
    expect(await appendPosition(tx, 'Product')).toEqual({ position: 2, draftPosition: 2 });
  });
  it('commence à 0 dans une collection vide', async () => {
    expect(await appendPosition(fakeDb([]).tx, 'Product')).toEqual({ position: 0, draftPosition: null });
  });
});

describe('reorderDraft (US-093)', () => {
  it('enregistre le nouvel ordre en brouillon, sans toucher aux positions publiées, et le journalise', async () => {
    const { tx, rows, audits } = fakeDb([item('a', 0), item('b', 1), item('c', 2)]);
    await reorderDraft(tx, 'Product', ['c', 'a', 'b'], 'u1');
    expect(rows.map((r) => [r.id, r.position, r.draftPosition])).toEqual([['a', 0, 1], ['b', 1, 2], ['c', 2, 0]]);
    expect(draftOrder(rows).map((r) => r.id)).toEqual(['c', 'a', 'b']);
    expect(audits).toEqual([expect.objectContaining({ action: 'REORDER', entityId: 'Product' })]);
  });
  it('ne fait rien si l’ordre est inchangé', async () => {
    const { tx, audits, product } = fakeDb([item('a', 0), item('b', 1)]);
    await reorderDraft(tx, 'Product', ['a', 'b'], 'u1');
    expect(product.update).not.toHaveBeenCalled();
    expect(audits).toHaveLength(0);
  });
  it('refuse une liste qui ne correspond plus à la collection', async () => {
    const { tx } = fakeDb([item('a', 0), item('b', 1)]);
    await expect(reorderDraft(tx, 'Product', ['a'], 'u1')).rejects.toThrow(/rechargez/);
    await expect(reorderDraft(tx, 'Product', ['a', 'x'], 'u1')).rejects.toThrow(/rechargez/);
    await expect(reorderDraft(tx, 'Product', ['a', 'a'], 'u1')).rejects.toThrow(/rechargez/);
  });
});

describe('requestDelete (US-092)', () => {
  it('supprime immédiatement un élément jamais publié', async () => {
    const { tx, rows, audits } = fakeDb([item('a', 0, { status: 'DRAFT' })]);
    expect(await requestDelete(tx, 'Product', 'a', { userId: 'u1', label: 'Stock' })).toBe('deleted');
    expect(rows).toHaveLength(0);
    expect(audits[0]).toMatchObject({ action: 'DELETE', entityId: 'a' });
  });
  it('demande la suppression d’un élément publié : appliquée à la publication suivante (CA2)', async () => {
    const { tx, rows, audits } = fakeDb([item('a', 0)]);
    expect(await requestDelete(tx, 'Product', 'a', { userId: 'u1', label: 'Stock' })).toBe('pending');
    expect(rows[0].pendingDelete).toBe(true);
    expect(audits[0]).toMatchObject({ action: 'DELETE', meta: { label: 'Stock', pending: true } });
  });
  it('refuse un élément inconnu', async () => {
    await expect(requestDelete(fakeDb([]).tx, 'Product', 'x', { userId: 'u1', label: '' })).rejects.toThrow(/introuvable/);
  });
});

describe('arguments : 3 à 6 (US-104 CA3, US-106 CA2)', () => {
  it('ajout refusé à partir de 6, suppression refusée à 3', () => {
    expect([5, 6].map(canAddReason)).toEqual([true, false]);
    expect([3, 4].map(canDeleteReason)).toEqual([false, true]);
  });
});

describe('aperçu de secours (US-112)', () => {
  const MB = 1024 * 1024;
  const image = { type: 'IMAGE' as const, mime: 'image/webp', bytes: 2 * MB, width: 1920, height: 1080, durationMs: null };
  const video = { type: 'VIDEO' as const, mime: 'video/mp4', bytes: 3 * MB, width: 1280, height: 720, durationMs: 8000 };

  it('accepte une image 16:9 et une vidéo MP4 courte de 5 Mo au plus', () => {
    expect(fallbackProblem(image)).toBeNull();
    expect(fallbackProblem(video)).toBeNull();
  });
  it('refuse une image hors format ou trop lourde', () => {
    expect(fallbackProblem({ ...image, width: 1000, height: 1000 })).toMatch(/16:9/);
    expect(fallbackProblem({ ...image, bytes: 6 * MB })).toMatch(/trop lourd/);
  });
  it('refuse une vidéo trop longue, trop lourde ou non MP4', () => {
    expect(fallbackProblem({ ...video, durationMs: 12_000 })).toMatch(/trop longue/);
    expect(fallbackProblem({ ...video, durationMs: null })).toMatch(/trop longue/);
    expect(fallbackProblem({ ...video, bytes: 6 * MB })).toMatch(/trop lourd/);
    expect(fallbackProblem({ ...video, mime: 'video/webm' })).toMatch(/MP4/);
  });
  it('refuse les autres types de médias', () => {
    expect(fallbackProblem({ ...image, type: 'ICON' })).toMatch(/image ou une vidéo/);
  });
});

describe('vérification d’intégration (US-111, US-113 CA2)', () => {
  it('compare les URL sans casse ni barre finale', () => {
    expect(sameUrl('https://Mboa.cm/', 'https://mboa.cm')).toBe(true);
    expect(sameUrl('https://mboa.cm', 'https://mboa.cm/boutique')).toBe(false);
    expect(sameUrl('', 'https://mboa.cm')).toBe(false);
  });
  it('seules une URL invalide ou une adresse privée bloquent l’enregistrement (CA3)', () => {
    expect(['INVALID_URL', 'BLOCKED_ADDRESS', 'FRAME_REFUSED', 'TIMEOUT'].map(isBlockingRefusal)).toEqual([true, true, false, false]);
  });
});

describe('issuesToErrors', () => {
  it('garde la première erreur de chaque champ', () => {
    expect(
      issuesToErrors([
        { path: ['name'], message: 'Le nom est obligatoire' },
        { path: ['name'], message: 'autre' },
        { path: [], message: 'global' },
      ]),
    ).toEqual({ name: 'Le nom est obligatoire', _form: 'global' });
  });
});
