import type { Metadata } from 'next';
import { AfxPageHeader } from '@/components/cms/AfxPageHeader';
import { SceneEditor } from '@/features/scenes/components/SceneEditor';
import { scenesCopy } from '@/features/scenes/copy';
import { getScenesEditor } from '@/features/scenes/queries';
import { assertCanOrRedirect } from '@/server/auth/guards';

export const metadata: Metadata = { title: 'Scènes 3D' };

/** Page CMS #14 — Éditeur de scènes 3D (US-210 → US-215). `?scene=` ou `?section=` présélectionne un chapitre. */
export default async function ScenesPage({ searchParams }: { searchParams: Promise<{ scene?: string; section?: string }> }) {
  await assertCanOrRedirect('scenes');
  const [params, data] = await Promise.all([searchParams, getScenesEditor()]);
  return (
    <div className="flex flex-col">
      <AfxPageHeader eyebrow="Design" title={scenesCopy.title} description={scenesCopy.description} />
      <SceneEditor data={data} initial={{ sceneId: params.scene ?? null, sectionId: params.section ?? null }} />
    </div>
  );
}
