'use client';
import type { ComponentProps, ReactNode } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/core/utils/cn';
import { cmsCopy } from './copy';

type Base = {
  id: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  /** Compteur « 42 / 120 » (US-081 CA3) : longueur courante et maximum. */
  count?: { value: number; max: number };
  required?: boolean;
  className?: string;
};

/** Libellé toujours visible, compteur, aide et erreur reliés au contrôle (`aria-describedby`). */
export function AfxField({ id, label, error, hint, count, required, className, children }: Base & { children: ReactNode }) {
  const over = count ? count.value > count.max : false;
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <Label htmlFor={id}>
          {label}
          {required && (
            <span aria-hidden className="text-destructive">
              {' '}
              *
            </span>
          )}
        </Label>
        {count && (
          <span id={`${id}-count`} className={cn('font-mono text-[11px] tabular-nums', over ? 'text-destructive' : 'text-subtle-foreground')}>
            {cmsCopy.charCount(count.value, count.max)}
          </span>
        )}
      </div>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

/** `aria-describedby` / `aria-invalid` à poser sur le contrôle d'un `AfxField`. */
export function fieldA11y(id: string, opts: { error?: string; hint?: ReactNode; count?: unknown }) {
  const describedBy = [opts.error && `${id}-error`, opts.hint && !opts.error && `${id}-hint`, opts.count !== undefined && `${id}-count`]
    .filter(Boolean)
    .join(' ');
  return { 'aria-invalid': opts.error ? true : undefined, 'aria-describedby': describedBy || undefined } as const;
}

type TextProps = Base & Omit<ComponentProps<typeof Input>, 'id' | 'className'>;

export function AfxTextField({ id, label, error, hint, count, required, className, ...input }: TextProps) {
  return (
    <AfxField id={id} label={label} error={error} hint={hint} count={count} required={required} className={className}>
      <Input id={id} required={required} {...fieldA11y(id, { error, hint, count })} {...input} />
    </AfxField>
  );
}

type AreaProps = Base & Omit<ComponentProps<typeof Textarea>, 'id' | 'className'>;

export function AfxTextArea({ id, label, error, hint, count, required, className, ...area }: AreaProps) {
  return (
    <AfxField id={id} label={label} error={error} hint={hint} count={count} required={required} className={className}>
      <Textarea id={id} required={required} {...fieldA11y(id, { error, hint, count })} {...area} />
    </AfxField>
  );
}
