'use client';
import { Check } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/core/utils/cn';
import { authCopy } from '../copy';

/** Indicateur d'étapes 1 → 2 (wireframe 03, US-011 CA1). */
export function AuthSteps({ current }: { current: 1 | 2 }) {
  return (
    <ol className="mb-8 flex items-center gap-3" aria-label={authCopy.stepLabel(current)}>
      {[1, 2].map((n) => {
        const done = n < current;
        const active = n === current;
        return (
          <li key={n} className="flex items-center gap-3" aria-current={active ? 'step' : undefined}>
            {n === 2 && <span aria-hidden className={cn('h-px w-10', done || active ? 'bg-primary' : 'bg-border-strong')} />}
            <span
              className={cn(
                'flex size-7 items-center justify-center rounded-full border font-mono text-xs',
                done && 'border-primary bg-primary text-primary-foreground',
                active && 'border-primary text-foreground',
                !done && !active && 'border-border-strong text-subtle-foreground',
              )}
            >
              {done ? <Check className="size-3.5" aria-hidden /> : n}
              <span className="sr-only">{done ? ' (terminée)' : active ? ' (en cours)' : ''}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function AuthHeading({ title, intro }: { title: string; intro?: ReactNode }) {
  return (
    <header className="mb-6">
      <h1 className="display text-4xl text-foreground">{title}</h1>
      {intro && <p className="mt-2 text-sm text-muted-foreground">{intro}</p>}
    </header>
  );
}

type FieldProps = ComponentProps<typeof Input> & { label: string; error?: string; hint?: string; aside?: ReactNode };

/** Champ avec libellé toujours visible et message d'erreur relié (`aria-describedby`). */
export function AuthField({ id, label, error, hint, aside, ...input }: FieldProps & { id: string }) {
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="mb-4 flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <Label htmlFor={id}>{label}</Label>
        {aside}
      </div>
      <Input id={id} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...input} />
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

/** Message global du formulaire, annoncé aux lecteurs d'écran. */
export function FormAlert({ message, tone = 'error' }: { message: string | null; tone?: 'error' | 'success' }) {
  if (!message) return null;
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'mb-4 rounded-md border px-3.5 py-3 text-sm',
        tone === 'error' ? 'border-destructive/30 bg-destructive/10 text-destructive' : 'border-success/30 bg-success/10 text-success',
      )}
    >
      {message}
    </p>
  );
}

export function Checkbox({ id, label, ...props }: ComponentProps<'input'> & { id: string; label: string }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-center gap-2.5 text-sm text-muted-foreground select-none">
      <input id={id} type="checkbox" className="size-4 rounded border-border-strong accent-primary" {...props} />
      {label}
    </label>
  );
}
