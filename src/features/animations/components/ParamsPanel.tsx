'use client';
import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { easingKeys, easings, motionBounds, type EasingKey, type MotionParamKey } from '@/config/motion/bounds';
import type { MotionParams } from '@/config/motion/presets';
import { cn } from '@/core/utils/cn';
import { animationsCopy as t } from '../copy';
import { clampInput, easingPath } from '../rules';

type Props = {
  params: MotionParams;
  /** Prévisualisation en direct (curseur en mouvement). */
  onPreview: (p: MotionParams) => void;
  /** Enregistrement en brouillon (curseur relâché, saisie validée, courbe choisie). */
  onCommit: (p: MotionParams) => void;
  disabled?: boolean;
  enabled: boolean;
  onToggle?: (enabled: boolean) => void;
  parentOff?: boolean;
};

const fields: Array<{ key: MotionParamKey; label: string }> = [
  { key: 'duration', label: t.duration },
  { key: 'delay', label: t.delay },
  { key: 'intensity', label: t.intensity },
];

/** Durée / délai / intensité bornés (US-202), courbe avec tracé (US-203), interrupteur d'élément (US-204). */
export function ParamsPanel({ params, onPreview, onCommit, disabled, enabled, onToggle, parentOff }: Props) {
  return (
    <section className="flex flex-col gap-5" aria-label={t.params}>
      {onToggle && (
        <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-surface px-3 py-2">
          <Label htmlFor="anim-element-toggle" className="text-sm">
            {t.elementToggle}
          </Label>
          <Switch id="anim-element-toggle" checked={enabled} onCheckedChange={onToggle} />
        </div>
      )}
      {parentOff && <p className="text-xs text-warning">{t.parentOff}</p>}
      <fieldset className="flex flex-col gap-4" disabled={disabled}>
        <legend className="mb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">{t.params}</legend>
        {disabled && <p className="text-xs text-muted-foreground">{t.paramsDisabled}</p>}
        {fields.map((f) => (
          <ParamField
            key={f.key}
            name={f.key}
            label={f.label}
            value={params[f.key]}
            disabled={disabled}
            onPreview={(v) => onPreview({ ...params, [f.key]: v })}
            onCommit={(v) => onCommit({ ...params, [f.key]: v })}
          />
        ))}
        <EasingPicker value={params.easing} disabled={disabled} onChange={(easing) => onCommit({ ...params, easing })} />
      </fieldset>
    </section>
  );
}

function ParamField({
  name,
  label,
  value,
  disabled,
  onPreview,
  onCommit,
}: {
  name: MotionParamKey;
  label: string;
  value: number;
  disabled?: boolean;
  onPreview: (v: number) => void;
  onCommit: (v: number) => void;
}) {
  const b = motionBounds[name];
  const [text, setText] = useState<string | null>(null);
  const id = `anim-param-${name}`;
  // US-202 CA4 : saisie ramenée à la borne la plus proche, affichée telle qu'enregistrée.
  const commitText = () => {
    if (text === null) return;
    const v = clampInput(name, text);
    setText(null);
    if (v !== value) onCommit(v);
  };
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={id} className="text-sm">
          {label}
        </Label>
        <div className="flex items-center gap-1.5">
          <Input
            id={id}
            inputMode="numeric"
            className="h-8 w-20 text-right tabular-nums"
            value={text ?? String(value)}
            disabled={disabled}
            onChange={(e) => setText(e.target.value)}
            onBlur={commitText}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitText();
              }
            }}
            aria-describedby={`${id}-range`}
          />
          <span className="w-5 text-xs text-muted-foreground">{b.unit}</span>
        </div>
      </div>
      <Slider
        aria-label={label}
        min={b.min}
        max={b.max}
        step={b.step}
        value={[value]}
        disabled={disabled}
        onValueChange={([v]) => v !== undefined && onPreview(v)}
        onValueCommit={([v]) => v !== undefined && onCommit(v)}
      />
      <p id={`${id}-range`} className="flex justify-between text-xs text-muted-foreground tabular-nums">
        <span>
          {b.min} {b.unit}
        </span>
        <span>
          {b.max} {b.unit}
        </span>
      </p>
    </div>
  );
}

function EasingPicker({ value, disabled, onChange }: { value: EasingKey; disabled?: boolean; onChange: (e: EasingKey) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <span id="anim-easing-label" className="text-sm font-medium">
        {t.easing}
      </span>
      <div role="radiogroup" aria-labelledby="anim-easing-label" className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {easingKeys.map((k) => {
          const checked = value === k;
          return (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={checked}
              disabled={disabled}
              onClick={() => onChange(k)}
              className={cn(
                'flex flex-col items-center gap-1 rounded-md border px-2 py-2 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
                checked ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-surface text-muted-foreground hover:text-foreground',
              )}
            >
              <svg viewBox="0 0 64 40" className="h-10 w-16 overflow-visible" aria-hidden>
                <path d="M0,32 L64,32 M0,8 L64,8" className="stroke-border" strokeWidth="1" strokeDasharray="2 3" fill="none" />
                <path d={easingPath(k)} className="stroke-current" strokeWidth="2" fill="none" strokeLinecap="round" />
              </svg>
              <span className="text-xs text-foreground">{easings[k].label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
