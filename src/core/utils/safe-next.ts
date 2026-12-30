/**
 * Valide un paramètre `next` (US-010 CA5) : seul un chemin interne du CMS est accepté,
 * jamais une URL absolue ou « protocol-relative » (pas de redirection ouverte).
 */
const FALLBACK = '/cms';
const BASE = 'https://cms.invalid';

export function safeNext(next: string | string[] | undefined | null, fallback = FALLBACK): string {
  const value = Array.isArray(next) ? next[0] : next;
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return fallback;
  try {
    const url = new URL(value, BASE);
    if (url.origin !== BASE) return fallback;
    if (url.pathname !== '/cms' && !url.pathname.startsWith('/cms/')) return fallback;
    if (url.pathname.startsWith('/cms/connexion')) return fallback;
    return `${url.pathname}${url.search}`;
  } catch {
    return fallback;
  }
}
