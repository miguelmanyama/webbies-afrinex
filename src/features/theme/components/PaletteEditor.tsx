'use client';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { paletteCssVar, paletteLabels, type PaletteKey } from '@/config/theme/default-theme';
import { themeCopy as t } from '../copy';
import { HEX_INPUT, useThemeStore } from '../store';

const keys = Object.keys(paletteCssVar) as PaletteKey[];

/** Palette du thème (US-190) : sélecteur de couleur ou saisie hexadécimale ; une saisie invalide est refusée. */
export function PaletteEditor() {
  const palette = useThemeStore((s) => s.values.palette);
  const inputs = useThemeStore((s) => s.hexInputs);
  const setColor = useThemeStore((s) => s.setColor);
  const setHexInput = useThemeStore((s) => s.setHexInput);

  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="mb-1 text-sm font-semibold text-foreground">{t.palette}</legend>
      <p className="text-xs text-muted-foreground">{t.paletteIntro}</p>
      <ul className="flex flex-col gap-3">
        {keys.map((key) => {
          const label = paletteLabels[key];
          const text = inputs[key] ?? palette[key] ?? '';
          const invalid = text !== '' && !HEX_INPUT.test(text.trim());
          const id = `palette-${key}`;
          return (
            <li key={key} className="grid grid-cols-[auto_1fr] items-start gap-3">
              <input
                type="color"
                aria-label={t.pickColor(label)}
                value={palette[key] ?? palette.background ?? ''}
                onChange={(e) => setColor(key, e.target.value)}
                className="mt-5 size-9 cursor-pointer rounded-md border border-border bg-transparent p-0.5"
              />
              <div className="flex flex-col gap-1">
                <Label htmlFor={id} className="text-xs text-muted-foreground">
                  {label}
                </Label>
                <Input
                  id={id}
                  value={text}
                  aria-label={t.hexOf(label)}
                  aria-invalid={invalid || undefined}
                  aria-describedby={invalid ? `${id}-error` : undefined}
                  maxLength={7}
                  spellCheck={false}
                  className="font-mono uppercase"
                  onChange={(e) => setHexInput(key, e.target.value)}
                />
                {invalid && (
                  <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
                    {t.invalidHex}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
