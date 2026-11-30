import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Pencil, Plus } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useFetch } from '../../hooks/useFetch';
import { useForm } from '../../hooks/useForm';
import {
  ActiveBadge, Button, CheckboxField, DataTable, FilterBar, FormError, FormGrid, LinkButton, Modal, PageHeader,
  RemoteTable, SearchInput, SelectField, StatusBadge, Tabs, TextField,
} from '../../components/ui';
import { doctorName, formatDateTime, formatMoney, fullName } from '../../utils/format';

const STATUSES = [
  { value: 'REQUESTED', label: 'Requested' },
  { value: 'SAMPLE_COLLECTED', label: 'Sample collected' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

function TestCatalogue() {
  const { can } = useAuth();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const { data, loading, error, reload } = useFetch('/lab/tests', { search });
  const [editing, setEditing] = useState(null);
  const EMPTY = { code: '', name: '', category: '', sampleType: '', unit: '', referenceRange: '', price: '', isActive: true };
  const form = useForm(EMPTY);
  const manage = can('lab.catalog.manage');

  const open = (t) => {
    form.reset(t ? { code: t.code, name: t.name, category: t.category || '', sampleType: t.sampleType || '', unit: t.unit || '', referenceRange: t.referenceRange || '', price: t.price, isActive: t.isActive } : EMPTY);
    setEditing(t || {});
  };

  const onSubmit = form.submit(async (values) => {
    if (editing.id) await api.put(`/lab/tests/${editing.id}`, values);
    else await api.post('/lab/tests', values);
    toast.success('Test saved.');
    setEditing(null);
    reload();
  });

  return (
    <div>
      <FilterBar>
        <SearchInput label="Search tests" placeholder="Test name, code or category" value={search} onChange={setSearch} />
        {manage ? <div className="lg:ml-auto"><Button icon={Plus} onClick={() => open(null)}>Add test</Button></div> : null}
      </FilterBar>
      <DataTable
        rows={data || []}
        loading={loading}
        error={error}
        onRetry={reload}
        emptyTitle="No tests in the catalogue"
        columns={[
          { key: 'code', header: 'Code', render: (t) => <span className="font-mono text-xs">{t.code}</span> },
          { key: 'name', header: 'Test', render: (t) => <span className="font-medium text-slate-900">{t.name}</span> },
          { key: 'category', header: 'Category', render: (t) => t.category || '—' },
          { key: 'sample', header: 'Sample', render: (t) => t.sampleType || '—' },
          { key: 'range', header: 'Reference range', render: (t) => [t.referenceRange, t.unit].filter(Boolean).join(' ') || '—' },
          { key: 'price', header: 'Price', render: (t) => formatMoney(t.price) },
          { key: 'status', header: 'Status', render: (t) => <ActiveBadge active={t.isActive} /> },
          { key: 'actions', header: <span className="sr-only">Actions</span>, render: (t) => (manage ? <Button size="sm" variant="ghost" icon={Pencil} onClick={() => open(t)}>Edit</Button> : null) },
        ]}
      />
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Edit test' : 'Add test'}
        size="lg"
        footer={<><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button><Button type="submit" form="test-form" loading={form.submitting}>Save</Button></>}
      >
        <form id="test-form" onSubmit={onSubmit} noValidate>
          <FormError message={form.formError} />
          <FormGrid>
            <TextField label="Code" required maxLength={20} {...form.bind('code')} />
            <TextField label="Name" required maxLength={120} {...form.bind('name')} />
            <TextField label="Category" maxLength={60} {...form.bind('category')} />
            <TextField label="Sample type" maxLength={60} {...form.bind('sampleType')} />
            <TextField label="Unit" maxLength={30} {...form.bind('unit')} />
            <TextField label="Reference range" maxLength={120} {...form.bind('referenceRange')} />
            <TextField label="Price" type="number" min="0" step="0.01" required {...form.bind('price')} />
            <CheckboxField label="Available for requests" className="sm:pt-7" {...form.bindCheckbox('isActive')} />
          </FormGrid>
        </form>
      </Modal>
    </div>
  );
}

export default function LabRequestsPage() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const tabs = [can('lab.view') && { key: 'requests', label: 'Requests' }, { key: 'tests', label: 'Test catalogue' }].filter(Boolean);
  const tab = tabs.some((t) => t.key === params.get('tab')) ? params.get('tab') : tabs[0].key;
  const [filters, setFilters] = useState({ search: '', status: '', priority: '', pendingOnly: can('lab.process') ? 'true' : '', dateFrom: '', dateTo: '' });
  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e && e.target ? (e.target.type === 'checkbox' ? (e.target.checked ? 'true' : '') : e.target.value) : e }));

  return (
    <div>
      <PageHeader
        title="Laboratory"
        subtitle="Test requests, sample collection and results"
        actions={can('lab.request') ? <LinkButton to="/laboratory/new" icon={Plus}>New request</LinkButton> : null}
      />
      <Tabs tabs={tabs} active={tab} onChange={(key) => setParams({ tab: key }, { replace: true })} />
      {tab === 'tests' ? (
        <TestCatalogue />
      ) : (
        <>
          <FilterBar>
            <SearchInput label="Search lab requests" placeholder="Request no, patient" value={filters.search} onChange={set('search')} />
            <SelectField label="Status" name="status" placeholder="All statuses" options={STATUSES} value={filters.status} onChange={set('status')} />
            <SelectField label="Priority" name="priority" placeholder="All" options={[{ value: 'URGENT', label: 'Urgent' }, { value: 'ROUTINE', label: 'Routine' }]} value={filters.priority} onChange={set('priority')} />
            <TextField label="From" type="date" name="dateFrom" value={filters.dateFrom} onChange={set('dateFrom')} />
            <TextField label="To" type="date" name="dateTo" value={filters.dateTo} onChange={set('dateTo')} />
            <CheckboxField label="Pending only" name="pendingOnly" checked={filters.pendingOnly === 'true'} onChange={set('pendingOnly')} className="lg:pb-2" />
          </FilterBar>
          <RemoteTable
            path="/lab/requests"
            filters={filters}
            rowLink={(r) => `/laboratory/${r.id}`}
            defaultSort={{ sortBy: 'createdAt', sortDir: 'desc' }}
            emptyTitle="No laboratory requests"
            columns={[
              { key: 'requestNo', header: 'Request', sortKey: 'requestNo', render: (r) => <Link className="link font-mono text-xs" to={`/laboratory/${r.id}`}>{r.requestNo}</Link> },
              { key: 'createdAt', header: 'Requested', sortKey: 'createdAt', render: (r) => formatDateTime(r.createdAt) },
              { key: 'patient', header: 'Patient', render: (r) => <span><span className="font-medium text-slate-900">{fullName(r.patientFirstName, r.patientLastName)}</span><span className="block font-mono text-xs text-slate-500">{r.patientNo}</span></span> },
              { key: 'tests', header: 'Tests', render: (r) => <span className="line-clamp-2">{r.testNames}</span> },
              { key: 'doctor', header: 'Requested by', render: (r) => doctorName(r.doctorFirstName, r.doctorLastName) },
              { key: 'priority', header: 'Priority', sortKey: 'priority', render: (r) => <StatusBadge status={r.priority} /> },
              { key: 'status', header: 'Status', sortKey: 'status', render: (r) => <StatusBadge status={r.status} /> },
            ]}
          />
        </>
      )}
    </div>
  );
}
