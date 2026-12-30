import Image from 'next/image';
import { SectionHeading } from '../components/RichTitle';
import { siteCopy } from '../copy';
import type { MediaMap } from '../media';
import type { SitePartner } from '../queries';
import type { SectionData } from '../schema';

type Props = { id: string; number: number; data: SectionData<'PARTNERS'>; partners: SitePartner[]; media: MediaMap };

const isWebUrl = (url: string | null): url is string => !!url && /^https?:\/\/[^\s]+$/i.test(url);

/**
 * Logos partenaires dans l'ordre du CMS (US-041) : monochromes, couleur d'origine au survol ou au focus.
 * Un logo avec lien ouvre le site du partenaire dans un nouvel onglet ; sans lien, il n'est pas cliquable.
 * Texte alternatif = nom du partenaire (CA4).
 */
export function Partners({ id, number, data, partners, media }: Props) {
  if (!partners.length) return null;
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="border-t border-border py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-5 md:px-10">
        <SectionHeading id={`${id}-title`} number={number} eyebrow={data.eyebrow} title={data.title} intro={data.intro} />
        <ul data-anim="logos" data-anim-stagger className="grid grid-cols-2 border-t border-l border-border sm:grid-cols-3 lg:grid-cols-4">
          {partners.map((p) => {
            const logo = media[p.logoId];
            const content = logo ? (
              <Image
                src={logo.url}
                alt={p.name}
                width={logo.width ?? 240}
                height={logo.height ?? 96}
                sizes="200px"
                className="max-h-12 w-auto object-contain opacity-60 grayscale transition-[filter,opacity] duration-(--duration-base) group-hover:opacity-100 group-hover:grayscale-0 group-focus-visible:opacity-100 group-focus-visible:grayscale-0"
              />
            ) : (
              <span className="font-mono text-xs tracking-widest text-muted-foreground uppercase">{p.name}</span>
            );
            const cell = 'group flex h-28 items-center justify-center border-r border-b border-border px-6 md:h-36';
            return (
              <li key={p.id} className="contents">
                {isWebUrl(p.url) ? (
                  <a href={p.url} target="_blank" rel="noopener noreferrer" className={cell}>
                    {content}
                    <span className="sr-only"> {siteCopy.opensNewTab}</span>
                  </a>
                ) : (
                  <div className={cell}>{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
