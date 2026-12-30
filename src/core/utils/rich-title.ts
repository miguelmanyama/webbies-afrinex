/**
 * Titres riches saisis dans le CMS : « Le Cameroun écrit son *futur* numérique. »
 * Les passages entre astérisques sont mis en emphase (rendus en <em>, italique accent).
 * Parseur pur, sans HTML : aucun risque d'injection (pas de dangerouslySetInnerHTML).
 */
export type RichSegment = { text: string; em: boolean };

export function parseRichTitle(input: string): RichSegment[] {
  const segments: RichSegment[] = [];
  const push = (text: string, em: boolean) => {
    if (!text) return;
    const last = segments.at(-1);
    if (last && last.em === em) last.text += text;
    else segments.push({ text, em });
  };

  let i = 0;
  while (i < input.length) {
    const open = input.indexOf('*', i);
    if (open === -1) {
      push(input.slice(i), false);
      break;
    }
    const close = input.indexOf('*', open + 1);
    // Astérisque orphelin ou emphase vide : texte littéral.
    if (close === -1 || close === open + 1) {
      push(input.slice(i, close === -1 ? input.length : close + 1), false);
      i = close === -1 ? input.length : close + 1;
      continue;
    }
    push(input.slice(i, open), false);
    push(input.slice(open + 1, close), true);
    i = close + 1;
  }
  return segments;
}

/** Texte brut sans marqueurs (balises <title>, aria-label, compteurs de caractères). */
export const plainRichTitle = (input: string): string =>
  parseRichTitle(input)
    .map((s) => s.text)
    .join('');
