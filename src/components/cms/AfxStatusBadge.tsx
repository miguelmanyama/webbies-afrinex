import { cva } from 'class-variance-authority';
import { cn } from '@/core/utils/cn';
import { cmsCopy } from './copy';

/** Statut éditorial d'un contenu, plus les modes d'aperçu d'un projet (R15). */
export type AfxStatus = 'DRAFT' | 'PUBLISHED' | 'SCHEDULED' | 'FALLBACK' | 'LIVE';

const badge = cva(
  'inline-flex h-5 shrink-0 items-center gap-1.5 rounded-full px-2 font-mono text-[10.5px] tracking-wider whitespace-nowrap uppercase',
  {
    variants: {
      status: {
        DRAFT: 'bg-warning/10 text-warning',
        PUBLISHED: 'bg-success/10 text-success',
        SCHEDULED: 'bg-primary/10 text-accent-text',
        FALLBACK: 'bg-surface-3 text-muted-foreground',
        LIVE: 'bg-primary/10 text-accent-text',
      },
    },
  },
);

type Props = { status: AfxStatus; label?: string; className?: string };

/** Brouillon / Publié / Programmé / Secours / Aperçu live — la pastille double la couleur (pas d'information par la couleur seule). */
export function AfxStatusBadge({ status, label, className }: Props) {
  return (
    <span className={cn(badge({ status }), className)} data-status={status}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {label ?? cmsCopy.status[status]}
    </span>
  );
}
