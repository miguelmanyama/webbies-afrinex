import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SectionEditor } from '@/features/sections/components/SectionEditor';
import { getSectionDetail } from '@/features/sections/queries';
import { assertCanOrRedirect } from '@/server/auth/guards';

export const metadata: Metadata = { title: 'Sections et chapitres' };

/** Éditeur d'un bloc (US-081 → US-084) ; l'identifiant inconnu renvoie la page 404. */
export default async function SectionEditPage({ params }: PageProps<'/cms/sections/[id]'>) {
  await assertCanOrRedirect('content');
  const { id } = await params;
  const section = await getSectionDetail(id);
  if (!section) notFound();
  return <SectionEditor key={section.id} section={section} />;
}
