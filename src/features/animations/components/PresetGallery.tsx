'use client';
import { presetKeys, presets, type PresetKey } from '@/config/motion/presets';
import { cn } from '@/core/utils/cn';
import { animationsCopy as t } from '../copy';

type Props = { value: PresetKey; allowed: PresetKey[]; onChange: (p: PresetKey) => void; disabled?: boolean };

/**
 * Presets fermés (US-201 CA1). Épinglage et Défilement lié restent visibles mais inactifs sur un élément,
 * avec la raison (CA2) ; pour une section, seuls les presets qu'elle sait rendre sont proposés.
 */
export function PresetGallery({ value, allowed, onChange, disabled }: Props) {
  const sectionMode = allowed.some((k) => presets[k].scope === 'section');
  const shown = sectionMode ? allowed : presetKeys;
  return (
    <fieldset className="flex flex-col gap-2" disabled={disabled}>
      <legend className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">{t.presets}</legend>
      <div role="radiogroup" aria-label={t.presets} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {shown.map((k) => {
          const ok = allowed.includes(k);
          const checked = value === k;
          return (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={checked}
              disabled={!ok || disabled}
              onClick={() => onChange(k)}
              title={ok ? undefined : t.presetSectionOnly}
              className={cn(
                'flex flex-col items-start gap-0.5 rounded-md border px-3 py-2 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                checked ? 'border-primary bg-primary/10' : 'border-border bg-surface hover:border-foreground/30',
                !ok && 'cursor-not-allowed opacity-50 hover:border-border',
              )}
            >
              <span className="text-sm font-medium text-foreground">{presets[k].label}</span>
              <span className="text-xs text-muted-foreground">{ok ? presets[k].description : t.presetSectionOnly}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
