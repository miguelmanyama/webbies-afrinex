'use client';
import { useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/core/utils/cn';
import { themeCopy as t } from '../copy';
import { contrastReport } from '../rules';
import { useThemeStore } from '../store';

/** Contrastes en direct (US-191) : ratio de chaque couple, « Insuffisant », suggestion applicable en un clic. */
export function ContrastPanel() {
  const palette = useThemeStore((s) => s.values.palette);
  const setColor = useThemeStore((s) => s.setColor);
  const report = useMemo(() => contrastReport(palette), [palette]);
  const failing = report.filter((c) => !c.ok).length;

  return (
    <section aria-labelledby="contrast-title" className="flex flex-col gap-3 rounded-md border border-border bg-surface p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="contrast-title" className="text-sm font-semibold text-foreground">
          {t.contrast}
        </h2>
        {/* US-191 CA4 : nombre de couples non conformes en tête. */}
        <p aria-live="polite" className={cn('font-mono text-[11px] tracking-wider uppercase', failing ? 'text-destructive' : 'text-success')}>
          {t.failing(failing)}
        </p>
      </div>
      <p className="text-xs text-muted-foreground">{t.contrastIntro}</p>
      <ul className="flex flex-col divide-y divide-border">
        {report.map((c) => (
          <li key={`${c.fg}-${c.bg}`} className="flex flex-wrap items-center gap-3 py-2.5">
            <span
              aria-hidden
              className="inline-flex size-8 items-center justify-center rounded-sm border border-border text-sm font-semibold"
              style={{ background: palette[c.bg], color: palette[c.fg] }}
            >
              Aa
            </span>
            <span className="min-w-0 flex-1 text-sm text-foreground">{c.label}</span>
            <span className="font-mono text-sm text-foreground">{c.ratioLabel}</span>
            <span
              className={cn(
                'rounded-full px-2 py-0.5 font-mono text-[10.5px] tracking-wider uppercase',
                c.ok ? 'bg-success/15 text-success' : 'bg-destructive/15 text-destructive',
              )}
            >
              {c.ok ? t.compliant : c.largeOk ? `${t.insufficient} · ${t.largeOnly}` : t.insufficient}
            </span>
            {c.suggestion && (
              <span className="flex w-full items-center gap-2 pl-11 text-xs text-muted-foreground">
                <span aria-hidden className="size-3 rounded-full border border-border" style={{ background: c.suggestion }} />
                {t.suggestion(c.suggestion)}
                <Button type="button" variant="outline" size="xs" onClick={() => setColor(c.fg, c.suggestion!)}>
                  {t.apply}
                </Button>
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
