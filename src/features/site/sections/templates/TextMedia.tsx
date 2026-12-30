import { cn } from '@/core/utils/cn';
import { RichTitle } from '../../components/RichTitle';
import { SiteMedia } from '../../components/SiteMedia';
import type { MediaMap } from '../../media';
import type { SectionData } from '../../schema';

type Props = { id: string; data: SectionData<'TEXT_MEDIA'>; media: MediaMap };

/** Modèle « Texte + visuel » : deux colonnes, visuel à gauche ou à droite. */
export function TextMedia({ id, data, media }: Props) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="border-t border-border py-20 md:py-28">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 md:grid-cols-2 md:gap-16 md:px-10">
        <div className={cn(data.mediaPosition === 'left' && 'md:order-2')}>
          {data.eyebrow && <p className="eyebrow mb-4 text-accent-text">{data.eyebrow}</p>}
          <RichTitle id={`${id}-title`} anim="title" text={data.title} className="text-display-md text-foreground md:text-display-lg" />
          {data.text && <p data-anim="text" className="mt-6 text-base whitespace-pre-line text-muted-foreground md:text-lg">{data.text}</p>}
          {data.cta && (
            <a
              href={data.cta.href}
              className="mt-8 inline-flex h-11 items-center rounded-full border border-border-strong px-5 text-sm font-semibold text-foreground transition-colors hover:border-muted-foreground"
            >
              {data.cta.label}
            </a>
          )}
        </div>
        <div className={cn('relative aspect-[4/3] overflow-hidden rounded-md bg-surface-2', data.mediaPosition === 'left' && 'md:order-1')}>
          <div data-anim="media" className="absolute inset-0">
            <SiteMedia asset={data.mediaId ? media[data.mediaId] : undefined} sizes="(min-width: 768px) 50vw, 100vw" />
          </div>
        </div>
      </div>
    </section>
  );
}
