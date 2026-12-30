'use client';
import {
  columnFilteringFeature,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFns,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  useTable,
  type ColumnDef,
  type RowData,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ChevronsUpDown, Search } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/core/utils/cn';
import { cmsCopy } from './copy';

/** Fonctionnalités TanStack Table v9 utilisées par les tableaux du CMS : tri, recherche globale, pagination. */
export const afxTableFeatures = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  rowPaginationFeature,
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortFns,
  filterFns,
});

export type AfxTableFeatures = typeof afxTableFeatures;
// `any` : chaque colonne a son propre type de valeur (convention TanStack).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AfxColumnDef<TData extends RowData> = ColumnDef<AfxTableFeatures, TData, any>;

type Props<TData extends RowData> = {
  data: TData[];
  columns: AfxColumnDef<TData>[];
  /** Champ de recherche globale (placeholder) ; absent = pas de recherche. */
  searchPlaceholder?: string;
  pageSize?: number;
  /** Contenu affiché quand le tableau est vide (avant toute recherche). */
  empty?: ReactNode;
  toolbar?: ReactNode;
  getRowId?: (row: TData) => string;
  rowClassName?: (row: TData) => string | undefined;
  'aria-label'?: string;
};

/** Tableau CMS (TanStack Table) : tri par colonne, recherche, pagination, en-têtes accessibles. */
export function AfxDataTable<TData extends RowData>({
  data,
  columns,
  searchPlaceholder,
  pageSize = 25,
  empty,
  toolbar,
  getRowId,
  rowClassName,
  'aria-label': ariaLabel,
}: Props<TData>) {
  const table = useTable({
    features: afxTableFeatures,
    data,
    columns,
    getRowId: getRowId ? (row) => getRowId(row) : undefined,
    initialState: { pagination: { pageIndex: 0, pageSize } },
    globalFilterFn: 'includesString',
  });

  const rows = table.getRowModel().rows;
  const pageCount = table.getPageCount();
  const pageIndex = table.state.pagination.pageIndex;

  if (!data.length && empty) return <>{empty}</>;

  return (
    <div className="flex flex-col gap-4">
      {(searchPlaceholder || toolbar) && (
        <div className="flex flex-wrap items-center gap-3">
          {searchPlaceholder && (
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                type="search"
                className="pl-9"
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                value={String(table.state.globalFilter ?? '')}
                onChange={(e) => table.setGlobalFilter(e.target.value)}
              />
            </div>
          )}
          {toolbar && <div className="ml-auto flex items-center gap-2">{toolbar}</div>}
        </div>
      )}

      <div className="overflow-x-auto rounded-md border border-border">
        <Table aria-label={ariaLabel}>
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  const canSort = header.column.getCanSort();
                  return (
                    <TableHead key={header.id} aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}>
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1.5 hover:text-foreground"
                          onClick={header.column.getToggleSortingHandler()}
                          title={sorted === 'asc' ? cmsCopy.sortDesc : cmsCopy.sortAsc}
                        >
                          <table.FlexRender header={header} />
                          {sorted === 'asc' ? (
                            <ArrowUp className="size-3.5" aria-hidden />
                          ) : sorted === 'desc' ? (
                            <ArrowDown className="size-3.5" aria-hidden />
                          ) : (
                            <ChevronsUpDown className="size-3.5 opacity-50" aria-hidden />
                          )}
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rows.length ? (
              rows.map((row) => (
                <TableRow key={row.id} className={rowClassName?.(row.original)}>
                  {row.getAllCells().map((cell) => (
                    <TableCell key={cell.id}>
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="py-10 text-center text-muted-foreground">
                  {cmsCopy.noResults}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {pageCount > 1 && (
        <nav className={cn('flex items-center justify-end gap-3 text-xs text-muted-foreground')} aria-label="Pagination">
          <span>{cmsCopy.pageOf(pageIndex + 1, pageCount)}</span>
          <Button variant="outline" size="xs" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
            {cmsCopy.previous}
          </Button>
          <Button variant="outline" size="xs" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
            {cmsCopy.next}
          </Button>
        </nav>
      )}
    </div>
  );
}
