'use client';
import { logoSlotLabels, logoSlots, type LogoSlot } from '@/config/theme/default-theme';
import type { UploadKind } from '@/config/budgets';
import type { MediaType } from '@/generated/prisma/enums';
import { MediaField } from '@/features/media/components/MediaField';
import { themeCopy as t } from '../copy';
import { useThemeStore } from '../store';

const slotTypes: Record<LogoSlot, { types: MediaType[]; upload: UploadKind[] }> = {
  onDark: { types: ['IMAGE', 'ICON'], upload: ['IMAGE', 'ICON'] },
  onLight: { types: ['IMAGE', 'ICON'], upload: ['IMAGE', 'ICON'] },
  favicon: { types: ['IMAGE', 'ICON'], upload: ['IMAGE', 'ICON'] },
  animated: { types: ['ANIMATION'], upload: ['ANIMATION'] },
};

/**
 * Logos (US-193) : quatre emplacements alimentés par la médiathèque. Vide = logo Afrinex fourni
 * (`public/brand/`, CA3). Le logo animé est remplacé par le statique en réduction des mouvements (CA4).
 */
export function LogoSet({ defaults }: { defaults: Record<LogoSlot, string | null> }) {
  const ids = useThemeStore((s) => s.values.logoMediaIds);
  const media = useThemeStore((s) => s.media);
  const setLogo = useThemeStore((s) => s.setLogo);

  return (
    <fieldset className="flex flex-col gap-5">
      <legend className="mb-1 text-sm font-semibold text-foreground">{t.logos}</legend>
      <p className="text-xs text-muted-foreground">{t.logosIntro}</p>
      {logoSlots.map((slot) => {
        const id = ids[slot] ?? null;
        const fallback = defaults[slot];
        return (
          <div key={slot} className="flex flex-col gap-2">
            <MediaField
              id={`logo-${slot}`}
              label={logoSlotLabels[slot]}
              value={id}
              selected={id ? (media[id] ?? null) : null}
              onChange={(item) => setLogo(slot, item)}
              types={slotTypes[slot].types}
              uploadKind={slotTypes[slot].upload}
              clearable
              hint={!id && fallback ? t.defaultLogo : undefined}
            />
            {!id && fallback && (
              <div className={slot === 'onLight' ? 'rounded-md bg-bone p-3' : 'rounded-md border border-border bg-background p-3'}>
                {/* eslint-disable-next-line @next/next/no-img-element -- logo local de public/brand, sans variantes */}
                <img src={fallback} alt={t.defaultLogo} className="h-8 w-auto" />
              </div>
            )}
          </div>
        );
      })}
    </fieldset>
  );
}
