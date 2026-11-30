import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Pencil, Plus } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useFetch } from '../../hooks/useFetch';
import { useForm } from '../../hooks/useForm';
import { ActiveBadge, Button, ConfirmDialog, DataTable, FilterBar, FormError, FormGrid, Modal, PageHeader, SearchInput, SelectField, Spinner, TextAreaField, TextField } from '../../components/ui';
import { doctorName, formatMoney } from '../../utils/format';

const EMPTY = { code: '', name: '', description: '', location: '', phone: '' };

function DepartmentDoctors({ id }) {
  const { data, loading } = useFetch(`/departments/${id}`);
  if (loading) return <Spinner />;
  if (!data) return null;
  return data.doctors.length === 0 ? (
    <p className="text-sm text-slate-500">No doctors assigned to this department.</p>
  ) : (
    <ul className="divide-y divide-slate-100 text-sm">
      {data.doctors.map((d) => (
        <li key={d.id} className="flex justify-between gap-3 py-2">
          <Link className="link" to={`/doctors/${d.id}`}>{doctorName(d.firstName, d.lastName)}</Link>
          <span className="text-slate-500">{d.specialization} · {formatMoney(d.consultationFee)}{d.isActive ? '' : ' · inactive'}</span>
        </li>
      ))}
    </ul>
  );
}

export default function DepartmentsPage() {
  const { can } = useAuth();
  const toast = useToast();
  const [filters, setFilters] = useState({ search: '', status: '' });
  const { data, loading, error, reload } = useFetch('/departments', filters);
  const [editing, setEditing] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [toggling, setToggling] = useState(null);
  const form = useForm(EMPTY);
  const manage = can('departments.manage');

  const open = (d) => {
    form.reset(d ? { code: d.code, name: d.name, description: d.description || '', location: d.location || '', phone: d.phone || '' } : EMPTY);
    setEditing(d || {});
  };

  const onSubmit = form.submit(async (values) => {
    if (editing.id) await api.put(`/departments/${editing.id}`, values);
    else await api.post('/departments', values);
    toast.success('Department saved.');
    setEditing(null);
    reload();
  });

  return (
    <div>
      <PageHeader title="Departments" subtitle="Clinical and administrative departments" actions={manage ? <Button icon={Plus} onClick={() => open(null)}>Add department</Button> : null} />
      <FilterBar>
        <SearchInput label="Search departments" placeholder="Name or code" value={filters.search} onChange={(v) => setFilters((f) => ({ ...f, search: v }))} />
        <SelectField label="Status" name="status" placeholder="All" options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))} />
      </FilterBar>
      <DataTable
        rows={data || []}
        loading={loading}
        error={error}
        onRetry={reload}
        emptyTitle="No departments"
        columns={[
          { key: 'code', header: 'Code', render: (d) => <span className="font-mono text-xs">{d.code}</span> },
          { key: 'name', header: 'Department', render: (d) => <span className="font-medium text-slate-900">{d.name}</span> },
          { key: 'location', header: 'Location', render: (d) => d.location || '—' },
          { key: 'phone', header: 'Phone', render: (d) => d.phone || '—' },
          { key: 'doctors', header: 'Doctors', render: (d) => d.doctorCount },
          { key: 'staff', header: 'Staff', render: (d) => d.staffCount },
          { key: 'status', header: 'Status', render: (d) => <ActiveBadge active={d.isActive} /> },
          {
            key: 'actions',
            header: <span className="sr-only">Actions</span>,
            render: (d) => (
              <div className="flex justify-end gap-1">
                <Button size="sm" variant="ghost" icon={Eye} onClick={() => setViewing(d)}>Doctors</Button>
                {manage ? <Button size="sm" variant="ghost" icon={Pencil} onClick={() => open(d)}>Edit</Button> : null}
                {manage ? <Button size="sm" variant="ghost" onClick={() => setToggling(d)}>{d.isActive ? 'Deactivate' : 'Activate'}</Button> : null}
              </div>
            ),
          },
        ]}
      />

      <Modal open={Boolean(viewing)} onClose={() => setViewing(null)} title={viewing ? `${viewing.name} — doctors` : ''}>
        {viewing ? <DepartmentDoctors id={viewing.id} /> : null}
      </Modal>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Edit department' : 'Add department'}
        footer={<><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button><Button type="submit" form="dept-form" loading={form.submitting}>Save</Button></>}
      >
        <form id="dept-form" onSubmit={onSubmit} noValidate>
          <FormError message={form.formError} />
          <FormGrid>
            <TextField label="Code" required maxLength={20} {...form.bind('code')} />
            <TextField label="Name" required maxLength={100} {...form.bind('name')} />
            <TextField label="Location" maxLength={150} {...form.bind('location')} />
            <TextField label="Phone" type="tel" maxLength={20} {...form.bind('phone')} />
            <TextAreaField label="Description" rows={2} maxLength={500} className="sm:col-span-2" {...form.bind('description')} />
          </FormGrid>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(toggling)}
        onClose={() => setToggling(null)}
        onConfirm={async () => {
          await api.patch(`/departments/${toggling.id}/status`, { isActive: !toggling.isActive });
          toast.success('Department updated.');
          reload();
        }}
        title={toggling?.isActive ? 'Deactivate department?' : 'Activate department?'}
        message={toggling?.isActive ? 'Inactive departments are hidden from selection lists. Existing records are kept.' : 'The department will be available for selection again.'}
        confirmLabel={toggling?.isActive ? 'Deactivate' : 'Activate'}
        variant={toggling?.isActive ? 'danger' : 'primary'}
      />
    </div>
  );
}
