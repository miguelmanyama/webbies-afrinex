import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/core/utils/cn';

type Props = {
  title: string;
  description?: ReactNode;
  icon?: LucideIcon;
  /** Action principale (ex. bouton « Ajouter »). */
  action?: ReactNode;
  className?: string;
};

/** État vide des listes CMS : jamais un tableau vide sans explication. */
export function AfxEmptyState({ title, description, icon: Icon, action, className }: Props) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-md border border-dashed border-border-strong px-6 py-14 text-center',
        className,
      )}
    >
      {Icon && (
        <span className="flex size-11 items-center justify-center rounded-full bg-surface-2 text-muted-foreground">
          <Icon className="size-5" aria-hidden />
        </span>
      )}
      <p className="text-base font-semibold text-foreground">{title}</p>
      {description && <p className="max-w-md text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
