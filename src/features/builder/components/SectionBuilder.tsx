'use client';
import { Copy, Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { AfxConfirmDialog } from '@/components/cms/AfxConfirmDialog';
import { AfxPublishBar } from '@/components/cms/AfxPublishBar';
import { AfxSortableList } from '@/components/cms/AfxSortableList';
import { AfxStatusBadge } from '@/components/cms/AfxStatusBadge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { apiRoutes, cmsRoutes } from '@/config/routes';
import { sectionKindLabels } from '@/config/site';
import { cn } from '@/core/utils/cn';
import { publishOne } from '@/features/preview/actions';
import { reportPublish } from '@/features/preview/feedback';
import { LAYOUT_ID } from '@/features/preview/rules';
import { addFromTemplate, deleteSection, duplicateSection, reorderSections, toggleVisibility } from '../actions';
import { builderCopy as t } from '../copy';
import type { BuilderData, BuilderItem } from '../queries';
import { canDuplicate, type TemplateKind } from '../rules';
import { TemplateGallery } from './TemplateGallery';

type Props = { data: BuilderData; canEditContent: boolean };

/**
 * Constructeur (page CMS #15) : ordre par glisser-déposer ou clavier (US-220), interrupteur « Visible »
 * (US-221), galerie de modèles (US-222), duplication (US-223). « Publier » publie la mise en page.
 */
export function SectionBuilder({ data, canEditContent }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [pending, start] = useTransition();
  const [publishing, startPublish] = useTransition();
  const selected = data.items.find((i) => i.id === selectedId) ?? null;

  const run = (fn: () => Promise<{ ok: boolean; error?: { message: string } }>, success: string) =>
    start(async () => {
      const r = await fn();
      if (r.ok) toast.success(success);
      else toast.error(r.error?.message ?? '');
    });

  const add = (kind: TemplateKind) =>
    start(async () => {
      const r = await addFromTemplate({ kind, afterId: selected?.id ?? null });
      if (!r.ok) return void toast.error(r.error.message);
      setGalleryOpen(false);
      setSelectedId(r.data.id);
      toast.success(t.added);
    });

  return (
    <div className="flex flex-col">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <p className="text-sm text-muted-foreground">{selected ? t.addTo(selected.label) : t.galleryIntro}</p>
        <Button type="button" className="ml-auto" onClick={() => setGalleryOpen(true)} disabled={pending}>
          <Plus aria-hidden />
          {t.add}
        </Button>
      </div>

      <AfxSortableList
        aria-label={t.listLabel}
        items={data.items}
        getLabel={(i) => i.label}
        isFixed={(i) => i.fixed}
        disabled={pending}
        onReorder={async (ids) => {
          const r = await reorderSections({ ids });
          if (!r.ok) {
            toast.error(r.error.message);
            return false;
          }
          toast.success(t.orderSaved);
        }}
        renderItem={(item) => (
          <Row
            item={item}
            selected={item.id === selectedId}
            onSelect={() => setSelectedId(item.id === selectedId ? null : item.id)}
            canEditContent={canEditContent}
            busy={pending}
            onVisible={(visible) => run(() => toggleVisibility({ id: item.id, visible }), t.visibilitySaved)}
            onDuplicate={() =>
              start(async () => {
                const r = await duplicateSection({ id: item.id });
                if (!r.ok) return void toast.error(r.error.message);
                setSelectedId(r.data.id);
                toast.success(t.duplicateDone);
              })
            }
            onDelete={async () => {
              const r = await deleteSection({ id: item.id });
              if (r.ok) toast.success(t.deleteDone);
              else toast.error(r.error.message);
              return r.ok;
            }}
          />
        )}
      />
      <p className="mt-3 text-xs text-muted-foreground">{t.publishHint}</p>

      <AfxPublishBar
        className="mt-6"
        status={data.layoutPending ? 'DRAFT' : 'PUBLISHED'}
        saving={pending}
        previewHref={apiRoutes.previewEnable}
        onPublish={() => startPublish(async () => void reportPublish(await publishOne({ type: 'Layout', id: LAYOUT_ID })))}
        publishing={publishing}
        publishDisabledReason={data.layoutPending ? null : t.nothingToPublish}
      />

      <Dialog open={galleryOpen} onOpenChange={setGalleryOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{t.galleryTitle}</DialogTitle>
            <DialogDescription>{selected ? t.addTo(selected.label) : t.galleryIntro}</DialogDescription>
          </DialogHeader>
          <TemplateGallery onPick={add} disabled={pending} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

type RowProps = {
  item: BuilderItem;
  selected: boolean;
  onSelect: () => void;
  canEditContent: boolean;
  busy: boolean;
  onVisible: (v: boolean) => void;
  onDuplicate: () => void;
  onDelete: () => Promise<boolean>;
};

function Row({ item, selected, onSelect, canEditContent, busy, onVisible, onDuplicate, onDelete }: RowProps) {
  const switchId = `builder-visible-${item.id}`;
  return (
    <div className={cn('flex min-w-0 flex-1 flex-wrap items-center gap-3', !item.visible && 'opacity-60')}>
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        title={t.select}
        className={cn(
          'flex min-w-0 flex-1 flex-col items-start rounded-sm px-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring',
          selected && 'text-primary',
        )}
      >
        <span className="truncate text-sm font-medium text-foreground">{item.label}</span>
        <span className="text-xs text-muted-foreground">
          {sectionKindLabels[item.kind]}
          {selected && ` · ${t.selected}`}
          {item.fixed && ` · ${item.kind === 'HERO' ? t.fixedFirst : t.fixedLast}`}
        </span>
      </button>
      <AfxStatusBadge status={item.status} />
      {!item.visible && <span className="text-xs text-muted-foreground">{t.hidden}</span>}
      <div className="flex items-center gap-2">
        {item.fixed ? (
          <Lock className="size-4 text-muted-foreground" aria-label={t.fixedVisible} />
        ) : (
          <Switch id={switchId} checked={item.visible} onCheckedChange={onVisible} disabled={busy} aria-label={`${t.visible} · ${item.label}`} />
        )}
        <label htmlFor={item.fixed ? undefined : switchId} className="text-xs text-muted-foreground">
          {t.visible}
        </label>
      </div>
      <div className="flex items-center gap-0.5">
        {canEditContent && (
          <Button asChild variant="ghost" size="icon-xs" aria-label={`${t.edit} · ${item.label}`}>
            <Link href={cmsRoutes.section(item.id)}>
              <Pencil aria-hidden />
            </Link>
          </Button>
        )}
        {canDuplicate(item.kind) && (
          <Button type="button" variant="ghost" size="icon-xs" onClick={onDuplicate} disabled={busy} aria-label={`${t.duplicate} · ${item.label}`}>
            <Copy aria-hidden />
          </Button>
        )}
        {!item.fixed && (
          <AfxConfirmDialog
            title={t.deleteTitle(item.label)}
            description={item.live ? t.deleteRefused : t.deleteConfirm}
            tone="destructive"
            confirmLabel={t.delete}
            onConfirm={onDelete}
            trigger={
              <Button type="button" variant="ghost" size="icon-xs" disabled={busy || item.live} aria-label={`${t.delete} · ${item.label}`} title={item.live ? t.deleteRefused : undefined}>
                <Trash2 aria-hidden />
              </Button>
            }
          />
        )}
      </div>
    </div>
  );
}
