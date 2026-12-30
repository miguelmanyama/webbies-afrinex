import { historyCopy } from '../copy';
import type { AuditPage } from '../queries';
import { historyHref } from '../rules';
import { auditActions, type HistoryFilters as Filters } from '../schema';
import { AuditTable } from './AuditTable';
import { HistoryFilters } from './HistoryFilters';
import { HistoryPagination } from './HistoryNav';

/** Onglet « Journal d'activité » (US-233) : filtres utilisateur / action / période, tableau en lecture seule, pagination. */
export function AuditView({ filters, data }: { filters: Filters; data: AuditPage }) {
  const a = filters.audit;
  return (
    <>
      <HistoryFilters
        hidden={{ onglet: 'journal' }}
        resetHref={historyHref(filters, { audit: { user: undefined, action: undefined, from: undefined, to: undefined, page: 1 } })}
        fields={[
          { kind: 'select', name: 'utilisateur', label: historyCopy.user, value: a.user, allLabel: historyCopy.allUsers, options: data.users },
          { kind: 'select', name: 'action', label: historyCopy.action, value: a.action, allLabel: historyCopy.allActions, options: auditActions.map((x) => ({ value: x, label: historyCopy.actions[x] })) },
          { kind: 'date', name: 'du', label: historyCopy.from, value: a.from },
          { kind: 'date', name: 'au', label: historyCopy.to, value: a.to },
        ]}
      />
      <div className="flex flex-col gap-4">
        <p className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
          <span>{historyCopy.auditIntro}</span>
          <span className="tabular-nums">{historyCopy.total(data.total)}</span>
        </p>
        <AuditTable items={data.items} />
        <HistoryPagination page={data.page} pageCount={data.pageCount} hrefOf={(page) => historyHref({ ...filters, audit: { ...a, page: data.page } }, { audit: { page } })} />
      </div>
    </>
  );
}
