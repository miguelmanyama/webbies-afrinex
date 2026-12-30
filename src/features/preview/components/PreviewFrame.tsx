'use client';
import { ExternalLink, Monitor, RotateCw, Smartphone } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/core/utils/cn';
import { previewCopy } from '../copy';

type Viewport = 'desktop' | 'mobile';

const widths: Record<Viewport, string> = { desktop: 'w-full', mobile: 'w-[390px] max-w-full' };

/**
 * Le site avec les brouillons (Draft Mode, même origine) dans une iframe, en largeur desktop ou mobile
 * (US-130 CA1, CA3). `version` change après chaque publication pour recharger l'aperçu.
 */
export function PreviewFrame({ version }: { version: number }) {
  const [viewport, setViewport] = useState<Viewport>('desktop');
  const [reload, setReload] = useState(0);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label={previewCopy.viewport} className="inline-flex rounded-full border border-border bg-surface p-0.5">
          {(['desktop', 'mobile'] as const).map((v) => {
            const Icon = v === 'desktop' ? Monitor : Smartphone;
            return (
              <button
                key={v}
                type="button"
                aria-pressed={viewport === v}
                onClick={() => setViewport(v)}
                className={cn(
                  'inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground transition-colors',
                  viewport === v && 'bg-surface-3 text-foreground',
                )}
              >
                <Icon className="size-3.5" aria-hidden />
                {previewCopy[v]}
              </button>
            );
          })}
        </div>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Recharger l’aperçu" onClick={() => setReload((n) => n + 1)}>
          <RotateCw aria-hidden />
        </Button>
        <Button asChild variant="outline" size="xs" className="ml-auto">
          <a href="/" target="_blank" rel="noopener">
            <ExternalLink aria-hidden />
            {previewCopy.openSite}
          </a>
        </Button>
      </div>
      <div className="flex min-h-[70dvh] flex-1 justify-center overflow-hidden rounded-md border border-border bg-surface-2">
        <iframe
          key={`${version}-${reload}`}
          src="/"
          title={previewCopy.frameTitle}
          className={cn('h-full min-h-[70dvh] border-0 bg-background transition-[width] duration-300', widths[viewport])}
        />
      </div>
    </div>
  );
}
