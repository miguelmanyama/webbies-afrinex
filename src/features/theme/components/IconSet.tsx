'use client';
import { useState } from 'react';
import { MediaField } from '@/features/media/components/MediaField';
import type { MediaPickerItem } from '@/components/cms/AfxMediaPicker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { SiteIcon, siteIconNames } from '@/features/site/icons';
import { themeCopy as t } from '../copy';
import { useThemeStore } from '../store';

/**
 * Jeu d'icônes (US-194) : Lucide en grille (CA1) et icônes SVG importées, assainies à l'import par la
 * médiathèque (CA2). Une icône utilisée par un contenu ne peut pas être retirée ; ses usages sont comptés (CA3).
 */
export function IconSet() {
  const icons = useThemeStore((s) => s.icons);
  const addIcon = useThemeStore((s) => s.addIcon);
  const removeIcon = useThemeStore((s) => s.removeIcon);
  const [pending, setPending] = useState<MediaPickerItem | null>(null);
  const [name, setName] = useState('');

  const add = () => {
    if (!pending || !name.trim()) return;
    addIcon({ ...pending, url: pending.thumbUrl }, name.trim());
    setPending(null);
    setName('');
  };

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="icons-catalog" className="flex flex-col gap-3">
        <h3 id="icons-catalog" className="text-sm font-semibold text-foreground">
          {t.catalog}
        </h3>
        <p className="text-xs text-muted-foreground">{t.iconsIntro}</p>
        <ul className="grid grid-cols-6 gap-1.5 sm:grid-cols-8">
          {siteIconNames.map((n) => (
            <li key={n} title={n} className="flex aspect-square items-center justify-center rounded-md border border-border text-muted-foreground">
              <SiteIcon name={n} className="size-5" />
              <span className="sr-only">{n}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="icons-custom" className="flex flex-col gap-3">
        <h3 id="icons-custom" className="text-sm font-semibold text-foreground">
          {t.custom}
        </h3>
        {icons.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t.noCustom}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-md border border-border">
            {icons.map((i) => (
              <li key={i.mediaId} className="flex items-center gap-3 px-3 py-2">
                <span className="flex size-8 items-center justify-center text-accent-text">
                  <SiteIcon name="" svgUrl={i.url} className="size-5" />
                </span>
                <span className="min-w-0 flex-1 truncate text-sm text-foreground">{i.name}</span>
                {i.usage > 0 ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span tabIndex={0} className="text-xs text-muted-foreground">
                        {t.usedBy} {i.usage}
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>{t.iconInUse(i.usage)}</TooltipContent>
                  </Tooltip>
                ) : (
                  <Button type="button" variant="ghost" size="xs" onClick={() => removeIcon(i.mediaId)}>
                    {t.removeIcon}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-col gap-3 rounded-md border border-dashed border-border-strong p-3">
          <MediaField id="icon-new" label={t.addIcon} value={pending?.id ?? null} selected={pending} onChange={setPending} types={['ICON']} uploadKind="ICON" clearable />
          <div className="flex items-end gap-2">
            <div className="flex flex-1 flex-col gap-1.5">
              <Label htmlFor="icon-name" className="text-xs text-muted-foreground">
                {t.iconName}
              </Label>
              <Input id="icon-name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
            </div>
            <Button type="button" size="sm" disabled={!pending || !name.trim()} onClick={add}>
              {t.addIcon}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
