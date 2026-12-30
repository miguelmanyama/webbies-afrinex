/**
 * Contraste WCAG 2.x — fonctions pures partagées entre l'éditeur de thème (aperçu en direct)
 * et la validation serveur (R7, US-191, US-196, US-146).
 */

export const WCAG_AA = 4.5;
export const WCAG_AA_LARGE = 3;

export type Rgb = { r: number; g: number; b: number };

const HEX_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

export const isHexColor = (value: string): boolean => HEX_RE.test(value);

/** Normalise `#abc` / `#AABBCC` en `#aabbcc`. Lève une erreur si le code est invalide. */
export function normalizeHex(hex: string): string {
  if (!isHexColor(hex)) throw new Error(`Code couleur invalide : ${hex}`);
  const h = hex.slice(1).toLowerCase();
  return `#${h.length === 3 ? [...h].map((c) => c + c).join('') : h}`;
}

export function hexToRgb(hex: string): Rgb {
  const h = normalizeHex(hex).slice(1);
  return {
    r: parseInt(h.slice(0, 2), 16),
    g: parseInt(h.slice(2, 4), 16),
    b: parseInt(h.slice(4, 6), 16),
  };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const to = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`;
}

const channel = (c: number) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** Ratio de contraste entre deux couleurs, de 1 à 21. */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

export const passesAA = (fg: string, bg: string, threshold = WCAG_AA): boolean =>
  contrastRatio(fg, bg) >= threshold;

/** « 12,4 : 1 » — format affiché dans le CMS (virgule décimale, troncature pour ne jamais surévaluer). */
export function formatRatio(ratio: number): string {
  const truncated = Math.floor(ratio * 10) / 10;
  return `${truncated.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} : 1`;
}

const mix = (from: Rgb, to: Rgb, t: number): Rgb => ({
  r: from.r + (to.r - from.r) * t,
  g: from.g + (to.g - from.g) * t,
  b: from.b + (to.b - from.b) * t,
});

/**
 * Suggère la couleur conforme la plus proche de `fg` sur le fond `bg` en l'éclaircissant
 * ou en l'assombrissant (vers le blanc ou le noir selon le fond), par dichotomie.
 * Renvoie `fg` inchangée si elle passe déjà, ou `null` si aucune teinte ne convient.
 */
export function suggestCompliantColor(fg: string, bg: string, threshold = WCAG_AA): string | null {
  const start = normalizeHex(fg);
  if (contrastRatio(start, bg) >= threshold) return start;

  const from = hexToRgb(start);
  const darkBg = relativeLuminance(bg) < 0.5;
  const target: Rgb = darkBg ? { r: 255, g: 255, b: 255 } : { r: 0, g: 0, b: 0 };
  if (contrastRatio(rgbToHex(target), bg) < threshold) return null;

  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (contrastRatio(rgbToHex(mix(from, target, mid)), bg) >= threshold) hi = mid;
    else lo = mid;
  }
  // `hi` garantit le seuil ; on vérifie après arrondi hexadécimal et on pousse d'un cran si besoin.
  let t = hi;
  let candidate = rgbToHex(mix(from, target, t));
  while (contrastRatio(candidate, bg) < threshold && t < 1) {
    t = Math.min(1, t + 0.005);
    candidate = rgbToHex(mix(from, target, t));
  }
  return candidate;
}
