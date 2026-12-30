import 'server-only';
import type { Prisma } from '@/generated/prisma/client';
import { Conflict, NotFound } from '@/core/errors';
import { audit } from '@/server/audit';
import { db } from '@/server/db';
import { createVersion, snapshotMediaIds, type SiteSnapshot } from './snapshot';

const json = (v: unknown) => v as Prisma.InputJsonValue;

/**
 * Restauration non destructive (US-232) : l'état publié d'une version est réappliqué et
 * produit une **nouvelle** version (`restoredFrom`). Les brouillons en cours sont conservés ;
 * les éléments publiés absents de la version repassent en brouillon (jamais supprimés).
 * Refusée si un média de la version a été supprimé depuis.
 */
export async function restoreVersion(versionId: number, userId: string): Promise<{ versionId: number; pageBytes: number; overBudget: boolean }> {
  const source = await db.version.findUnique({ where: { id: versionId } });
  if (!source) throw new NotFound('Version introuvable', { versionId });
  const snap = source.snapshot as unknown as SiteSnapshot;

  const mediaIds = snapshotMediaIds(snap);
  const present = new Set(
    (await db.media.findMany({ where: { id: { in: mediaIds } }, select: { id: true } })).map((m) => m.id),
  );
  const missing = mediaIds.filter((id) => !present.has(id));
  if (missing.length) {
    throw new Conflict('Restauration impossible : un ou plusieurs médias de cette version ont été supprimés', { missing });
  }

  return db.$transaction(
    async (tx) => {
      // Sections (et leurs animations)
      const sectionIds = snap.sections.map((s) => s.id);
      await tx.section.updateMany({ where: { status: 'PUBLISHED', id: { notIn: sectionIds } }, data: { status: 'DRAFT' } });
      for (const s of snap.sections) {
        const fields = {
          kind: s.kind as Prisma.SectionCreateInput['kind'],
          position: s.position,
          visible: s.visible,
          animationsEnabled: s.animationsEnabled,
          data: json(s.data),
          status: 'PUBLISHED' as const,
          publishAt: null,
          unpublishAt: null,
        };
        await tx.section.upsert({ where: { id: s.id }, create: { id: s.id, ...fields }, update: fields });
        await tx.animationSetting.deleteMany({ where: { sectionId: s.id } });
        if (s.animations.length) {
          await tx.animationSetting.createMany({
            data: s.animations.map((a) => ({ sectionId: s.id, elementKey: a.elementKey, preset: a.preset, params: json(a.params), enabled: a.enabled })),
          });
        }
      }

      // Produits
      await tx.product.updateMany({ where: { status: 'PUBLISHED', id: { notIn: snap.products.map((p) => p.id) } }, data: { status: 'DRAFT' } });
      for (const p of snap.products) {
        const fields = { position: p.position, data: json(p.data), status: 'PUBLISHED' as const };
        await tx.product.upsert({ where: { id: p.id }, create: { id: p.id, ...fields }, update: fields });
      }

      // Projets
      await tx.project.updateMany({ where: { status: 'PUBLISHED', id: { notIn: snap.projects.map((p) => p.id) } }, data: { status: 'DRAFT' } });
      for (const p of snap.projects) {
        const fields = {
          position: p.position,
          data: json(p.data),
          previewMode: p.previewMode as 'LIVE' | 'FALLBACK',
          fallbackMediaId: p.fallbackMediaId,
          status: 'PUBLISHED' as const,
        };
        await tx.project.upsert({ where: { id: p.id }, create: { id: p.id, ...fields }, update: fields });
      }

      // Partenaires et arguments
      await tx.partner.updateMany({ where: { status: 'PUBLISHED', id: { notIn: snap.partners.map((p) => p.id) } }, data: { status: 'DRAFT' } });
      for (const { id, ...p } of snap.partners) {
        await tx.partner.upsert({ where: { id }, create: { id, ...p, status: 'PUBLISHED' }, update: { ...p, status: 'PUBLISHED' } });
      }
      await tx.reason.updateMany({ where: { status: 'PUBLISHED', id: { notIn: snap.reasons.map((r) => r.id) } }, data: { status: 'DRAFT' } });
      for (const { id, ...r } of snap.reasons) {
        await tx.reason.upsert({ where: { id }, create: { id, ...r, status: 'PUBLISHED' }, update: { ...r, status: 'PUBLISHED' } });
      }

      // Scènes 3D (versions récentes seulement : les anciennes ne les décrivent pas, elles restent inchangées)
      if (snap.scenes) {
        const present = new Set(sectionIds);
        const keep = snap.scenes.filter((s) => present.has(s.sectionId));
        await tx.scene3D.updateMany({ where: { status: 'PUBLISHED', id: { notIn: keep.map((s) => s.id) } }, data: { status: 'DRAFT' } });
        for (const { id, sectionId, lighting, cameras, ...rest } of keep) {
          const fields = { ...rest, lighting: lighting as 'DAWN' | 'NOON' | 'DUSK', cameras: json(cameras), status: 'PUBLISHED' as const };
          // Une scène par chapitre : une autre scène du même chapitre est remplacée.
          await tx.scene3D.deleteMany({ where: { sectionId, NOT: { id } } });
          await tx.scene3D.upsert({ where: { id }, create: { id, sectionId, ...fields }, update: fields });
        }
      }

      // Thème actif
      if (snap.theme) {
        const t = snap.theme;
        await tx.theme.updateMany({ where: { isActive: true, NOT: { id: t.id } }, data: { isActive: false } });
        await tx.theme.upsert({
          where: { id: t.id },
          create: { id: t.id, name: t.name, tokens: json(t.tokens), status: 'PUBLISHED', isActive: true },
          update: { name: t.name, tokens: json(t.tokens), status: 'PUBLISHED', isActive: true, publishAt: null },
        });
      }

      // Réglages du site
      if (snap.settings) {
        const { seo, ...rest } = snap.settings;
        await tx.siteSettings.update({ where: { id: 1 }, data: { ...rest, seo: json(seo) } });
      }

      const { versionId: newId, weight } = await createVersion(tx, {
        summary: `Restauration de la v${versionId}`,
        authorId: userId,
        restoredFrom: versionId,
      });
      await audit(tx, { userId, action: 'RESTORE', entityType: 'Version', entityId: String(versionId), meta: { version: newId } });
      return { versionId: newId, pageBytes: weight.pageBytes, overBudget: weight.overBudget };
    },
    { timeout: 30_000, maxWait: 10_000 },
  );
}
