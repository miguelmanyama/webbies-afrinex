import { SectionHeading } from '../../components/RichTitle';
import { SiteMedia } from '../../components/SiteMedia';
import type { MediaMap } from '../../media';
import type { SectionData } from '../../schema';

type Props = { id: string; data: SectionData<'GRID3'>; media: MediaMap };

/** Modèle « Grille 3 colonnes » : jusqu'à trois blocs titre + texte, visuel facultatif. */
export function Grid3({ id, data, media }: Props) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="border-t border-border py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-5 md:px-10">
        <SectionHeading id={`${id}-title`} eyebrow={data.eyebrow} title={data.title} />
        <ul data-anim="cards" data-anim-stagger className="grid gap-10 md:grid-cols-3">
          {data.items.map((item, i) => (
            <li key={i} className="flex flex-col gap-4 border-t border-border pt-6">
              {item.mediaId && (
                <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-surface-2">
                  <SiteMedia asset={media[item.mediaId]} alt={item.title} sizes="(min-width: 768px) 33vw, 100vw" />
                </div>
              )}
              <h3 className="text-xl font-semibold text-foreground">{item.title}</h3>
              {item.text && <p className="text-sm text-muted-foreground">{item.text}</p>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
