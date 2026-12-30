'use client';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { fontCatalog, fontsForRole, fontVariable, typeScaleBounds, typeScaleNames, type FontId } from '@/config/theme/font-catalog';
import { typeScaleSizes } from '@/features/site/theme-style';
import { themeCopy as t } from '../copy';
import { useThemeStore } from '../store';

const family = (id: FontId) => `var(${fontVariable(id)}), ${fontCatalog[id].fallback}`;

/** Typographies validées et échelle (US-192), avec aperçu H1, H2, paragraphe et légende (CA3). */
export function TypographyPanel() {
  const fonts = useThemeStore((s) => s.values.fonts);
  const scale = useThemeStore((s) => s.values.typeScale);
  const setFonts = useThemeStore((s) => s.setFonts);
  const setScale = useThemeStore((s) => s.setScale);
  const sizes = typeScaleSizes(scale);

  const fontSelect = (role: 'display' | 'text', label: string) => (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={`font-${role}`} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <Select value={fonts[role]} onValueChange={(v) => setFonts({ [role]: v as FontId })}>
        <SelectTrigger id={`font-${role}`} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {fontsForRole(role).map((id) => (
            <SelectItem key={id} value={id}>
              <span style={{ fontFamily: family(id) }}>{fontCatalog[id].label}</span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  return (
    <div className="flex flex-col gap-6">
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold text-foreground">{t.fonts}</legend>
        {fontSelect('display', t.displayFont)}
        {fontSelect('text', t.textFont)}
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-sm font-semibold text-foreground">{t.scale}</legend>
        <div className="flex flex-col gap-2">
          <div className="flex justify-between text-xs text-muted-foreground">
            <Label htmlFor="type-base">{t.base}</Label>
            <span className="font-mono text-foreground">{scale.base} px</span>
          </div>
          <Slider
            id="type-base"
            min={typeScaleBounds.base.min}
            max={typeScaleBounds.base.max}
            step={1}
            value={[scale.base]}
            onValueChange={([v]) => v !== undefined && setScale({ base: v })}
            aria-label={t.base}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="type-ratio" className="text-xs text-muted-foreground">
            {t.ratio}
          </Label>
          <Select value={String(scale.ratio)} onValueChange={(v) => setScale({ ratio: Number(v) })}>
            <SelectTrigger id="type-ratio" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {typeScaleNames.map((n) => (
                <SelectItem key={n.ratio} value={String(n.ratio)}>
                  {n.ratio.toLocaleString('fr-FR')} — {n.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </fieldset>

      {/* US-192 CA3 */}
      <div aria-label="Aperçu typographique" className="flex flex-col gap-3 overflow-hidden rounded-md border border-border bg-background p-5">
        <p className="leading-none text-foreground" style={{ fontFamily: family(fonts.display as FontId), fontSize: Math.min(sizes.xl, 56) }}>
          {t.sample.h1}
        </p>
        <p className="leading-tight text-foreground" style={{ fontFamily: family(fonts.display as FontId), fontSize: sizes.md }}>
          {t.sample.h2}
        </p>
        <p className="text-muted-foreground" style={{ fontFamily: family(fonts.text as FontId), fontSize: sizes.base }}>
          {t.sample.p}
        </p>
        <p className="font-mono tracking-wider text-subtle-foreground uppercase" style={{ fontSize: Math.round(sizes.base * 0.75) }}>
          {t.sample.caption}
        </p>
      </div>
    </div>
  );
}
