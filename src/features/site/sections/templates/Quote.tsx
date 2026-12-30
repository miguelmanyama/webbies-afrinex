import { SiteMedia } from '../../components/SiteMedia';
import type { MediaMap } from '../../media';
import type { SectionData } from '../../schema';

type Props = { id: string; data: SectionData<'QUOTE'>; media: MediaMap };

/** Modèle « Citation » : grande citation display, auteur et fonction, portrait facultatif. */
export function Quote({ id, data, media }: Props) {
  return (
    <section id={id} aria-label={`Citation — ${data.author}`} className="border-t border-border py-20 md:py-32">
      <figure className="mx-auto flex max-w-5xl flex-col gap-10 px-5 md:px-10">
        <blockquote className="display text-display-sm text-foreground md:text-display-lg">
          <p data-anim="quote">« {data.quote} »</p>
        </blockquote>
        <figcaption data-anim="author" className="flex items-center gap-4">
          {data.mediaId && (
            <span className="relative size-14 overflow-hidden rounded-full bg-surface-2">
              <SiteMedia asset={media[data.mediaId]} alt={data.author} sizes="56px" />
            </span>
          )}
          <span className="flex flex-col">
            <span className="font-semibold text-foreground">{data.author}</span>
            {data.role && <span className="text-sm text-muted-foreground">{data.role}</span>}
          </span>
        </figcaption>
      </figure>
    </section>
  );
}
