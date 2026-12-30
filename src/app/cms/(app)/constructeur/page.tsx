import type { Metadata } from 'next';
import { AfxPageHeader } from '@/components/cms/AfxPageHeader';
import { can } from '@/config/permissions';
import { SectionBuilder } from '@/features/builder/components/SectionBuilder';
import { builderCopy } from '@/features/builder/copy';
import { getBuilder } from '@/features/builder/queries';
import { assertCanOrRedirect } from '@/server/auth/guards';

export const metadata: Metadata = { title: 'Constructeur' };

/** Page CMS #15 — Constructeur de sections (US-220 → US-223). */
export default async function BuilderPage() {
  const session = await assertCanOrRedirect('builder');
  const data = await getBuilder();
  return (
    <div className="flex flex-col">
      <AfxPageHeader eyebrow="Design" title={builderCopy.title} description={builderCopy.description} />
      <SectionBuilder data={data} canEditContent={can(session.user.role, 'content')} />
    </div>
  );
}
