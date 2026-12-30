import type { Metadata } from 'next';
import { AfxPageHeader } from '@/components/cms/AfxPageHeader';
import { AnimationEditor } from '@/features/animations/components/AnimationEditor';
import { animationsCopy } from '@/features/animations/copy';
import { getAnimationEditor } from '@/features/animations/queries';
import { assertCanOrRedirect } from '@/server/auth/guards';

export const metadata: Metadata = { title: 'Animations' };

/** Page CMS #13 — Éditeur d'animations (US-200 → US-205). `?section=` présélectionne une section (lien depuis l'aperçu). */
export default async function AnimationsPage({ searchParams }: { searchParams: Promise<{ section?: string }> }) {
  await assertCanOrRedirect('animations');
  const [{ section }, sections] = await Promise.all([searchParams, getAnimationEditor()]);
  return (
    <div className="flex flex-col">
      <AfxPageHeader eyebrow="Design" title={animationsCopy.title} description={animationsCopy.description} />
      <AnimationEditor sections={sections} initialSectionId={section ?? null} />
    </div>
  );
}
