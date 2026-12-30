import type { Metadata } from 'next';
import { AfxPageHeader } from '@/components/cms/AfxPageHeader';
import { ProductBoard } from '@/features/products/components/ProductBoard';
import { CustomIconsProvider } from '@/features/collections/components/custom-icons';
import { getCustomIcons } from '@/features/theme/queries';
import { productsCopy } from '@/features/products/copy';
import { listProducts } from '@/features/products/queries';
import { assertCanOrRedirect } from '@/server/auth/guards';

export const metadata: Metadata = { title: 'Produits' };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

/** Page CMS #5 — Produits (US-090 → US-093). `?produit=id` ouvre le panneau d'édition. */
export default async function ProductsPage({ searchParams }: PageProps<'/cms/produits'>) {
  await assertCanOrRedirect('content');
  const [{ rows, orderPending }, sp] = await Promise.all([listProducts(), searchParams]);
  return (
    <div className="flex flex-col">
      <AfxPageHeader eyebrow="Contenus" title={productsCopy.title} description={productsCopy.intro} />
      <CustomIconsProvider icons={await getCustomIcons()}>
        <ProductBoard rows={rows} orderPending={orderPending} initialSelected={first(sp.produit)} />
      </CustomIconsProvider>
    </div>
  );
}
