import 'server-only';
import sharp, { type Metadata } from 'sharp';
import { imageWidths } from '@/config/budgets';
import { ValidationError } from '@/core/errors';

export type ImageVariant = { name: string; width: number; format: 'avif' | 'webp'; buffer: Buffer; bytes: number };

export type ProcessedImage = {
  width: number;
  height: number;
  variants: ImageVariant[];
  /** Gain de la variante de référence (1280w.webp) par rapport à l'original, en % (US-121). */
  savedPercent: number;
};

/** Pixels max acceptés à l'entrée (protection contre les « bombes » de décompression). */
const MAX_INPUT_PIXELS = 100_000_000;

/**
 * Génère AVIF + WebP en 640/1280/2560 px (sans agrandissement), orientation EXIF appliquée
 * et métadonnées retirées (vie privée : pas de géolocalisation publiée).
 */
export async function processImage(input: Buffer): Promise<ProcessedImage> {
  let meta: Metadata;
  try {
    meta = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
  } catch {
    throw new ValidationError({ file: ['Image illisible ou corrompue'] }, 'Image illisible ou corrompue');
  }
  if (!meta.width || !meta.height) throw new ValidationError({ file: ['Dimensions de l’image illisibles'] }, 'Dimensions de l’image illisibles');

  // Dimensions après rotation EXIF.
  const swap = (meta.orientation ?? 1) >= 5;
  const width = swap ? meta.height : meta.width;
  const height = swap ? meta.width : meta.height;

  const variants: ImageVariant[] = [];
  for (const w of imageWidths) {
    const base = sharp(input, { limitInputPixels: MAX_INPUT_PIXELS })
      .rotate()
      .resize({ width: w, withoutEnlargement: true });
    const [avif, webp] = await Promise.all([
      base.clone().avif({ quality: 50, effort: 4 }).toBuffer(),
      base.clone().webp({ quality: 72 }).toBuffer(),
    ]);
    variants.push({ name: `${w}w.avif`, width: w, format: 'avif', buffer: avif, bytes: avif.length });
    variants.push({ name: `${w}w.webp`, width: w, format: 'webp', buffer: webp, bytes: webp.length });
  }

  const reference = variants.find((v) => v.name === '1280w.webp');
  const savedPercent = reference ? Math.max(0, Math.round((1 - reference.bytes / input.length) * 100)) : 0;
  return { width, height, variants, savedPercent };
}

/** Rapport largeur / hauteur toléré à ±2 % (aperçu de secours 16:9, US-112). */
export const matchesAspectRatio = (width: number, height: number, ratio: number, tolerance = 0.02): boolean =>
  height > 0 && Math.abs(width / height - ratio) / ratio <= tolerance;
