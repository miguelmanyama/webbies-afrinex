/**
 * Logique pure de l'aperçu projets (US-053), testée sans navigateur.
 */

/** Distance d'un point au rectangle (0 si le point est dedans). */
export function distanceToRect(x: number, y: number, r: { left: number; top: number; right: number; bottom: number }): number {
  const dx = Math.max(r.left - x, 0, x - r.right);
  const dy = Math.max(r.top - y, 0, y - r.bottom);
  return Math.hypot(dx, dy);
}

/**
 * Ajoute des projets au lot d'aperçus préchargés, du plus ancien au plus récent (LRU) :
 * au plus `max` iframes vivantes à la fois (US-053 CA3). Renvoie la même référence si rien ne change.
 */
export function touchPool(pool: string[], ids: string[], max: number): string[] {
  if (!ids.length) return pool;
  let next = pool;
  for (const id of ids) {
    if (next[next.length - 1] === id) continue;
    next = [...next.filter((p) => p !== id), id];
  }
  if (next.length > max) next = next.slice(next.length - max);
  return next.length === pool.length && next.every((id, i) => id === pool[i]) ? pool : next;
}

/** Interpolation linéaire (inertie de la fenêtre d'aperçu, lerp 0,12). */
export const lerp = (from: number, to: number, t: number): number => from + (to - from) * t;

/** Domaine affiché dans la barre de la fenêtre (« mboamarket.cm »). */
export function displayHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
