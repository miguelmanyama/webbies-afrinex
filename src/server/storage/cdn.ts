import 'server-only';
import { env } from '@/core/env';
import { IMAGE_WIDTHS } from '@/core/utils/image-loader';

/** URL publique (CloudFront) d'une clé S3. */
export function cdnUrl(key: string): string {
  const base = env.MEDIA_CDN_URL.replace(/\/+$/, '');
  return `${base}/${key.split('/').map(encodeURIComponent).join('/')}`;
}

/**
 * `srcset` AVIF et WebP d'une image (pour un `<picture>` quand `next/image` ne suffit pas).
 * `folder` = préfixe du média (`media/images/2027/{id}/`).
 */
export function imageSrcSets(folder: string): { avif: string; webp: string } {
  const set = (ext: 'avif' | 'webp') => IMAGE_WIDTHS.map((w) => `${cdnUrl(`${folder}${w}w.${ext}`)} ${w}w`).join(', ');
  return { avif: set('avif'), webp: set('webp') };
}
