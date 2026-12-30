import type { Metadata } from 'next';
import { AfxPageHeader } from '@/components/cms/AfxPageHeader';
import { Inbox } from '@/features/contact/components/Inbox';
import { RequestDetail } from '@/features/contact/components/RequestDetail';
import { inboxCopy } from '@/features/contact/inbox-copy';
import { parseInboxFilters } from '@/features/contact/inbox-schema';
import { getRequest, listRequests } from '@/features/contact/queries';
import { assertCanOrRedirect } from '@/server/auth/guards';

export const metadata: Metadata = { title: 'Demandes' };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Page CMS #16 — Demandes de contact (US-160 → US-164), Éditeur et Administrateur uniquement (R3). */
export default async function RequestsPage({ searchParams }: PageProps<'/cms/demandes'>) {
  await assertCanOrRedirect('requests');
  const sp = await searchParams;
  const filters = parseInboxFilters({ statut: first(sp.statut), q: first(sp.q), page: first(sp.page), demande: first(sp.demande) });
  const [data, detail] = await Promise.all([listRequests(filters), filters.selected ? getRequest(filters.selected) : null]);

  return (
    <div className="flex flex-col">
      <AfxPageHeader eyebrow="Commercial" title={inboxCopy.title} description={inboxCopy.description} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Inbox data={data} filters={{ ...filters, page: data.page }} rawQuery={first(sp.q) ?? ''} now={new Date().toISOString()} />
        <div className="lg:sticky lg:top-6 lg:self-start">
          {detail ? (
            <RequestDetail key={detail.id} request={detail} />
          ) : (
            <p className="rounded-md border border-dashed border-border-strong px-6 py-16 text-center text-sm text-muted-foreground">{inboxCopy.selectHint}</p>
          )}
        </div>
      </div>
    </div>
  );
}
