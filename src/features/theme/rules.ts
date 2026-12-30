import { contrastPairs, paletteLabels, type PaletteKey } from '@/config/theme/default-theme';
import { contrastRatio, formatRatio, isHexColor, suggestCompliantColor, WCAG_AA, WCAG_AA_LARGE } from '@/core/utils/contrast';

/**
 * Règles pures de l'éditeur de thème (testées), partagées par l'aperçu et la validation serveur (R7).
 */
export type ContrastCheck = {
  fg: PaletteKey;
  bg: PaletteKey;
  label: string;
  ratio: number;
  ratioLabel: string;
  /** Texte courant ≥ 4,5:1 (US-191 CA2). */
  ok: boolean;
  /** Grand texte ≥ 3:1. */
  largeOk: boolean;
  /** Couleur de texte ajustée conforme (US-191 CA3), `null` si conforme ou introuvable. */
  suggestion: string | null;
};

export function contrastReport(palette: Partial<Record<PaletteKey, string>>): ContrastCheck[] {
  return contrastPairs.flatMap(({ fg, bg }) => {
    const a = palette[fg];
    const b = palette[bg];
    if (!a || !b || !isHexColor(a) || !isHexColor(b)) return [];
    const ratio = contrastRatio(a, b);
    const ok = ratio >= WCAG_AA;
    return [
      {
        fg,
        bg,
        label: `${paletteLabels[fg]} / ${paletteLabels[bg]}`,
        ratio,
        ratioLabel: formatRatio(ratio),
        ok,
        largeOk: ratio >= WCAG_AA_LARGE,
        suggestion: ok ? null : suggestCompliantColor(a, b, WCAG_AA),
      },
    ];
  });
}

/** Nombre de couples non conformes (US-191 CA4) ; > 0 bloque publication et programmation (US-196 CA3). */
export const failingCount = (palette: Partial<Record<PaletteKey, string>>): number => contrastReport(palette).filter((c) => !c.ok).length;

/** Message de postMessage vers l'aperçu (US-195) : seules des variables CSS connues sont transmises. */
export const PREVIEW_MESSAGE = 'afx:theme-preview';
export type PreviewMessage = { type: typeof PREVIEW_MESSAGE; vars: Record<string, string> };

export const isPreviewMessage = (v: unknown): v is PreviewMessage =>
  Boolean(v) &&
  typeof v === 'object' &&
  (v as { type?: unknown }).type === PREVIEW_MESSAGE &&
  typeof (v as { vars?: unknown }).vars === 'object' &&
  Object.entries((v as { vars: Record<string, unknown> }).vars).every(
    ([k, val]) => /^--[a-z0-9-]+$/.test(k) && typeof val === 'string' && /^[#\w\s().,%-]{1,80}$/.test(val),
  );
