'use client';
import { sectionKindLabels } from '@/config/site';
import { cn } from '@/core/utils/cn';
import { builderCopy as t } from '../copy';
import { templateKinds, type TemplateKind } from '../rules';

/** Vignette schématique de chaque modèle (US-222 CA1) : la mise en page réelle, sans contenu. */
function Thumbnail({ kind }: { kind: TemplateKind }) {
  const bar = 'rounded-[2px] bg-foreground/25';
  const block = 'rounded-[2px] bg-primary/25';
  switch (kind) {
    case 'CHAPTER':
      return (
        <div className="flex size-full items-end gap-2 p-3">
          <div className="flex flex-1 flex-col gap-1">
            <div className={cn(bar, 'h-1 w-6 bg-primary/60')} />
            <div className={cn(bar, 'h-2.5 w-4/5')} />
            <div className={cn(bar, 'h-1 w-3/5 bg-foreground/15')} />
          </div>
          <div className={cn(block, 'h-full w-2/5')} />
        </div>
      );
    case 'TEXT_MEDIA':
      return (
        <div className="flex size-full items-center gap-3 p-3">
          <div className="flex flex-1 flex-col gap-1">
            <div className={cn(bar, 'h-2 w-4/5')} />
            <div className={cn(bar, 'h-1 w-full bg-foreground/15')} />
            <div className={cn(bar, 'h-1 w-3/4 bg-foreground/15')} />
          </div>
          <div className={cn(block, 'aspect-[4/3] w-1/2')} />
        </div>
      );
    case 'GRID3':
      return (
        <div className="grid size-full grid-cols-3 gap-1.5 p-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-col gap-1">
              <div className={cn(block, 'h-2/3')} />
              <div className={cn(bar, 'h-1 w-4/5')} />
            </div>
          ))}
        </div>
      );
    case 'QUOTE':
      return (
        <div className="flex size-full flex-col items-center justify-center gap-1.5 p-3">
          <div className={cn(bar, 'h-2 w-4/5')} />
          <div className={cn(bar, 'h-2 w-3/5')} />
          <div className={cn(bar, 'mt-1 h-1 w-1/4 bg-primary/60')} />
        </div>
      );
    case 'STATS':
      return (
        <div className="grid size-full grid-cols-3 items-center gap-2 p-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-col items-center gap-1">
              <div className={cn(bar, 'h-3 w-3/4 bg-primary/50')} />
              <div className={cn(bar, 'h-1 w-full bg-foreground/15')} />
            </div>
          ))}
        </div>
      );
    case 'VIDEO_FULL':
      return (
        <div className={cn(block, 'relative m-2 flex size-[calc(100%-1rem)] items-end p-2')}>
          <div className={cn(bar, 'h-1.5 w-1/2')} />
        </div>
      );
    case 'GALLERY':
      return (
        <div className="grid size-full grid-cols-4 grid-rows-2 gap-1 p-3">
          <div className={cn(block, 'col-span-2 row-span-2')} />
          <div className={block} />
          <div className={block} />
          <div className={cn(block, 'col-span-2')} />
        </div>
      );
  }
}

/** Galerie fermée des modèles (US-222 CA2, R20) : aucune mise en page libre. */
export function TemplateGallery({ onPick, disabled }: { onPick: (kind: TemplateKind) => void; disabled?: boolean }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {templateKinds.map((k) => (
        <li key={k}>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onPick(k)}
            className="group flex w-full flex-col overflow-hidden rounded-md border border-border bg-surface text-left transition-colors outline-none hover:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            <span className="aspect-[16/9] w-full bg-surface-2" aria-hidden>
              <Thumbnail kind={k} />
            </span>
            <span className="flex flex-col gap-0.5 p-3">
              <span className="text-sm font-medium text-foreground">{sectionKindLabels[k]}</span>
              <span className="text-xs text-muted-foreground">{t.templates[k]}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
