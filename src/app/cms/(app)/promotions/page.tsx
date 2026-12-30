import { Megaphone, Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AfxEmptyState } from '@/components/cms/AfxEmptyState';
import { AfxPageHeader } from '@/components/cms/AfxPageHeader';
import { Button } from '@/components/ui/button';
import { CampaignForm } from '@/features/campaigns/components/CampaignForm';
import { CampaignTable } from '@/features/campaigns/components/CampaignTable';
import { campaignsCopy } from '@/features/campaigns/copy';
import { emptyCampaign, getActiveTokens, getCampaignForm, listBadgeProducts, listCampaigns, paletteSwatches } from '@/features/campaigns/queries';
import { campaignHref } from '@/features/campaigns/rules';
import { campaignTabSchema } from '@/features/campaigns/schema';
import { assertCanOrRedirect } from '@/server/auth/guards';

export const metadata: Metadata = { title: 'Promotions' };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Page CMS #9 — Promotions et campagnes (US-140 → US-146) : onglet et campagne ouverte dans l'URL. */
export default async function CampaignsPage({ searchParams }: PageProps<'/cms/promotions'>) {
  await assertCanOrRedirect('campaigns');
  const sp = await searchParams;
  const tab = campaignTabSchema.parse(first(sp.onglet));
  const open = first(sp.campagne);
  const [{ rows, counts }, detail, tokens] = await Promise.all([
    listCampaigns(tab),
    open && open !== 'nouvelle' ? getCampaignForm(open) : null,
    getActiveTokens(),
  ]);
  const form = open === 'nouvelle' ? { values: emptyCampaign, media: null } : detail;
  const products = form ? await listBadgeProducts(form.values.badges.map((b) => b.productId)) : [];
  const newButton = (
    <Button asChild size="sm">
      <Link href={campaignHref(tab, 'nouvelle')} scroll={false}>
        <Plus aria-hidden />
        {campaignsCopy.newCampaign}
      </Link>
    </Button>
  );

  return (
    <div className="flex flex-col">
      <AfxPageHeader eyebrow="Commercial" title={campaignsCopy.title} description={campaignsCopy.description} actions={newButton} />
      {counts.toutes === 0 ? (
        <AfxEmptyState icon={Megaphone} title={campaignsCopy.emptyTitle} description={campaignsCopy.emptyIntro} action={newButton} />
      ) : (
        <CampaignTable rows={rows} counts={counts} tab={tab} selectedId={form?.values.id ?? null} />
      )}
      {form && (
        <CampaignForm key={form.values.id ?? 'nouvelle'} initial={form.values} media={form.media} palette={paletteSwatches(tokens)} products={products} tab={tab} />
      )}
    </div>
  );
}
