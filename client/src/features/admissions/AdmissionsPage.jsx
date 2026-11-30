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
import { doctorName, formatDateTime, formatMoney, fullName, humanize } from '../../utils/format';

const WARD_TYPES = ['GENERAL', 'PRIVATE', 'ICU', 'MATERNITY', 'PEDIATRIC', 'SURGICAL', 'OTHER'].map((t) => ({ value: t, label: humanize(t) }));

export function WardsPanel() {
  const { can } = useAuth();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch('/admissions/wards');
  const [editing, setEditing] = useState(null); // ward object or {} for new
  const form = useForm({ name: '', wardType: 'GENERAL', dailyRate: '', capacity: '', isActive: true });

  const open = (ward) => {
    form.reset(ward ? { name: ward.name, wardType: ward.wardType, dailyRate: ward.dailyRate, capacity: ward.capacity, isActive: ward.isActive } : { name: '', wardType: 'GENERAL', dailyRate: '', capacity: '', isActive: true });
    setEditing(ward || {});
  };

  const onSubmit = form.submit(async (values) => {
    if (editing.id) await api.put(`/admissions/wards/${editing.id}`, values);
    else await api.post('/admissions/wards', values);
    toast.success('Ward saved.');
    setEditing(null);
    reload();
  });

  return (
    <div>
      {can('wards.manage') ? (
        <div className="mb-3 flex justify-end">
          <Button icon={Plus} onClick={() => open(null)}>Add ward</Button>
        </div>
      ) : null}
      <DataTable
        rows={data || []}
        loading={loading}
        error={error}
        onRetry={reload}
        emptyTitle="No wards configured"
        columns={[
          { key: 'name', header: 'Ward', render: (w) => <span className="font-medium text-slate-900">{w.name}</span> },
          { key: 'type', header: 'Type', render: (w) => humanize(w.wardType) },
          { key: 'rate', header: 'Daily rate', render: (w) => formatMoney(w.dailyRate) },
          { key: 'occupancy', header: 'Occupancy', render: (w) => (
            <div className="min-w-[120px]">
              <div className="mb-1 text-xs text-slate-600">{w.occupied} / {w.capacity} beds</div>
              <div className="h-1.5 rounded-full bg-slate-100"><div className={`h-1.5 rounded-full ${w.available === 0 ? 'bg-red-500' : 'bg-primary-500'}`} style={{ width: `${Math.min(100, (w.occupied / Math.max(1, w.capacity)) * 100)}%` }} /></div>
            </div>
          ) },
          { key: 'status', header: 'Status', render: (w) => <ActiveBadge active={w.isActive} /> },
          { key: 'actions', header: <span className="sr-only">Actions</span>, render: (w) => (can('wards.manage') ? <Button size="sm" variant="ghost" icon={Pencil} onClick={() => open(w)}>Edit</Button> : null) },
        ]}
      />
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Edit ward' : 'Add ward'}
        footer={<><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button><Button type="submit" form="ward-form" loading={form.submitting}>Save</Button></>}
      >
        <form id="ward-form" onSubmit={onSubmit} noValidate>
          <FormError message={form.formError} />
          <FormGrid>
            <TextField label="Name" required maxLength={80} className="sm:col-span-2" {...form.bind('name')} />
            <SelectField label="Type" options={WARD_TYPES} {...form.bind('wardType')} />
            <TextField label="Capacity (beds)" type="number" min="1" required {...form.bind('capacity')} />
            <TextField label="Daily rate" type="number" min="0" step="0.01" required {...form.bind('dailyRate')} />
            <CheckboxField label="Ward is active" className="sm:pt-7" {...form.bindCheckbox('isActive')} />
          </FormGrid>
        </form>
      </Modal>
    </div>
  );
}

export default function AdmissionsPage() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = ['current', 'all', 'wards'].includes(params.get('tab')) ? params.get('tab') : 'current';
  const [filters, setFilters] = useState({ search: '', wardId: '' });
  const wards = useFetch('/admissions/wards');

  const columns = [
    { key: 'admissionNo', header: 'Admission', render: (r) => <Link className="link font-mono text-xs" to={`/admissions/${r.id}`}>{r.admissionNo}</Link> },
    { key: 'patient', header: 'Patient', render: (r) => <span><span className="font-medium text-slate-900">{fullName(r.patientFirstName, r.patientLastName)}</span><span className="block font-mono text-xs text-slate-500">{r.patientNo}</span></span> },
    { key: 'ward', header: 'Ward / bed', sortKey: 'ward', render: (r) => `${r.wardName}${r.bedNumber ? ` · bed ${r.bedNumber}` : ''}` },
    { key: 'doctor', header: 'Attending doctor', render: (r) => doctorName(r.doctorFirstName, r.doctorLastName) },
    { key: 'admittedAt', header: 'Admitted', sortKey: 'admittedAt', render: (r) => formatDateTime(r.admittedAt) },
    tab === 'all' ? { key: 'dischargedAt', header: 'Discharged', sortKey: 'dischargedAt', render: (r) => formatDateTime(r.dischargedAt) } : null,
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
  ].filter(Boolean);

  return (
    <div>
      <PageHeader
        title="Inpatient admissions"
        subtitle="Admissions, transfers and discharges"
        actions={can('admissions.manage') ? <LinkButton to="/admissions/new" icon={Plus}>Admit patient</LinkButton> : null}
      />
      <Tabs
        tabs={[{ key: 'current', label: 'Current inpatients' }, { key: 'all', label: 'All admissions' }, { key: 'wards', label: 'Wards & beds' }]}
        active={tab}
        onChange={(key) => setParams({ tab: key }, { replace: true })}
      />
      {tab === 'wards' ? (
        <WardsPanel />
      ) : (
        <>
          <FilterBar>
            <SearchInput label="Search admissions" placeholder="Patient or admission no" value={filters.search} onChange={(v) => setFilters((f) => ({ ...f, search: v }))} />
            <SelectField label="Ward" name="wardId" placeholder="All wards" options={(wards.data || []).map((w) => ({ value: w.id, label: w.name }))} value={filters.wardId} onChange={(e) => setFilters((f) => ({ ...f, wardId: e.target.value }))} />
          </FilterBar>
          <RemoteTable
            path="/admissions"
            filters={{ ...filters, status: tab === 'current' ? 'ADMITTED' : '' }}
            columns={columns}
            rowLink={(r) => `/admissions/${r.id}`}
            defaultSort={{ sortBy: 'admittedAt', sortDir: 'desc' }}
            emptyTitle={tab === 'current' ? 'No current inpatients' : 'No admissions found'}
          />
        </>
      )}
    </div>
  );
}
