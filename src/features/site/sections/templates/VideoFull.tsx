import Image from 'next/image';
import { cn } from '@/core/utils/cn';
import { RichTitle } from '../../components/RichTitle';
import type { MediaMap } from '../../media';
import { AdaptiveVideo } from '../../motion/AdaptiveVideo';
import type { SectionMotion } from '../../motion/resolve';
import type { SectionData } from '../../schema';

type Props = { id: string; data: SectionData<'VIDEO_FULL'>; media: MediaMap; motion: SectionMotion };

/**
 * Modèle « Vidéo plein cadre ». Preset de section « Défilement lié » (US-176) : la vidéo, épinglée,
 * avance et recule avec le scroll ; sinon lecture muette en boucle. Le poster s'affiche tant que la
 * vidéo n'est pas prête ; en qualité basse ou en réduction des mouvements, il reste seul (CA3, R12).
 */
export function VideoFull({ id, data, media, motion }: Props) {
  const video = data.videoMediaId ? media[data.videoMediaId] : undefined;
  const poster = data.posterMediaId ? media[data.posterMediaId] : undefined;
  const posterUrl = poster?.url ?? video?.posterUrl ?? null;
  const scrub = motion.section.enabled && motion.section.preset === 'scrub';
  return (
    <section
      id={id}
      aria-labelledby={data.title ? `${id}-title` : undefined}
      aria-label={data.title ? undefined : 'Vidéo'}
      className={cn('relative border-t border-border', scrub && 'scrub-stage')}
    >
      <div className={cn('relative isolate flex min-h-[70svh] items-end overflow-hidden', scrub && 'sticky top-0 h-svh')}>
        <div aria-hidden className="absolute inset-0 -z-10 bg-surface">
          {posterUrl && <Image src={posterUrl} alt="" fill sizes="100vw" className="object-cover" />}
          {video?.desktopUrl && <AdaptiveVideo asset={video} posterUrl={posterUrl} mode={scrub ? 'scrub' : 'loop'} />}
          {(data.title || data.caption) && <div className="absolute inset-0 bg-background/40" />}
        </div>
        {(data.title || data.caption) && (
          <div className="mx-auto w-full max-w-7xl px-5 py-16 md:px-10">
            {data.title && (
              <RichTitle id={`${id}-title`} anim="title" text={data.title} className="max-w-3xl text-display-md text-foreground md:text-display-lg" />
            )}
            {data.caption && (
              <p data-anim="caption" className="mt-4 max-w-xl text-muted-foreground">
                {data.caption}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
