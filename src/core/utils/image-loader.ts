/**
 * Loader `next/image` (déclaré dans next.config.ts) : pointe directement sur les variantes
 * générées par sharp et servies par CloudFront, sans solliciter l'optimiseur de Next (coût Amplify).
 *
 * - `src` = clé d'un original (`media/images/2027/{id}/original.jpg`) ou URL CDN de cet original
 *   → `{CDN}/media/images/2027/{id}/{640|1280|2560}w.webp` (plus petite variante ≥ largeur demandée).
 * - Fichiers locaux (`/brand/…`) et autres URLs : renvoyés tels quels.
 *
 * Module pur (exécuté aussi dans le navigateur) : n'utilise que NEXT_PUBLIC_MEDIA_CDN_URL.
 */
export const IMAGE_WIDTHS = [640, 1280, 2560] as const;

const ORIGINAL_RE = /^(media\/images\/\d{4}\/[A-Za-z0-9_-]+\/)original\.[a-z0-9]+$/;

export function pickWidth(requested: number): (typeof IMAGE_WIDTHS)[number] {
  return IMAGE_WIDTHS.find((w) => w >= requested) ?? IMAGE_WIDTHS[IMAGE_WIDTHS.length - 1];
}

export function variantUrl(src: string, width: number, cdnBase: string | undefined): string {
  const base = (cdnBase ?? '').replace(/\/+$/, '');
  const key = base && src.startsWith(`${base}/`) ? src.slice(base.length + 1) : src;
  const m = ORIGINAL_RE.exec(key);
  if (!m) return src.startsWith('/') ? `${src}?w=${width}` : src;
  return `${base}/${m[1]}${pickWidth(width)}w.webp`;
}

export default function imageLoader({ src, width }: { src: string; width: number; quality?: number }): string {
  return variantUrl(src, width, process.env.NEXT_PUBLIC_MEDIA_CDN_URL);
}
