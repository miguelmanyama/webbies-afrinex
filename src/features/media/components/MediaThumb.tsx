import { Box, FileVideo, ImageIcon, Shapes, Sparkles } from 'lucide-react';
import Image from 'next/image';
import { cn } from '@/core/utils/cn';
import type { MediaType } from '@/generated/prisma/enums';

const icons = { IMAGE: ImageIcon, VIDEO: FileVideo, ICON: Shapes, ANIMATION: Sparkles, MODEL3D: Box } satisfies Record<MediaType, unknown>;

/** Vignette 16:9 d'un média ; pictogramme du type quand aucune image n'est disponible (animation, modèle 3D). */
export function MediaThumb({
  type,
  thumbUrl,
  alt,
  sizes = '240px',
  className,
}: {
  type: MediaType;
  thumbUrl: string | null;
  alt: string;
  sizes?: string;
  className?: string;
}) {
  const Icon = icons[type];
  return (
    <span className={cn('relative flex aspect-video items-center justify-center overflow-hidden rounded bg-surface-2', className)}>
      {thumbUrl ? (
        <Image src={thumbUrl} alt={alt} fill sizes={sizes} className={type === 'ICON' ? 'object-contain p-4' : 'object-cover'} />
      ) : (
        <Icon className="size-7 text-muted-foreground" aria-hidden />
      )}
    </span>
  );
}
