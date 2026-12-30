'use client';
import { useId, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { isValidRange, parseDoualaLocal, toDoualaLocalInput } from '@/core/utils/dates';
import { cn } from '@/core/utils/cn';
import { cmsCopy } from './copy';

export type ScheduleValue = { start: Date | null; end: Date | null };
export type ScheduleState = ScheduleValue & {
  /** `false` si une saisie est illisible ou si la fin n'est pas postérieure au début (R6). */
  valid: boolean;
  error: string | null;
};

type Props = {
  value: ScheduleValue;
  onChange: (state: ScheduleState) => void;
  startLabel?: string;
  endLabel?: string;
  /** La fin est-elle obligatoire (campagne) ou facultative (retrait programmé d'une section) ? */
  requireEnd?: boolean;
  requireStart?: boolean;
  disabled?: boolean;
  className?: string;
};

const toInput = (d: Date | null) => (d ? toDoualaLocalInput(d) : '');

/** Valide une paire de saisies `datetime-local` interprétées en heure de Douala. */
export function evaluateSchedule(raw: { start: string; end: string }, opts: { requireStart?: boolean; requireEnd?: boolean } = {}): ScheduleState {
  const start = raw.start ? parseDoualaLocal(raw.start) : null;
  const end = raw.end ? parseDoualaLocal(raw.end) : null;
  if ((raw.start && !start) || (raw.end && !end)) return { start, end, valid: false, error: cmsCopy.invalidDate };
  if ((opts.requireStart && !start) || (opts.requireEnd && !end)) return { start, end, valid: false, error: null };
  if (start && end && !isValidRange(start, end)) return { start, end, valid: false, error: cmsCopy.endBeforeStart };
  return { start, end, valid: true, error: null };
}

/**
 * Début / fin en heure de Douala (Africa/Douala, UTC+1 sans heure d'été) avec contrôle R6 :
 * « La date de fin doit être postérieure à la date de début » (US-084, US-144).
 * Le parent désactive son bouton d'enregistrement tant que `valid` est faux.
 */
export function AfxSchedulePicker({
  value,
  onChange,
  startLabel = cmsCopy.scheduleStart,
  endLabel = cmsCopy.scheduleEnd,
  requireEnd,
  requireStart,
  disabled,
  className,
}: Props) {
  const id = useId();
  const [raw, setRaw] = useState(() => ({ start: toInput(value.start), end: toInput(value.end) }));
  const state = evaluateSchedule(raw, { requireStart, requireEnd });
  const errorId = `${id}-error`;

  function update(field: 'start' | 'end', next: string) {
    const nextRaw = { ...raw, [field]: next };
    setRaw(nextRaw);
    onChange(evaluateSchedule(nextRaw, { requireStart, requireEnd }));
  }

  return (
    <fieldset className={cn('flex flex-col gap-2', className)} disabled={disabled}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-start`}>{startLabel}</Label>
          <Input
            id={`${id}-start`}
            type="datetime-local"
            value={raw.start}
            required={requireStart}
            onChange={(e) => update('start', e.target.value)}
            aria-invalid={state.error === cmsCopy.invalidDate && raw.start && !state.start ? true : undefined}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-end`}>{endLabel}</Label>
          <Input
            id={`${id}-end`}
            type="datetime-local"
            value={raw.end}
            min={raw.start || undefined}
            required={requireEnd}
            onChange={(e) => update('end', e.target.value)}
            aria-invalid={state.error ? true : undefined}
            aria-describedby={state.error ? errorId : undefined}
          />
        </div>
      </div>
      {state.error ? (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {state.error}
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">{cmsCopy.scheduleTz}</p>
      )}
    </fieldset>
  );
}
