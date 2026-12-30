'use client';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { formatBytes } from '@/config/budgets';
import { lighting, lightingKeys, type LightingKey } from '@/config/three/lighting';
import { cn } from '@/core/utils/cn';
import { scenesCopy as t } from '../copy';
import type { ModelInfo } from '../queries';
import { perfLevel, perfWarning, type PerfLevel } from '../rules';

/** Aube / Midi / Crépuscule, appliquée immédiatement à la vue (US-212). */
export function LightingPicker({ value, onChange }: { value: LightingKey; onChange: (v: LightingKey) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">{t.lighting}</legend>
      <div role="radiogroup" aria-label={t.lighting} className="grid grid-cols-3 gap-2">
        {lightingKeys.map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={value === k}
            onClick={() => onChange(k)}
            className={cn(
              'rounded-md border px-3 py-2 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
              value === k ? 'border-primary bg-primary/10 font-medium text-foreground' : 'border-border bg-surface text-muted-foreground hover:text-foreground',
            )}
          >
            {lighting[k].label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

type Interactions = { followPointer: boolean; deviceTilt: boolean };

/** Deux interrupteurs (US-213 CA1) ; appliqués sur le site après publication (CA2), jamais en reduced-motion (R11). */
export function InteractionSwitches({ value, onChange }: { value: Interactions; onChange: (v: Partial<Interactions>) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">{t.interactions}</legend>
      {(
        [
          ['followPointer', t.followPointer],
          ['deviceTilt', t.deviceTilt],
        ] as const
      ).map(([key, label]) => (
        <div key={key} className="flex items-center justify-between gap-3 rounded-md border border-border bg-surface px-3 py-2">
          <Label htmlFor={`scene-${key}`} className="text-sm">
            {label}
          </Label>
          <Switch id={`scene-${key}`} checked={value[key]} onCheckedChange={(v) => onChange({ [key]: v })} />
        </div>
      ))}
      <p className="text-xs text-muted-foreground">{t.interactionsHint}</p>
    </fieldset>
  );
}

const dot: Record<PerfLevel, string> = { ok: 'bg-success', warn: 'bg-warning', over: 'bg-destructive' };

/** Poids, triangles, textures et indicateur vert / orange / rouge (US-215). */
export function PerfEstimate({ model }: { model: ModelInfo | null }) {
  if (!model) return null;
  const level = perfLevel(model);
  const warning = perfWarning(level);
  return (
    <section className="flex flex-col gap-2 rounded-md border border-border bg-surface p-3" aria-labelledby="scene-perf">
      <div className="flex items-center gap-2">
        <h2 id="scene-perf" className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {t.perf}
        </h2>
        {level && (
          <span className="ml-auto flex items-center gap-1.5 text-xs font-medium text-foreground">
            <span className={cn('size-2 rounded-full', dot[level])} aria-hidden />
            {t.perfLevels[level]}
          </span>
        )}
      </div>
      <dl className="grid grid-cols-3 gap-2 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">{t.perfWeight}</dt>
          <dd className="font-mono tabular-nums">{formatBytes(model.bytes)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">{t.perfTriangles}</dt>
          <dd className="font-mono tabular-nums">{model.triangles?.toLocaleString('fr-FR') ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">{t.perfTextures}</dt>
          <dd className="font-mono tabular-nums">{model.textures ?? '—'}</dd>
        </div>
      </dl>
      {model.triangles === null && <p className="text-xs text-muted-foreground">{t.perfUnknown}</p>}
      {warning && (
        <p role="status" className="text-sm text-warning">
          {warning}
        </p>
      )}
    </section>
  );
}
