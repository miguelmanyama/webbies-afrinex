'use client';
import { Box, FileVideo, ImageIcon, Search, Sparkles, Shapes } from 'lucide-react';
import Image from 'next/image';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { ActionResult } from '@/core/action-result';
import { cn } from '@/core/utils/cn';
import type { MediaType } from '@/generated/prisma/enums';
import { cmsCopy } from './copy';

/** Média tel que présenté par le sélecteur (fourni par la médiathèque, étape 11). */
export type MediaPickerItem = {
  id: string;
  type: MediaType;
  name: string;
  alt: string;
  /** Vignette : original d'image (variantes via le loader) ou poster de vidéo. */
  thumbUrl: string | null;
  /** Poids et nombre de blocs utilisateurs, affichés sous la vignette (US-082 CA1). */
  bytes?: number;
  usageCount?: number;
};

export type MediaQuery = { types?: MediaType[]; search?: string };

type Props = {
  value: string | null;
  /** Média actuellement sélectionné, pour l'aperçu sans aller-retour. */
  selected?: MediaPickerItem | null;
  onChange: (item: MediaPickerItem | null) => void;
  fetchMedia: (query: MediaQuery) => Promise<ActionResult<MediaPickerItem[]>>;
  types?: MediaType[];
  label?: string;
  /** Le champ peut-il être vidé ? (un aperçu de secours obligatoire ne l'est pas). */
  clearable?: boolean;
  disabled?: boolean;
  className?: string;
  /** Import d'un nouveau fichier depuis la fenêtre (US-082 CA2) ; reçoit de quoi sélectionner le média importé. */
  renderUpload?: (select: (item: MediaPickerItem) => void) => ReactNode;
  /** Ligne d'information sous le nom (poids, usages…). */
  details?: ReactNode;
  id?: string;
};

const typeIcons: Record<MediaType, typeof ImageIcon> = { IMAGE: ImageIcon, VIDEO: FileVideo, ICON: Shapes, ANIMATION: Sparkles, MODEL3D: Box };

function Thumb({ item, className }: { item: Pick<MediaPickerItem, 'type' | 'thumbUrl' | 'alt' | 'name'>; className?: string }) {
  const Icon = typeIcons[item.type];
  return (
    <span className={cn('relative flex aspect-video items-center justify-center overflow-hidden rounded bg-surface-2', className)}>
      {item.thumbUrl ? (
        <Image src={item.thumbUrl} alt={item.alt || item.name} fill sizes="200px" className="object-cover" />
      ) : (
        <Icon className="size-6 text-muted-foreground" aria-hidden />
      )}
    </span>
  );
}

/**
 * Sélection d'un média existant de la médiathèque, filtrée par type (US-082, US-127).
 * Réutiliser un média crée un usage de plus ; il n'est jamais dupliqué.
 */
export function AfxMediaPicker({
  value,
  selected,
  onChange,
  fetchMedia,
  types,
  label = cmsCopy.pickMedia,
  clearable = true,
  disabled,
  className,
  renderUpload,
  details,
  id: idProp,
}: Props) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<MediaPickerItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [choice, setChoice] = useState<string | null>(value);
  const typesKey = types?.join(',') ?? '';

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const res = await fetchMedia({ types: typesKey ? (typesKey.split(',') as MediaType[]) : undefined, search: search.trim() || undefined });
        if (cancelled) return;
        if (res.ok) {
          setItems(res.data);
          setError(null);
        } else setError(res.error.message);
      } catch {
        if (!cancelled) setError(cmsCopy.loadFailed);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [open, search, typesKey, fetchMedia]);

  function openDialog() {
    setChoice(value);
    setOpen(true);
  }

  function confirm() {
    const item = items?.find((i) => i.id === choice) ?? null;
    if (item) onChange(item);
    setOpen(false);
  }

  return (
    <div className={cn('flex items-center gap-3', className)}>
      <div className="w-32 shrink-0">
        {selected ? (
          <Thumb item={selected} />
        ) : (
          <span className="flex aspect-video items-center justify-center rounded border border-dashed border-border-strong text-[11px] text-subtle-foreground">
            {cmsCopy.noMedia}
          </span>
        )}
      </div>
      <div className="flex flex-col items-start gap-1.5">
        {selected && <span className="max-w-56 truncate text-sm text-foreground">{selected.name}</span>}
        {details}
        <div className="flex gap-2">
          <Button id={id} type="button" variant="outline" size="xs" onClick={openDialog} disabled={disabled}>
            {value ? cmsCopy.replaceMedia : label}
          </Button>
          {clearable && value && (
            <Button type="button" variant="ghost" size="xs" onClick={() => onChange(null)} disabled={disabled}>
              {cmsCopy.removeMedia}
            </Button>
          )}
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{label}</DialogTitle>
            <DialogDescription className="sr-only">{label}</DialogDescription>
          </DialogHeader>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              type="search"
              className="pl-9"
              placeholder={cmsCopy.search}
              aria-label={cmsCopy.search}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="max-h-[50vh] min-h-40 overflow-y-auto" aria-busy={items === null}>
            {error ? (
              <p role="alert" className="py-10 text-center text-sm text-destructive">
                {error}
              </p>
            ) : items === null ? (
              <p className="py-10 text-center text-sm text-muted-foreground">{cmsCopy.loading}</p>
            ) : items.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">{cmsCopy.mediaEmpty}</p>
            ) : (
              <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {items.map((item) => (
                  <label
                    key={item.id}
                    htmlFor={`${id}-${item.id}`}
                    className={cn(
                      'flex cursor-pointer flex-col gap-1.5 rounded-md border border-border p-1.5 transition-colors hover:border-border-strong has-focus-visible:outline-2 has-focus-visible:outline-focus',
                      choice === item.id && 'border-primary bg-primary/5',
                    )}
                  >
                    <input
                      id={`${id}-${item.id}`}
                      type="radio"
                      name={`${id}-media`}
                      className="sr-only"
                      checked={choice === item.id}
                      onChange={() => setChoice(item.id)}
                    />
                    <Thumb item={item} />
                    <span className="truncate px-0.5 text-xs text-muted-foreground">{item.name || item.alt || item.id}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
          {renderUpload && (
            <details className="rounded-md border border-border px-3 py-2">
              <summary className="cursor-pointer text-sm text-accent-text">{cmsCopy.uploadNew}</summary>
              <div className="pt-3">
                {renderUpload((item) => {
                  onChange(item);
                  setOpen(false);
                })}
              </div>
            </details>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              {cmsCopy.cancel}
            </Button>
            <Button type="button" onClick={confirm} disabled={!choice || choice === value}>
              {cmsCopy.select}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
