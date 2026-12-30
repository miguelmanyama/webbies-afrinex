'use client';
import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react';
import { cn } from '@/core/utils/cn';

type Props = {
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  invalid?: boolean;
  /** Incrémenté à chaque erreur pour rejouer l'effet « secoué » (240 ms, wireframe 03). */
  shakeKey?: number;
  disabled?: boolean;
  label: string;
};

const LENGTH = 6;

/** Six cases pour un code TOTP (US-011 CA1) : saisie, collage, retour arrière et flèches. */
export function OtpInput({ value, onChange, onComplete, invalid, shakeKey = 0, disabled, label }: Props) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: LENGTH }, (_, i) => value[i] ?? '');

  const focus = (i: number) => refs.current[Math.max(0, Math.min(LENGTH - 1, i))]?.focus();

  const update = (next: string) => {
    const clean = next.replace(/\D/g, '').slice(0, LENGTH);
    onChange(clean);
    if (clean.length === LENGTH) onComplete?.(clean);
  };

  const onInput = (i: number, raw: string) => {
    const typed = raw.replace(/\D/g, '');
    if (!typed) return;
    const chars = digits.slice();
    // Plusieurs chiffres d'un coup (autocomplétion SMS / gestionnaire) : on remplit à partir de i.
    typed.split('').forEach((d, k) => {
      if (i + k < LENGTH) chars[i + k] = d;
    });
    update(chars.join(''));
    focus(i + typed.length);
  };

  const onKeyDown = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      const chars = digits.slice();
      if (chars[i]) chars[i] = '';
      else if (i > 0) {
        chars[i - 1] = '';
        focus(i - 1);
      }
      onChange(chars.join('').slice(0, LENGTH));
    } else if (e.key === 'ArrowLeft') focus(i - 1);
    else if (e.key === 'ArrowRight') focus(i + 1);
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    update(e.clipboardData.getData('text'));
    focus(LENGTH - 1);
  };

  return (
    <fieldset
      key={shakeKey}
      className={cn('flex gap-2', shakeKey > 0 && invalid && 'motion-safe:animate-[afx-shake_240ms_ease-in-out]')}
      aria-invalid={invalid || undefined}
    >
      <legend className="sr-only">{label}</legend>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={d}
          onChange={(e) => onInput(i, e.target.value)}
          onKeyDown={(e) => onKeyDown(i, e)}
          onPaste={onPaste}
          onFocus={(e) => e.target.select()}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          pattern="[0-9]*"
          maxLength={LENGTH}
          disabled={disabled}
          aria-label={`Chiffre ${i + 1} sur ${LENGTH}`}
          autoFocus={i === 0}
          className={cn(
            'h-14 w-12 rounded-md border bg-surface-2 text-center font-mono text-xl text-foreground outline-none transition-colors',
            'focus-visible:border-focus focus-visible:bg-surface-3',
            invalid ? 'border-destructive' : 'border-border',
          )}
        />
      ))}
    </fieldset>
  );
}
