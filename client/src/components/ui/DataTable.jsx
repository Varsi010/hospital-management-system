import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Search } from 'lucide-react';
import { EmptyState, ErrorState, Spinner } from './Feedback';
import { useFetch } from '../../hooks/useFetch';

/**
 * Table with sortable headers, loading / empty / error states.
 * columns: [{ key, header, render?(row), sortKey?, className? }]
 */
export function DataTable({ columns, rows, loading, error, onRetry, sort, onSort, rowKey = 'id', onRowClick, emptyTitle = 'No records found', emptyMessage, emptyAction, footer }) {
  const hasRows = Array.isArray(rows) && rows.length > 0;
  return (
    <div className="card overflow-hidden">
      <div className="relative overflow-x-auto">
        <table className="table-base">
          <thead>
            <tr>
              {columns.map((col) => {
                const active = sort && col.sortKey && sort.sortBy === col.sortKey;
                const ariaSort = active ? (sort.sortDir === 'asc' ? 'ascending' : 'descending') : undefined;
                return (
                  <th key={col.key} scope="col" aria-sort={ariaSort} className={col.headerClassName || ''}>
                    {col.sortKey && onSort ? (
                      <button type="button" onClick={() => onSort(col.sortKey)} className="inline-flex items-center gap-1 uppercase hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
                        {col.header}
                        {active ? sort.sortDir === 'asc' ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5 opacity-30" />}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {hasRows &&
              rows.map((row, index) => (
                <tr
                  key={row[rowKey] ?? index}
                  onClick={onRowClick ? (e) => {
                    if (e.target.closest('a, button, input, select, textarea, label')) return;
                    onRowClick(row);
                  } : undefined}
                  className={onRowClick ? 'cursor-pointer hover:bg-slate-50' : ''}
                >
                  {columns.map((col) => (
                    <td key={col.key} className={col.className || ''}>
                      {col.render ? col.render(row) : row[col.key] ?? '—'}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
        {loading && hasRows ? (
          <div className="absolute inset-0 flex items-center justify-center bg-white/60">
            <Spinner />
          </div>
        ) : null}
      </div>
      {loading && !hasRows ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
          <Spinner /> Loading...
        </div>
      ) : null}
      {!loading && error ? <ErrorState error={error} onRetry={onRetry} /> : null}
      {!loading && !error && !hasRows ? <EmptyState title={emptyTitle} message={emptyMessage} action={emptyAction} /> : null}
      {footer}
    </div>
  );
}

export function Pagination({ meta, onPageChange }) {
  if (!meta || meta.total === 0) return null;
  const { page, pageSize, total, totalPages } = meta;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  return (
    <nav className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-600 sm:flex-row" aria-label="Pagination">
      <p>
        Showing <span className="font-medium">{from}</span>–<span className="font-medium">{to}</span> of <span className="font-medium">{total}</span>
      </p>
      <div className="flex items-center gap-2">
        <button type="button" className="btn-secondary btn-sm" onClick={() => onPageChange(page - 1)} disabled={page <= 1} aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span>
          Page {page} of {totalPages}
        </span>
        <button type="button" className="btn-secondary btn-sm" onClick={() => onPageChange(page + 1)} disabled={page >= totalPages} aria-label="Next page">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </nav>
  );
}

/**
 * Server-driven table: fetches `path` with filters + page + sort and renders
 * DataTable + Pagination. Page resets when filters change.
 */
export function RemoteTable({ path, filters = {}, columns, defaultSort, rowLink, onRowClick, pageSize = 20, reloadKey = 0, emptyTitle, emptyMessage, emptyAction }) {
  const navigate = useNavigate();
  const filterKey = JSON.stringify(filters);
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const [sort, setSort] = useState(defaultSort || { sortBy: '', sortDir: '' });

  const { data, meta, loading, error, reload } = useFetch(path, { ...filters, page, pageSize, sortBy: sort.sortBy, sortDir: sort.sortDir, _r: reloadKey || undefined });

  const toggleSort = (key) => {
    setSort((s) => ({ sortBy: key, sortDir: s.sortBy === key && s.sortDir === 'asc' ? 'desc' : 'asc' }));
    setPageState({ key: filterKey, page: 1 });
  };

  const handleRowClick = onRowClick || (rowLink ? (row) => navigate(rowLink(row)) : undefined);

  return (
    <DataTable
      columns={columns}
      rows={data || []}
      loading={loading}
      error={error}
      onRetry={reload}
      sort={sort}
      onSort={toggleSort}
      onRowClick={handleRowClick}
      emptyTitle={emptyTitle}
      emptyMessage={emptyMessage}
      emptyAction={emptyAction}
      footer={<Pagination meta={meta} onPageChange={(p) => setPageState({ key: filterKey, page: p })} />}
    />
  );
}

/** Search box that reports changes after the user stops typing. */
export function SearchInput({ value = '', onChange, placeholder = 'Search...', label = 'Search', className = '' }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (text === value) return undefined;
    const t = setTimeout(() => onChange(text), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  const inputId = `search-${String(label).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <div className={`relative self-end ${className}`}>
      <label className="sr-only" htmlFor={inputId}>
        {label}
      </label>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
      <input id={inputId} type="search" className="input pl-9" placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} />
    </div>
  );
}

/** Horizontal filter bar that wraps on small screens. */
export function FilterBar({ children }) {
  return <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-end lg:[&>*]:min-w-[180px]">{children}</div>;
}
