import type { ReactNode } from 'react';
import { cn } from '@/core/utils/cn';

type Props = {
  title: string;
  description?: ReactNode;
  /** Sur-titre mono (groupe de navigation, ex. « Administration »). */
  eyebrow?: string;
  /** Boutons d'action de la page, alignés à droite. */
  actions?: ReactNode;
  className?: string;
};

/** En-tête de page CMS : sur-titre, titre display, description et actions. */
export function AfxPageHeader({ title, description, eyebrow, actions, className }: Props) {
  return (
    <header className={cn('mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="display text-display-sm text-foreground sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
