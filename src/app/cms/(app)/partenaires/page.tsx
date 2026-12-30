import type { Metadata } from 'next';
import { AfxPageHeader } from '@/components/cms/AfxPageHeader';
import { PartnerBoard } from '@/features/partners/components/PartnerBoard';
import { partnersCopy } from '@/features/partners/copy';
import { listPartners } from '@/features/partners/queries';
import { assertCanOrRedirect } from '@/server/auth/guards';

export const metadata: Metadata = { title: 'Partenaires' };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

/** Page CMS #7 — Partenaires (US-100 → US-103). `?partenaire=id` ouvre le panneau d'édition. */
export default async function PartnersPage({ searchParams }: PageProps<'/cms/partenaires'>) {
  await assertCanOrRedirect('content');
  const [{ rows, orderPending }, sp] = await Promise.all([listPartners(), searchParams]);
  return (
    <div className="flex flex-col">
      <AfxPageHeader eyebrow="Contenus" title={partnersCopy.title} description={partnersCopy.intro} />
      <PartnerBoard rows={rows} orderPending={orderPending} initialSelected={first(sp.partenaire)} />
    </div>
  );
}
