'use client';
import { cn } from '@/core/utils/cn';
import { SiteIcon, siteIconNames } from '@/features/site/icons';
import { collectionsCopy } from '../copy';
import { useCustomIcons } from './custom-icons';

type Props = { id: string; value: string; onChange: (name: string) => void; invalid?: boolean; describedBy?: string };

/** Grille de choix d'icône ; l'icône sélectionnée est mise en évidence (US-105 CA2). Icônes importées en fin de liste (US-194). */
export function IconPicker({ id, value, onChange, invalid, describedBy }: Props) {
  const custom = useCustomIcons();
  const options = [...siteIconNames.map((name) => ({ value: name, name, url: null as string | null })), ...custom];
  return (
    <div
      id={id}
      role="radiogroup"
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      className="grid grid-cols-6 gap-1.5 sm:grid-cols-8"
    >
      {options.map(({ value: name, name: label, url }) => {
        const checked = name === value;
        return (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={collectionsCopy.iconLabel(label)}
            title={label}
            onClick={() => onChange(name)}
            className={cn(
              'flex aspect-square items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:border-border-strong hover:text-foreground',
              checked && 'border-primary bg-primary/10 text-accent-text',
            )}
          >
            <SiteIcon name={name} svgUrl={url} className="size-5" />
          </button>
        );
      })}
    </div>
  );
}
