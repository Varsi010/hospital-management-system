import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useForm } from '../../hooks/useForm';
import { Button, DoctorSelect, FilterBar, FormError, Modal, PageHeader, PatientPicker, RemoteTable, SearchInput, SelectField, StatusBadge, TextField } from '../../components/ui';
import { doctorName, formatDateTime, fullName, todayStr } from '../../utils/format';

const STATUSES = [
  { value: 'WAITING', label: 'Waiting' },
  { value: 'IN_CONSULTATION', label: 'In consultation' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

const NEXT = {
  WAITING: [{ status: 'IN_CONSULTATION', label: 'Start' }, { status: 'COMPLETED', label: 'Complete' }, { status: 'CANCELLED', label: 'Cancel' }],
  IN_CONSULTATION: [{ status: 'COMPLETED', label: 'Complete' }, { status: 'CANCELLED', label: 'Cancel' }],
};

/** Outpatient (OPD) visit queue: checked-in appointments and walk-ins. */
export default function OutpatientsPage() {
  const { can } = useAuth();
  const toast = useToast();
  const [filters, setFilters] = useState({ search: '', dateFrom: todayStr(), dateTo: todayStr(), status: '' });
  const [reloadKey, setReloadKey] = useState(0);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(null);
  const form = useForm({ patientId: '', doctorId: '', reason: '' });
  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e && e.target ? e.target.value : e }));

  const updateStatus = async (visit, status) => {
    setBusy(visit.id);
    try {
      await api.patch(`/visits/${visit.id}/status`, { status });
      toast.success(`Visit ${visit.visitNo} updated.`);
      setReloadKey((k) => k + 1);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
    }
  };

  const onSubmit = form.submit(
    async (values) => {
      const res = await api.post('/visits', values);
      toast.success(`Walk-in visit ${res.data.visitNo} registered.`);
      setOpen(false);
      setReloadKey((k) => k + 1);
    },
    { validate: (v) => (v.patientId ? {} : { patientId: 'Select a patient' }) }
  );

  return (
    <div>
      <PageHeader
        title="Outpatient visits"
        subtitle="Patients checked in from appointments and walk-in visits"
        actions={can('visits.manage') ? <Button icon={Plus} onClick={() => { form.reset(); setOpen(true); }}>Register walk-in</Button> : null}
      />
      <FilterBar>
        <SearchInput label="Search visits" placeholder="Patient or visit no" value={filters.search} onChange={set('search')} />
        <TextField label="From" type="date" name="dateFrom" value={filters.dateFrom} onChange={set('dateFrom')} />
        <TextField label="To" type="date" name="dateTo" value={filters.dateTo} onChange={set('dateTo')} />
        <SelectField label="Status" name="status" placeholder="All statuses" options={STATUSES} value={filters.status} onChange={set('status')} />
      </FilterBar>
      <RemoteTable
        path="/visits"
        filters={filters}
        reloadKey={reloadKey}
        defaultSort={{ sortBy: 'visitAt', sortDir: 'asc' }}
        emptyTitle="No outpatient visits"
        emptyMessage="Checked-in appointments and walk-ins appear here."
        columns={[
          { key: 'visitNo', header: 'Visit', sortKey: 'visitNo', render: (v) => <span className="font-mono text-xs">{v.visitNo}</span> },
          { key: 'visitAt', header: 'Arrived', sortKey: 'visitAt', render: (v) => formatDateTime(v.visitAt) },
          { key: 'patient', header: 'Patient', render: (v) => <Link className="link" to={`/patients/${v.patientId}`}>{fullName(v.patientFirstName, v.patientLastName)}</Link> },
          { key: 'doctor', header: 'Doctor', render: (v) => (v.doctorFirstName ? doctorName(v.doctorFirstName, v.doctorLastName) : 'Unassigned') },
          { key: 'source', header: 'Source', render: (v) => (v.appointmentNo ? <Link className="link text-xs" to={`/appointments/${v.appointmentId}`}>{v.appointmentNo}</Link> : 'Walk-in') },
          { key: 'reason', header: 'Reason', render: (v) => v.reason || '—' },
          { key: 'status', header: 'Status', sortKey: 'status', render: (v) => <StatusBadge status={v.status} /> },
          {
            key: 'actions',
            header: <span className="sr-only">Actions</span>,
            render: (v) =>
              can('visits.manage') && NEXT[v.status] ? (
                <div className="flex flex-wrap justify-end gap-1">
                  {NEXT[v.status].map((n) => (
                    <Button key={n.status} size="sm" variant={n.status === 'CANCELLED' ? 'ghost' : 'secondary'} loading={busy === v.id} onClick={() => updateStatus(v, n.status)}>
                      {n.label}
                    </Button>
                  ))}
                </div>
              ) : null,
          },
        ]}
      />

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Register walk-in visit"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" form="walkin-form" loading={form.submitting}>Register visit</Button>
          </>
        }
      >
        <form id="walkin-form" onSubmit={onSubmit} noValidate className="space-y-4">
          <FormError message={form.formError} />
          <PatientPicker value={form.values.patientId} onChange={(id) => form.setField('patientId', id)} error={form.errors.patientId} required />
          <DoctorSelect placeholder="Unassigned" {...form.bind('doctorId')} />
          <TextField label="Reason for visit" maxLength={255} {...form.bind('reason')} />
        </form>
      </Modal>
    </div>
  );
}
