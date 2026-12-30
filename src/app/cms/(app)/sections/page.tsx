import { Layers } from 'lucide-react';
import type { Metadata } from 'next';
import { AfxEmptyState } from '@/components/cms/AfxEmptyState';
import { sectionsCopy } from '@/features/sections/copy';
import { assertCanOrRedirect } from '@/server/auth/guards';

export const metadata: Metadata = { title: 'Sections et chapitres' };

/** Aucun bloc ouvert : invitation à en choisir un dans la liste (US-080 CA3). */
export default async function SectionsIndexPage() {
  await assertCanOrRedirect('content');
  return <AfxEmptyState icon={Layers} title={sectionsCopy.pickTitle} description={sectionsCopy.pickIntro} />;
}
