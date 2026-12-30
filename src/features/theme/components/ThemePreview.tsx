'use client';
import { ExternalLink, Monitor, Smartphone } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { apiRoutes } from '@/config/routes';
import { cn } from '@/core/utils/cn';
import { normalizeTokens, themeCssVars } from '@/features/site/theme-style';
import { themeCopy as t } from '../copy';
import { PREVIEW_MESSAGE, type PreviewMessage } from '../rules';
import { useThemeStore } from '../store';

type Viewport = 'desktop' | 'mobile';
/** US-195 CA2 : largeurs réelles, réduites à l'échelle du panneau. */
const widths: Record<Viewport, number> = { desktop: 1440, mobile: 390 };

/**
 * Aperçu en direct (US-195) : le site en prévisualisation dans une iframe de même origine ; chaque
 * modification envoie les variables CSS du thème par `postMessage` (aucun rechargement : < 300 ms, CA1).
 */
export function ThemePreview() {
  const values = useThemeStore((s) => s.values);
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<Viewport>('desktop');
  const [boxWidth, setBoxWidth] = useState(800);
  const [loaded, setLoaded] = useState(0);
  const vars = useMemo(() => themeCssVars(normalizeTokens(values)), [values]);

  useEffect(() => {
    const target = frame.current?.contentWindow;
    if (!target) return;
    const message: PreviewMessage = { type: PREVIEW_MESSAGE, vars };
    target.postMessage(message, window.location.origin);
  }, [vars, loaded]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setBoxWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const width = widths[viewport];
  const scale = Math.min(1, boxWidth / width);

  return (
    <section aria-label={t.previewTitle} className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label={t.previewTitle} className="inline-flex rounded-full border border-border bg-surface p-0.5">
          {(['desktop', 'mobile'] as const).map((v) => {
            const Icon = v === 'desktop' ? Monitor : Smartphone;
            return (
              <button
                key={v}
                type="button"
                aria-pressed={viewport === v}
                onClick={() => setViewport(v)}
                className={cn('inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground', viewport === v && 'bg-surface-3 text-foreground')}
              >
                <Icon className="size-3.5" aria-hidden />
                {t[v]}
              </button>
            );
          })}
        </div>
        {/* US-195 CA3 : site complet avec le thème brouillon (enregistré). */}
        <Button asChild variant="outline" size="xs" className="ml-auto">
          <a href={apiRoutes.previewEnable} target="_blank" rel="noopener">
            <ExternalLink aria-hidden />
            {t.openPreview}
          </a>
        </Button>
      </div>
      <div ref={box} className="relative min-h-[70dvh] flex-1 overflow-hidden rounded-md border border-border bg-surface-2">
        <iframe
          ref={frame}
          src={apiRoutes.previewEnable}
          title={t.previewFrame}
          onLoad={() => setLoaded((n) => n + 1)}
          className="absolute top-0 left-1/2 origin-top border-0 bg-background"
          style={{ width, height: `${100 / scale}%`, transform: `translateX(-50%) scale(${scale})` }}
        />
      </div>
    </section>
  );
}
