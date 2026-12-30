import type { Metadata } from 'next';
import { AfxPageHeader } from '@/components/cms/AfxPageHeader';
import { ProjectBoard } from '@/features/projects/components/ProjectBoard';
import { projectsCopy } from '@/features/projects/copy';
import { listProjects } from '@/features/projects/queries';
import { assertCanOrRedirect } from '@/server/auth/guards';

export const metadata: Metadata = { title: 'Projets' };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

/** Page CMS #6 — Projets (US-110 → US-115). `?projet=id` ouvre le panneau d'édition. */
export default async function ProjectsPage({ searchParams }: PageProps<'/cms/projets'>) {
  await assertCanOrRedirect('content');
  const [{ rows, orderPending }, sp] = await Promise.all([listProjects(), searchParams]);
  return (
    <div className="flex flex-col">
      <AfxPageHeader eyebrow="Contenus" title={projectsCopy.title} description={projectsCopy.intro} />
      <ProjectBoard rows={rows} orderPending={orderPending} initialSelected={first(sp.projet)} />
    </div>
  );
}
