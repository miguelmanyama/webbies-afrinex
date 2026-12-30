import Image from 'next/image';
import { cn } from '@/core/utils/cn';
import type { MediaAsset } from '../media';
import { AdaptiveVideo } from '../motion/AdaptiveVideo';

type Props = {
  asset: MediaAsset | undefined;
  /** Texte alternatif de repli si le média n'en a pas (nom du produit, du partenaire…). */
  alt?: string;
  sizes?: string;
  className?: string;
  priority?: boolean;
  /** Vidéo : lecture automatique en boucle, sans son (sinon poster seul). */
  autoPlay?: boolean;
};

/**
 * Image (variantes AVIF/WebP via le loader CloudFront, différée hors écran — US-184 CA3) ou vidéo
 * adaptée à la qualité détectée (poster immédiat, `mobile.mp4` en qualité moyenne, image fixe en
 * qualité basse — US-183). Remplit son conteneur (`fill`) : le parent fixe le ratio.
 */
export function SiteMedia({ asset, alt, sizes = '100vw', className, priority, autoPlay = true }: Props) {
  if (!asset) return <span aria-hidden className={cn('absolute inset-0 bg-surface-2', className)} />;
  const label = asset.alt || alt || '';

  if (asset.type === 'VIDEO') {
    if (!autoPlay) {
      return asset.posterUrl ? (
        <Image src={asset.posterUrl} alt={label} fill sizes={sizes} className={cn('object-cover', className)} />
      ) : (
        <span aria-hidden className={cn('absolute inset-0 bg-surface-2', className)} />
      );
    }
    return <AdaptiveVideo asset={asset} label={label} className={className} eager={priority} />;
  }

  return <Image src={asset.url} alt={label} fill sizes={sizes} priority={priority} className={cn('object-cover', className)} />;
}
