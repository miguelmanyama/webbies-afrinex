import { History } from 'lucide-react';
import { AfxEmptyState } from '@/components/cms/AfxEmptyState';
import { contentTypes, historyCopy } from '../copy';
import type { VersionComparison, VersionsPage } from '../queries';
import { historyHref } from '../rules';
import type { HistoryFilters as Filters } from '../schema';
import { HistoryFilters } from './HistoryFilters';
import { HistoryPagination } from './HistoryNav';
import { RestoreButton } from './RestoreButton';
import { VersionDiff } from './VersionDiff';
import { VersionList } from './VersionList';

type Props = { filters: Filters; data: VersionsPage; comparison: VersionComparison | null };

/** Onglet « Versions » : filtres type / auteur (US-230 CA3), liste, comparaison (US-231) et restauration (US-232). */
export function VersionsView({ filters, data, comparison }: Props) {
  const f = filters.versions;
  const hasFilter = Boolean(f.type || f.author);
  if (!data.total && !hasFilter) {
    return <AfxEmptyState icon={History} title={historyCopy.noVersions} description={historyCopy.noVersionsIntro} />;
  }
  const hrefOf = (patch: Partial<Filters['versions']>) => historyHref({ ...filters, versions: { ...f, page: data.page } }, { versions: patch });

  return (
    <>
      <HistoryFilters
        resetHref={historyHref(filters, { versions: { type: undefined, author: undefined, page: 1, selected: undefined } })}
        fields={[
          { kind: 'select', name: 'type', label: historyCopy.contentType, value: f.type, allLabel: historyCopy.allTypes, options: contentTypes.map((t) => ({ value: t, label: historyCopy.contentTypes[t] })) },
          { kind: 'select', name: 'auteur', label: historyCopy.author, value: f.author, allLabel: historyCopy.allAuthors, options: data.authors },
        ]}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          {data.items.length ? (
            <VersionList items={data.items} selectedId={comparison?.selected.id ?? null} hrefOf={(id) => hrefOf({ selected: id })} />
          ) : (
            <p className="rounded-md border border-dashed border-border-strong py-10 text-center text-sm text-muted-foreground">{historyCopy.noVersionMatch}</p>
          )}
          <HistoryPagination page={data.page} pageCount={data.pageCount} hrefOf={(page) => hrefOf({ page, selected: undefined })} />
        </div>
        <div className="min-w-0 lg:sticky lg:top-6 lg:self-start">
          {comparison ? (
            <VersionDiff
              comparison={comparison}
              actions={
                !comparison.isCurrent && (
                  <RestoreButton
                    key={comparison.selected.id}
                    versionId={comparison.selected.id}
                    missingMedia={comparison.missingMedia}
                  />
                )
              }
            />
          ) : (
            <p className="rounded-md border border-dashed border-border-strong px-6 py-16 text-center text-sm text-muted-foreground">
              {f.selected ? historyCopy.versionNotFound : historyCopy.selectHint}
            </p>
          )}
        </div>
      </div>
    </>
  );
}
