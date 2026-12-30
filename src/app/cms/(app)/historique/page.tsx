import type { Metadata } from 'next';
import { AfxPageHeader } from '@/components/cms/AfxPageHeader';
import { AuditView } from '@/features/history/components/AuditView';
import { HistoryTabs } from '@/features/history/components/HistoryNav';
import { VersionsView } from '@/features/history/components/VersionsView';
import { historyCopy } from '@/features/history/copy';
import { getVersionComparison, listAudit, listVersions } from '@/features/history/queries';
import { historyHref } from '@/features/history/rules';
import { parseHistoryFilters } from '@/features/history/schema';
import { assertCanOrRedirect } from '@/server/auth/guards';

export const metadata: Metadata = { title: 'Historique et journal' };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const keys = ['onglet', 'type', 'auteur', 'version', 'utilisateur', 'action', 'du', 'au', 'page'] as const;

/**
 * Page CMS #19 — Historique des versions et journal d'activité (US-230 → US-233), Administrateur
 * uniquement (R3). Onglet, filtres, page et version ouverte vivent dans l'URL.
 */
export default async function HistoryPage({ searchParams }: PageProps<'/cms/historique'>) {
  await assertCanOrRedirect('history');
  const sp = await searchParams;
  const filters = parseHistoryFilters(Object.fromEntries(keys.map((k) => [k, first(sp[k])])));

  let body;
  if (filters.tab === 'journal') {
    body = <AuditView filters={filters} data={await listAudit(filters.audit)} />;
  } else {
    const asked = filters.versions.selected;
    const [data, chosen] = await Promise.all([listVersions(filters.versions), asked ? getVersionComparison(asked) : null]);
    // Sans sélection : la version en ligne, comparée à la précédente.
    const comparison = asked ? chosen : data.currentId ? await getVersionComparison(data.currentId) : null;
    body = <VersionsView filters={filters} data={data} comparison={comparison} />;
  }

  return (
    <div className="flex flex-col">
      <AfxPageHeader eyebrow={historyCopy.eyebrow} title={historyCopy.title} description={historyCopy.description} />
      <HistoryTabs tab={filters.tab} hrefOf={(tab) => historyHref(filters, { tab })} />
      {body}
    </div>
  );
}
