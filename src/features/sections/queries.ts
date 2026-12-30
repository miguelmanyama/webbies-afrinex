import 'server-only';
import type { MediaPickerItem } from '@/components/cms/AfxMediaPicker';
import { sectionKindLabels } from '@/config/site';
import { getPickerItems } from '@/features/media/queries';
import { sectionSchemas } from '@/features/site/schema';
import type { SectionKind } from '@/generated/prisma/enums';
import { db } from '@/server/db';
import { collectMediaRefs } from '@/server/media/usage';
import { blockNumber, sectionLabel, sectionStatus } from './rules';

/** Lectures CMS des sections (US-080 → US-084). À appeler après le contrôle d'accès. */

export type SectionListItem = {
  id: string;
  number: string;
  kind: SectionKind;
  label: string;
  status: ReturnType<typeof sectionStatus>;
  visible: boolean;
};

export async function listSections(): Promise<SectionListItem[]> {
  const rows = await db.section.findMany({
    orderBy: [{ position: 'asc' }, { id: 'asc' }],
    select: { id: true, kind: true, visible: true, status: true, data: true, draftData: true, publishAt: true },
  });
  return rows.map((r, i) => ({
    id: r.id,
    number: blockNumber(i),
    kind: r.kind,
    label: sectionLabel(r.kind, r.draftData ?? r.data),
    status: sectionStatus(r),
    visible: r.visible,
  }));
}

export type SectionDetail = {
  id: string;
  kind: SectionKind;
  kindLabel: string;
  number: string;
  label: string;
  status: ReturnType<typeof sectionStatus>;
  visible: boolean;
  published: boolean;
  hasDraft: boolean;
  /** Contenu publié (pour « Annuler les modifications ») et contenu à éditer (brouillon sinon publié). */
  publishedData: Record<string, unknown>;
  editData: Record<string, unknown>;
  publishAt: string | null;
  unpublishAt: string | null;
  /** Dernier enregistrement du brouillon (journal), pour l'indicateur « enregistré à HH:MM ». */
  savedAt: string | null;
  /** Médias référencés par le publié et le brouillon, pour l'aperçu des champs sans aller-retour. */
  media: Record<string, MediaPickerItem>;
};

const asObject = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** Contenu prêt pour le formulaire : valeurs par défaut du schéma appliquées si le contenu est valide. */
function formData(kind: SectionKind, raw: unknown): Record<string, unknown> {
  const parsed = sectionSchemas[kind].safeParse(raw);
  return parsed.success ? (parsed.data as Record<string, unknown>) : asObject(raw);
}

export async function getSectionDetail(id: string): Promise<SectionDetail | null> {
  const [row, ordered] = await Promise.all([
    db.section.findUnique({
      where: { id },
      select: { id: true, kind: true, visible: true, status: true, data: true, draftData: true, publishAt: true, unpublishAt: true },
    }),
    db.section.findMany({ orderBy: [{ position: 'asc' }, { id: 'asc' }], select: { id: true } }),
  ]);
  if (!row) return null;

  const hasDraft = row.draftData !== null;
  const [media, lastDraft] = await Promise.all([
    getPickerItems(collectMediaRefs([row.data, row.draftData]).map((r) => r.mediaId)),
    hasDraft
      ? db.auditLog.findFirst({ where: { entityType: 'Section', entityId: id, action: 'DRAFT' }, orderBy: { createdAt: 'desc' }, select: { createdAt: true } })
      : null,
  ]);

  return {
    id: row.id,
    kind: row.kind,
    kindLabel: sectionKindLabels[row.kind],
    number: blockNumber(Math.max(0, ordered.findIndex((s) => s.id === id))),
    label: sectionLabel(row.kind, row.draftData ?? row.data),
    status: sectionStatus(row),
    visible: row.visible,
    published: row.status === 'PUBLISHED',
    hasDraft,
    publishedData: formData(row.kind, row.data),
    editData: formData(row.kind, row.draftData ?? row.data),
    publishAt: row.publishAt?.toISOString() ?? null,
    unpublishAt: row.unpublishAt?.toISOString() ?? null,
    savedAt: lastDraft?.createdAt.toISOString() ?? null,
    media,
  };
}
