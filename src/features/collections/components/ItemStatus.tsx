import { AfxStatusBadge } from '@/components/cms/AfxStatusBadge';
import { cn } from '@/core/utils/cn';
import { collectionsCopy } from '../copy';
import type { ItemState } from '../schema';

const chip = 'inline-flex h-5 items-center rounded-full px-2 font-mono text-[10.5px] tracking-wider whitespace-nowrap uppercase';

/** Brouillon / Publié, plus « Modifié » (brouillon d'un élément en ligne) et « Suppression à publier ». */
export function ItemStatus({ state, className }: { state: Pick<ItemState, 'published' | 'hasDraft' | 'pendingDelete'>; className?: string }) {
  return (
    <span className={cn('inline-flex flex-wrap items-center gap-1.5', className)}>
      <AfxStatusBadge status={state.published ? 'PUBLISHED' : 'DRAFT'} />
      {state.published && state.hasDraft && !state.pendingDelete && <span className={cn(chip, 'bg-warning/10 text-warning')}>{collectionsCopy.modified}</span>}
      {state.pendingDelete && <span className={cn(chip, 'bg-destructive/10 text-destructive')}>{collectionsCopy.pendingDelete}</span>}
    </span>
  );
}
