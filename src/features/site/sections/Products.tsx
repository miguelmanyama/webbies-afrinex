import { cn } from '@/core/utils/cn';
import { SectionHeading } from '../components/RichTitle';
import { SiteMedia } from '../components/SiteMedia';
import { siteCopy } from '../copy';
import { SiteIcon } from '../icons';
import { AnimatedIcon } from '../motion/AnimatedIcon';
import type { MediaMap } from '../media';
import type { SiteProduct } from '../queries';
import type { SectionData } from '../schema';

type Props = { id: string; number: number; data: SectionData<'PRODUCTS'>; products: SiteProduct[]; media: MediaMap };

/**
 * Produits publiés dans l'ordre du CMS (US-040). Badge « Promo » (plein) ou « Nouveau » (contour)
 * tant qu'une campagne active les porte (R5). Desktop : grille, filet supérieur primaire et léger zoom
 * au survol ; mobile : carrousel horizontal aimanté, la carte suivante dépasse pour signaler le geste.
 */
export function Products({ id, number, data, products, media }: Props) {
  if (!products.length) return null;
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="border-t border-border py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-5 md:px-10">
        <SectionHeading id={`${id}-title`} number={number} eyebrow={data.eyebrow} title={data.title} intro={data.intro} />
      </div>
      <ul
        data-anim="cards"
        data-anim-stagger
        className={cn(
          // Mobile : défilement horizontal aimanté (cartes à 72 %, la suivante dépasse de 28 %).
          'flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-5 px-5 pb-4 [scrollbar-width:none]',
          // Desktop : grille éditoriale.
          'md:mx-auto md:grid md:max-w-7xl md:snap-none md:grid-cols-2 md:gap-6 md:overflow-visible md:px-10 lg:grid-cols-4',
        )}
      >
        {products.map((p) => (
          <li key={p.id} className="w-[72%] shrink-0 snap-start md:w-auto">
            <article data-icon-hover className="group flex h-full flex-col border-t-2 border-border pt-5 transition-colors duration-(--duration-slow) ease-cine hover:border-primary">
              <div className="relative mb-5 aspect-[4/3] overflow-hidden rounded-md bg-surface-2">
                <SiteMedia
                  asset={p.data.mediaId ? media[p.data.mediaId] : undefined}
                  alt={p.data.name}
                  sizes="(min-width: 1024px) 25vw, (min-width: 768px) 50vw, 72vw"
                  className="transition-transform duration-(--duration-slow) ease-cine group-hover:scale-[1.04]"
                />
                {p.badge && (
                  <span
                    className={cn(
                      'absolute top-3 left-3 rounded-full px-2.5 py-0.5 font-mono text-[11px] tracking-wider uppercase',
                      p.badge === 'PROMO' ? 'bg-primary text-primary-foreground' : 'border border-foreground bg-background/70 text-foreground',
                    )}
                  >
                    {p.badge === 'PROMO' ? siteCopy.promo : siteCopy.new}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <AnimatedIcon className="size-5 shrink-0 text-accent-text" lottieSrc={p.iconLottieUrl}>
                  <SiteIcon name={p.data.icon} svgUrl={p.iconSvgUrl} className="size-5" />
                </AnimatedIcon>
                <h3 className="text-lg font-semibold text-foreground">{p.data.name}</h3>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{p.data.description}</p>
            </article>
          </li>
        ))}
      </ul>
    </section>
  );
}
