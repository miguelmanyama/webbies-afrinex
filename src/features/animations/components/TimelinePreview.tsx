'use client';
import { RotateCcw } from 'lucide-react';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { motionElements, type MotionElement } from '@/config/motion/elements';
import { presets } from '@/config/motion/presets';
import { cn } from '@/core/utils/cn';
import type { SectionKind } from '@/generated/prisma/enums';
import { gsap, SplitText, useGSAP } from '@/features/site/motion/gsap';
import type { SectionMotion } from '@/features/site/motion/resolve';
import { animateSection, timelineEntries } from '@/features/site/motion/timeline';
import { animationsCopy as t } from '../copy';

type Props = {
  kind: SectionKind;
  motion: SectionMotion;
  selectedKey: string | null;
  reduced: boolean;
  replay: number;
  onReplay: () => void;
  onReduced: (v: boolean) => void;
};

/**
 * Aperçu schématique de la section (mêmes `data-anim` que le site, même moteur `animateSection`)
 * et timeline délai + durée de chaque élément (US-205). Chaque changement rejoue l'aperçu (US-203 CA2).
 */
export function TimelinePreview({ kind, motion, selectedKey, reduced, replay, onReplay, onReduced }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const elements = motionElements[kind].elements;

  useGSAP(
    () => {
      if (stage.current) animateSection(stage.current, motion, { gsap, SplitText, scroll: false });
    },
    { scope: stage, dependencies: [motion, replay], revertOnUpdate: true },
  );

  const entries = timelineEntries(
    motion,
    elements.map((e) => e.key),
  );
  const total = Math.max(1000, ...entries.map((e) => e.end));
  const ticks = Array.from({ length: Math.floor(total / 500) + 1 }, (_, i) => i * 500);
  const labelOf = new Map(elements.map((e) => [e.key, e.label]));

  return (
    <section className="flex flex-col gap-4" aria-label={t.preview}>
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{t.preview}</h2>
        <div className="ml-auto flex items-center gap-2">
          <Switch id="anim-reduced" checked={reduced} onCheckedChange={onReduced} />
          <Label htmlFor="anim-reduced" className="text-sm">
            {t.reduced}
          </Label>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={onReplay}>
          <RotateCcw aria-hidden />
          {t.replay}
        </Button>
      </div>
      {reduced && <p className="text-xs text-muted-foreground">{t.reducedHint}</p>}

      <div ref={stage} className="flex min-h-72 flex-col gap-4 overflow-hidden rounded-lg border border-border bg-background p-6">
        {elements.map((e) => (
          <div key={e.key} className={cn('rounded-sm outline-offset-4', selectedKey === e.key && 'outline-2 outline-primary outline-dashed')}>
            <Sketch element={e} />
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2" aria-label={t.timeline} role="group">
        <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{t.timeline}</h3>
        {entries.every((e) => !e.enabled) && <p className="text-xs text-muted-foreground">{t.timelineEmpty}</p>}
        <ol className="flex flex-col gap-1.5">
          {entries.map((e) => {
            const left = (e.start / total) * 100;
            const width = ((e.end - e.start) / total) * 100;
            const label = labelOf.get(e.key) ?? e.key;
            const summary = e.enabled ? `${presets[e.preset].label} · ${e.start} ms → ${e.end} ms` : `${presets[e.preset].label} · ${t.off}`;
            return (
              <li key={e.key} className="grid grid-cols-[8rem_1fr] items-center gap-3 text-xs">
                <span className={cn('truncate', selectedKey === e.key ? 'font-medium text-foreground' : 'text-muted-foreground')}>{label}</span>
                <div className="relative h-5 rounded-sm bg-muted" title={summary}>
                  {e.enabled && (
                    <>
                      <span className="absolute inset-y-0 left-0 border-r border-dashed border-muted-foreground/40" style={{ width: `${left}%` }} aria-hidden />
                      <span className={cn('absolute inset-y-0.5 rounded-sm', selectedKey === e.key ? 'bg-primary' : 'bg-primary/50')} style={{ left: `${left}%`, width: `${width}%` }} aria-hidden />
                    </>
                  )}
                  <span className="sr-only">{`${label} : ${summary}`}</span>
                </div>
              </li>
            );
          })}
        </ol>
        <div className="grid grid-cols-[8rem_1fr] gap-3 text-[0.65rem] text-muted-foreground tabular-nums" aria-hidden>
          <span />
          <div className="relative h-3">
            {ticks.map((ms) => (
              <span key={ms} className="absolute -translate-x-1/2" style={{ left: `${(ms / total) * 100}%` }}>
                {ms}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Silhouette d'un élément, avec les attributs lus par `animateSection`. */
function Sketch({ element }: { element: MotionElement }) {
  const anim = { 'data-anim': element.key, ...(element.stagger ? { 'data-anim-stagger': '' } : {}) };
  if (element.key === 'title' || element.key === 'quote') {
    return (
      <h3 {...anim} className={cn('max-w-md font-display text-3xl leading-tight text-foreground', element.key === 'quote' && 'italic')}>
        {t.sampleTitle}
      </h3>
    );
  }
  if (element.key === 'media') {
    return (
      <div className="aspect-[21/9] overflow-hidden rounded-md bg-muted">
        <div {...anim} className="size-full bg-primary/15" />
      </div>
    );
  }
  if (element.stagger) {
    return (
      <div {...anim} className="grid grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 rounded-md border border-border bg-surface" />
        ))}
      </div>
    );
  }
  if (element.key === 'form') {
    return (
      <div {...anim} className="flex max-w-sm flex-col gap-2">
        <div className="h-8 rounded-md border border-border bg-surface" />
        <div className="h-8 rounded-md border border-border bg-surface" />
        <div className="h-8 w-28 rounded-md bg-primary/60" />
      </div>
    );
  }
  return (
    <p {...anim} className="max-w-md text-sm text-muted-foreground">
      {t.sampleText}
    </p>
  );
}
