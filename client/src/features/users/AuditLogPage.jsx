import { useState } from 'react';
import { useFetch } from '../../hooks/useFetch';
import { FilterBar, PageHeader, RemoteTable, SearchInput, SelectField, TextField } from '../../components/ui';
import { formatDateTime, humanize } from '../../utils/format';

function Details({ value }) {
  if (!value) return <span className="text-slate-400">—</span>;
  let obj = value;
  if (typeof value === 'string') {
    try {
      obj = JSON.parse(value);
    } catch {
      return <span className="text-xs">{value}</span>;
    }
  }
  return (
    <details className="max-w-xs text-xs">
      <summary className="cursor-pointer text-primary-700">View</summary>
      <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded bg-slate-50 p-2 text-[11px] text-slate-700">{JSON.stringify(obj, null, 2)}</pre>
    </details>
  );
}

export default function AuditLogPage() {
  const actions = useFetch('/audit-logs/actions');
  const [filters, setFilters] = useState({ search: '', action: '', dateFrom: '', dateTo: '' });
  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e && e.target ? e.target.value : e }));

  return (
    <div>
      <PageHeader title="Audit log" subtitle="Record of important account, clinical, financial and inventory actions" />
      <FilterBar>
        <SearchInput label="Search audit log" placeholder="Action, user or entity" value={filters.search} onChange={set('search')} />
        <SelectField label="Action" name="action" placeholder="All actions" options={(actions.data || []).map((a) => ({ value: a, label: humanize(a) }))} value={filters.action} onChange={set('action')} />
        <TextField label="From" type="date" name="dateFrom" value={filters.dateFrom} onChange={set('dateFrom')} />
        <TextField label="To" type="date" name="dateTo" value={filters.dateTo} onChange={set('dateTo')} />
      </FilterBar>
      <RemoteTable
        path="/audit-logs"
        filters={filters}
        pageSize={25}
        defaultSort={{ sortBy: 'createdAt', sortDir: 'desc' }}
        emptyTitle="No audit entries"
        columns={[
          { key: 'createdAt', header: 'Time', sortKey: 'createdAt', render: (a) => <span className="whitespace-nowrap">{formatDateTime(a.createdAt)}</span> },
          { key: 'user', header: 'User', sortKey: 'username', render: (a) => (a.username ? <span>{a.username}<span className="block text-xs text-slate-500">{a.fullName}</span></span> : <span className="text-slate-400">System / anonymous</span>) },
          { key: 'action', header: 'Action', sortKey: 'action', render: (a) => <span className="font-mono text-xs">{a.action}</span> },
          { key: 'entity', header: 'Entity', render: (a) => (a.entityType ? `${a.entityType}${a.entityId ? ` #${a.entityId}` : ''}` : '—') },
          { key: 'details', header: 'Details', render: (a) => <Details value={a.details} /> },
          { key: 'ip', header: 'IP', render: (a) => <span className="font-mono text-xs">{a.ipAddress || '—'}</span> },
        ]}
      />
    </div>
  );
}
