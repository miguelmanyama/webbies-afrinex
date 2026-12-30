'use client';
import { RotateCcw, Save, Send, Trash2, Undo2 } from 'lucide-react';
import { useState, useTransition, type ReactNode } from 'react';
import { toast } from 'sonner';
import { AfxConfirmDialog } from '@/components/cms/AfxConfirmDialog';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import type { ActionResult } from '@/core/action-result';
import { discardChange, publishOne } from '@/features/preview/actions';
import { reportPublish, reportResult } from '@/features/preview/feedback';
import { cancelCollectionDelete, deleteCollectionItem } from '../actions';
import { collectionsCopy } from '../copy';
import type { CollectionKind, ItemState } from '../schema';
import { ItemStatus } from './ItemStatus';

export type SaveResult = ActionResult<{ id: string; created: boolean }>;
export type FieldErrors = Record<string, string | undefined>;

/**
 * Enregistrement en brouillon puis, si demandé, publication de l'élément (US-132) :
 * « Publier » enregistre d'abord la saisie, pour ne jamais publier un état différent de l'écran.
 */
export function useItemSave(type: CollectionKind, onDone: (id: string) => void) {
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<FieldErrors>({});

  function submit(save: () => Promise<SaveResult>, opts: { publish?: boolean } = {}) {
    startTransition(async () => {
      const result = await save();
      if (!result.ok) {
        const fe = result.error.fieldErrors ?? {};
        setErrors(Object.fromEntries(Object.entries(fe).map(([k, v]) => [k, v[0]])));
        toast.error(result.error.message);
        return;
      }
      setErrors({});
      if (opts.publish) {
        if (reportPublish(await publishOne({ type, id: result.data.id }))) onDone(result.data.id);
        return;
      }
      toast.success(result.data.created ? collectionsCopy.created : collectionsCopy.saved);
      onDone(result.data.id);
    });
  }

  return { pending, errors, setErrors, submit };
}

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  type: CollectionKind;
  /** `null` : création. */
  state: ItemState | null;
  /** Nom de l'élément (confirmation nominative de suppression, US-092 CA1). */
  label: string;
  formId: string;
  pending: boolean;
  onPublish: () => void;
  /** Raison bloquant la publication (aperçu de secours manquant…), affichée sous les boutons. */
  publishBlockedReason?: string | null;
  /** Raison bloquant la suppression (minimum d'arguments…), affichée en infobulle et en clair. */
  deleteBlockedReason?: string | null;
  children: ReactNode;
};

/** Panneau d'édition d'un élément de collection (wireframe 03) : formulaire + barre d'actions commune. */
export function ItemSheet({
  open,
  onOpenChange,
  title,
  description,
  type,
  state,
  label,
  formId,
  pending,
  onPublish,
  publishBlockedReason,
  deleteBlockedReason,
  children,
}: Props) {
  const [busy, startTransition] = useTransition();
  const disabled = pending || busy;
  const close = () => onOpenChange(false);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 sm:max-w-lg">
        <SheetHeader className="border-b border-border">
          <SheetTitle className="pr-8">{title}</SheetTitle>
          {description && <SheetDescription>{description}</SheetDescription>}
          {state && <ItemStatus state={state} className="mt-1" />}
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-4 py-5">{children}</div>

        <footer className="flex flex-col gap-2 border-t border-border px-4 py-3">
          {publishBlockedReason && <p className="text-xs text-warning">{publishBlockedReason}</p>}
          <div className="flex flex-wrap items-center gap-2">
            {state?.pendingDelete ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={() => startTransition(async () => void reportResult(await cancelCollectionDelete({ type, id: state.id }), collectionsCopy.deleteCancelled))}
              >
                <RotateCcw aria-hidden />
                {collectionsCopy.cancelDelete}
              </Button>
            ) : state ? (
              <span title={deleteBlockedReason ?? undefined}>
                <AfxConfirmDialog
                  title={collectionsCopy.deleteTitle(label)}
                  description={state.published ? collectionsCopy.deleteBodyPublished : collectionsCopy.deleteBodyDraft}
                  confirmLabel={collectionsCopy.delete}
                  tone="destructive"
                  onConfirm={async () => {
                    const result = await deleteCollectionItem({ type, id: state.id });
                    if (!result.ok) return reportResult(result, '');
                    toast.success(result.data.outcome === 'deleted' ? collectionsCopy.deletedNow : collectionsCopy.deletePending);
                    if (result.data.outcome === 'deleted') close();
                  }}
                  trigger={
                    <Button type="button" variant="destructive" size="sm" disabled={disabled || Boolean(deleteBlockedReason)} aria-describedby={deleteBlockedReason ? `${formId}-delete-blocked` : undefined}>
                      <Trash2 aria-hidden />
                      {collectionsCopy.delete}
                    </Button>
                  }
                />
              </span>
            ) : null}
            {state?.published && state.hasDraft && !state.pendingDelete && (
              <AfxConfirmDialog
                title={collectionsCopy.discardTitle}
                description={collectionsCopy.discardBody}
                confirmLabel={collectionsCopy.discard}
                tone="destructive"
                onConfirm={async () => {
                  const ok = reportResult(await discardChange({ type, id: state.id }), collectionsCopy.discarded);
                  if (ok) close();
                  return ok;
                }}
                trigger={
                  <Button type="button" variant="ghost" size="sm" disabled={disabled}>
                    <Undo2 aria-hidden />
                    {collectionsCopy.discard}
                  </Button>
                }
              />
            )}
            <div className="ml-auto flex gap-2">
              <Button type="submit" form={formId} variant="outline" size="sm" disabled={disabled || state?.pendingDelete}>
                <Save aria-hidden />
                {collectionsCopy.save}
              </Button>
              {state?.pendingDelete ? (
                // Publier une suppression demandée : l'élément quitte le site, une version est créée (US-092 CA2).
                <Button
                  type="button"
                  size="sm"
                  disabled={disabled}
                  onClick={() =>
                    startTransition(async () => {
                      if (reportPublish(await publishOne({ type, id: state.id }))) close();
                    })
                  }
                >
                  <Send aria-hidden />
                  {collectionsCopy.publishDelete}
                </Button>
              ) : (
                <Button type="button" size="sm" onClick={onPublish} disabled={disabled || Boolean(publishBlockedReason)}>
                  <Send aria-hidden />
                  {collectionsCopy.publish}
                </Button>
              )}
            </div>
          </div>
          {deleteBlockedReason && (
            <p id={`${formId}-delete-blocked`} className="text-xs text-muted-foreground">
              {deleteBlockedReason}
            </p>
          )}
        </footer>
      </SheetContent>
    </Sheet>
  );
}
