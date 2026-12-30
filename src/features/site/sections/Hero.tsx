import { ArrowDown, Play } from 'lucide-react';
import Image from 'next/image';
import { RichTitle } from '../components/RichTitle';
import { AdaptiveVideo } from '../motion/AdaptiveVideo';
import { siteCopy } from '../copy';
import type { MediaMap } from '../media';
import type { SectionData } from '../schema';

type Props = { id: string; data: SectionData<'HERO'>; media: MediaMap; chapterCount: number };

/**
 * Ouverture du récit (US-030). Le poster s'affiche immédiatement (image prioritaire), puis la vidéo
 * d'ouverture en boucle prend le relais par-dessus : `mobile.mp4` sous 900 px, `desktop.mp4` au-delà
 * (qualité adaptative fine à l'étape 17). Tout le texte vient du contenu publié (CA4).
 */
export function Hero({ id, data, media, chapterCount }: Props) {
  const poster = data.posterMediaId ? media[data.posterMediaId] : undefined;
  const video = data.videoMediaId ? media[data.videoMediaId] : undefined;
  const posterUrl = poster?.url ?? video?.posterUrl ?? null;

  return (
    <section id={id} aria-labelledby={`${id}-title`} className="relative isolate flex min-h-svh flex-col justify-end overflow-hidden">
      <div aria-hidden className="absolute inset-0 -z-10 bg-surface">
        {posterUrl && <Image src={posterUrl} alt="" fill priority sizes="100vw" className="object-cover" />}
        {/* Vidéo choisie selon la qualité détectée, après le poster (US-030 CA2, US-183). */}
        {video?.desktopUrl && <AdaptiveVideo asset={video} posterUrl={posterUrl} eager />}
        {/* Voile uni pour la lisibilité du texte (pas de dégradé décoratif — R20). */}
        <div className="absolute inset-0 bg-background/55" />
      </div>

      <div className="mx-auto w-full max-w-7xl px-5 pt-32 pb-10 md:px-10 md:pb-16">
        {data.eyebrow && <p className="eyebrow mb-6 text-accent-text">{data.eyebrow}</p>}
        <RichTitle
          as="h1"
          id={`${id}-title`}
          anim="title"
          text={data.title}
          className="max-w-5xl text-display-lg text-foreground md:text-display-xl xl:text-display-xxl"
        />
        {data.subtitle && <p data-anim="subtitle" className="mt-6 max-w-xl text-base text-muted-foreground md:text-lg">{data.subtitle}</p>}

        <div data-anim="ctas" data-anim-stagger className="mt-9 flex flex-wrap items-center gap-4">
          <a
            href={data.ctaPrimary.href}
            className="inline-flex h-12 items-center rounded-full bg-primary px-6 text-[15px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
          >
            {data.ctaPrimary.label}
          </a>
          {data.ctaSecondary && (
            <a
              href={data.ctaSecondary.href}
              className="inline-flex h-12 items-center gap-2 rounded-full border border-border-strong px-6 text-[15px] font-semibold text-foreground transition-colors hover:border-muted-foreground"
            >
              {data.filmLabel ? <Play className="size-4" aria-hidden /> : null}
              {data.ctaSecondary.label}
            </a>
          )}
        </div>

        {/* US-030 CA5 : indication de défilement. */}
        <div className="mt-16 flex items-center justify-between border-t border-border pt-5 font-mono text-[11px] tracking-widest text-subtle-foreground uppercase">
          <span className="flex items-center gap-2">
            <ArrowDown className="size-3.5 motion-safe:animate-bounce" aria-hidden />
            {siteCopy.scrollHint}
          </span>
          {chapterCount > 0 && <span className="hidden sm:inline">{siteCopy.chapterCounter(0, chapterCount)}</span>}
        </div>
      </div>
    </section>
  );
}
