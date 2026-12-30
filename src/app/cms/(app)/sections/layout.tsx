import { AfxPageHeader } from '@/components/cms/AfxPageHeader';
import { SectionList } from '@/features/sections/components/SectionList';
import { sectionsCopy } from '@/features/sections/copy';
import { listSections } from '@/features/sections/queries';
import { assertCanOrRedirect } from '@/server/auth/guards';

/**
 * Page CMS #4 — Sections et chapitres (US-080) : la liste des blocs reste en place (layout) pendant
 * qu'on passe d'un éditeur à l'autre. Rendu sous le <Suspense> de la coque CMS (session lue en aval) ;
 * chaque page refait son propre contrôle d'accès (un layout ne protège pas ses pages).
 */
export default async function SectionsLayout({ children }: LayoutProps<'/cms/sections'>) {
  await assertCanOrRedirect('content');
  const items = await listSections();
  return (
    <div className="flex flex-col">
      <AfxPageHeader eyebrow={sectionsCopy.eyebrow} title={sectionsCopy.title} description={sectionsCopy.description} />
      <div className="grid gap-8 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <SectionList items={items} />
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
