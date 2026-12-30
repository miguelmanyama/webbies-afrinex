import type { Metadata } from 'next';
import { AfxPageHeader } from '@/components/cms/AfxPageHeader';
import { ReasonBoard } from '@/features/reasons/components/ReasonBoard';
import { CustomIconsProvider } from '@/features/collections/components/custom-icons';
import { getCustomIcons } from '@/features/theme/queries';
import { reasonsCopy } from '@/features/reasons/copy';
import { listReasons } from '@/features/reasons/queries';
import { assertCanOrRedirect } from '@/server/auth/guards';

export const metadata: Metadata = { title: 'Pourquoi Afrinex' };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

/** Page CMS #8 — Arguments « Pourquoi Afrinex » (US-104 → US-107). `?argument=id` ouvre le panneau d'édition. */
export default async function ReasonsPage({ searchParams }: PageProps<'/cms/arguments'>) {
  await assertCanOrRedirect('content');
  const [{ rows, orderPending, activeCount }, sp] = await Promise.all([listReasons(), searchParams]);
  return (
    <div className="flex flex-col">
      <AfxPageHeader eyebrow="Contenus" title={reasonsCopy.title} description={reasonsCopy.intro} />
      <CustomIconsProvider icons={await getCustomIcons()}>
        <ReasonBoard rows={rows} orderPending={orderPending} activeCount={activeCount} initialSelected={first(sp.argument)} />
      </CustomIconsProvider>
    </div>
  );
}
