import type { ReactNode } from 'react';
import { cmsRoutes } from '@/config/routes';
import { PreviewMark } from '@/features/preview/components/PreviewMark';
import type { MediaMap } from './media';
import { Animate } from './motion/Animate';
import type { PublishedSite, SiteSceneRef, SiteSection } from './queries';
import { buildBlocks } from './section-blocks';
import { ChapterStory, type StoryChapter } from './sections/ChapterStory';
import type { SiteScene } from './three/types';
import { Contact } from './sections/Contact';
import { Hero } from './sections/Hero';
import { Partners } from './sections/Partners';
import { Products } from './sections/Products';
import { Projects } from './sections/Projects';
import { Reasons } from './sections/Reasons';
import { Gallery } from './sections/templates/Gallery';
import { Grid3 } from './sections/templates/Grid3';
import { Quote } from './sections/templates/Quote';
import { Stats } from './sections/templates/Stats';
import { TextMedia } from './sections/templates/TextMedia';
import { VideoFull } from './sections/templates/VideoFull';

type Props = { site: PublishedSite };

/** Éditeur à ouvrir depuis un bloc modifié en prévisualisation (US-131 CA3), ou `null` s'il n'a rien en attente. */
function pendingHref(site: PublishedSite, s: SiteSection): string | null {
  if (!site.preview) return null;
  if (site.pending.sections.includes(s.id)) return cmsRoutes.section(s.id);
  const c = site.pending.collections;
  if (s.kind === 'PRODUCTS' && c.products) return cmsRoutes.products;
  if (s.kind === 'PROJECTS' && c.projects) return cmsRoutes.projects;
  if (s.kind === 'PARTNERS' && c.partners) return cmsRoutes.partners;
  if (s.kind === 'REASONS' && c.reasons) return cmsRoutes.reasons;
  return null;
}

/** Scène prête pour le navigateur : URL du modèle résolue ; écartée si le modèle n'existe plus (R12). */
function toSiteScene(ref: SiteSceneRef | null, media: MediaMap): SiteScene | null {
  const model = ref ? media[ref.modelMediaId] : undefined;
  if (!ref || !model || model.type !== 'MODEL3D') return null;
  return {
    id: ref.id,
    fallbackMediaId: ref.fallbackMediaId,
    lighting: ref.lighting,
    cameras: ref.cameras,
    followPointer: ref.followPointer,
    deviceTilt: ref.deviceTilt,
    modelUrl: model.url,
  };
}

/** Sous-ensemble des médias utiles au récit (moins de données envoyées au composant client). */
function pickMedia(media: MediaMap, ids: Array<string | null | undefined>): MediaMap {
  const out: MediaMap = {};
  for (const id of ids) if (id && media[id]) out[id] = media[id];
  return out;
}

/**
 * `Section.kind` → composant (US-045). Seules les sections visibles et publiées arrivent ici
 * (filtrées par `getPublishedSite`), dans l'ordre de leur position. En prévisualisation,
 * les blocs modifiés sont repérés (US-131 CA2).
 */
export function SectionRenderer({ site }: Props) {
  const { media } = site;
  const chapterCount = site.sections.filter((s) => s.kind === 'CHAPTER').length;
  const mark = (key: string, href: string | null, node: ReactNode) =>
    href ? (
      <PreviewMark key={key} href={href}>
        {node}
      </PreviewMark>
    ) : (
      node
    );

  return buildBlocks<SiteSection>(site.sections).map((block) => {
    if (block.type === 'chapters') {
      const pendingChapter = block.chapters.find(({ section }) => pendingHref(site, section));
      const chapters: StoryChapter[] = block.chapters.flatMap(({ anchor, section }) =>
        section.kind === 'CHAPTER'
          ? [{ id: section.id, anchor, data: section.data, motion: section.motion, scene: toSiteScene(section.scene, media) }]
          : [],
      );
      const storyMedia = pickMedia(
        media,
        chapters.flatMap((c) => [c.data.mediaId, c.scene?.fallbackMediaId]),
      );
      return mark(
        block.anchor,
        pendingChapter ? pendingHref(site, pendingChapter.section) : null,
        <ChapterStory key={block.anchor} id={block.anchor} media={storyMedia} chapters={chapters} />,
      );
    }

    const { section: s, anchor: id, number } = block;
    // US-171 : chaque section anime ses éléments [data-anim] selon ses réglages.
    return mark(
      s.id,
      pendingHref(site, s),
      <Animate key={s.id} motion={s.motion}>
        {renderSection(site, s, id, number, chapterCount)}
      </Animate>,
    );
  });
}

function renderSection(site: PublishedSite, s: SiteSection, id: string, number: number, chapterCount: number): ReactNode {
  const { media } = site;
  switch (s.kind) {
    case 'HERO':
      return <Hero key={s.id} id={id} data={s.data} media={media} chapterCount={chapterCount} />;
    case 'PRODUCTS':
      return <Products key={s.id} id={id} number={number} data={s.data} products={site.products} media={media} />;
    case 'PROJECTS':
      return <Projects key={s.id} id={id} number={number} data={s.data} projects={site.projects} media={media} />;
    case 'PARTNERS':
      return <Partners key={s.id} id={id} number={number} data={s.data} partners={site.partners} media={media} />;
    case 'REASONS':
      return <Reasons key={s.id} id={id} number={number} data={s.data} reasons={site.reasons} />;
    case 'CONTACT':
      return <Contact key={s.id} id={id} number={number} data={s.data} settings={site.settings} />;
    case 'TEXT_MEDIA':
      return <TextMedia key={s.id} id={id} data={s.data} media={media} />;
    case 'GRID3':
      return <Grid3 key={s.id} id={id} data={s.data} media={media} />;
    case 'QUOTE':
      return <Quote key={s.id} id={id} data={s.data} media={media} />;
    case 'STATS':
      return <Stats key={s.id} id={id} data={s.data} />;
    case 'VIDEO_FULL':
      return <VideoFull key={s.id} id={id} data={s.data} media={media} motion={s.motion} />;
    case 'GALLERY':
      return <Gallery key={s.id} id={id} data={s.data} media={media} />;
    case 'CHAPTER':
      return null; // regroupés dans le bloc « chapters »
  }
}
