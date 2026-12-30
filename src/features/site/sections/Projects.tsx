import { SectionHeading } from '../components/RichTitle';
import type { MediaMap } from '../media';
import type { SiteProject } from '../queries';
import type { SectionData } from '../schema';
import { ProjectList, type ProjectItem } from './ProjectPreview';
import { displayHost } from './project-pool';

type Props = { id: string; number: number; data: SectionData<'PROJECTS'>; projects: SiteProject[]; media: MediaMap };

/**
 * Projets réalisés (US-050 → US-055). Liste éditoriale ; desktop : aperçu live au survol (iframe isolée)
 * ou aperçu de secours ; mobile : cartes statiques. Le clic ouvre toujours le site dans un nouvel onglet (R14).
 */
export function Projects({ id, number, data, projects, media }: Props) {
  const items: ProjectItem[] = projects.flatMap((p) => {
    const fallback = media[p.fallbackMediaId];
    if (!fallback) return []; // R15 : jamais de projet sans aperçu de secours
    return [
      {
        id: p.id,
        title: p.data.title,
        description: p.data.description,
        year: p.data.year,
        url: p.data.url,
        host: displayHost(p.data.url),
        live: p.previewMode === 'LIVE',
        fallback: {
          type: fallback.type === 'VIDEO' ? 'VIDEO' : 'IMAGE',
          url: fallback.type === 'VIDEO' ? (fallback.desktopUrl ?? fallback.url) : fallback.url,
          posterUrl: fallback.type === 'VIDEO' ? fallback.posterUrl : fallback.url,
          alt: fallback.alt || p.data.title,
        },
      },
    ];
  });
  if (!items.length) return null;

  return (
    <section id={id} aria-labelledby={`${id}-title`} className="border-t border-border py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-5 md:px-10">
        <SectionHeading id={`${id}-title`} number={number} eyebrow={data.eyebrow} title={data.title} intro={data.intro} />
        <div data-anim="list">
          <ProjectList items={items} />
        </div>
      </div>
    </section>
  );
}
