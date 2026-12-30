import { cn } from '@/core/utils/cn';
import { SectionHeading } from '../../components/RichTitle';
import { SiteMedia } from '../../components/SiteMedia';
import type { MediaMap } from '../../media';
import type { SectionData } from '../../schema';

type Props = { id: string; data: SectionData<'GALLERY'>; media: MediaMap };

/** Modèle « Galerie » : jusqu'à 12 images ; la première occupe une double case sur desktop. */
export function Gallery({ id, data, media }: Props) {
  const items = data.mediaIds.map((mid) => media[mid]).filter(Boolean);
  if (!items.length) return null;
  return (
    <section
      id={id}
      aria-labelledby={data.title ? `${id}-title` : undefined}
      aria-label={data.title ? undefined : 'Galerie'}
      className="border-t border-border py-20 md:py-28"
    >
      <div className="mx-auto max-w-7xl px-5 md:px-10">
        {data.title && <SectionHeading id={`${id}-title`} eyebrow={data.eyebrow} title={data.title} />}
        <ul data-anim="images" data-anim-stagger className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          {items.map((asset, i) => (
            <li
              key={asset.id}
              className={cn('relative aspect-square overflow-hidden rounded-md bg-surface-2', i === 0 && 'md:col-span-2 md:row-span-2')}
            >
              <SiteMedia asset={asset} sizes={i === 0 ? '(min-width: 768px) 50vw, 50vw' : '(min-width: 768px) 25vw, 50vw'} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
