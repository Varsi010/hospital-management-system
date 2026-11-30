import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { CheckboxField, FilterBar, LinkButton, PageHeader, RemoteTable, SearchInput, SelectField, StatusBadge } from '../../components/ui';
import { doctorName, formatDateTime, fullName } from '../../utils/format';

const STATUSES = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'PARTIALLY_DISPENSED', label: 'Partially dispensed' },
  { value: 'DISPENSED', label: 'Dispensed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export default function PrescriptionsPage() {
  const { can, user } = useAuth();
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    pendingOnly: can('pharmacy.dispense') ? 'true' : '',
    doctorId: user.doctorId && !can('pharmacy.dispense') ? user.doctorId : '',
  });

  return (
    <div>
      <PageHeader
        title="Prescriptions"
        subtitle={can('pharmacy.dispense') ? 'Process and dispense prescriptions' : 'Prescriptions written for patients'}
        actions={can('prescriptions.create') && user.doctorId ? <LinkButton to="/prescriptions/new" icon={Plus}>New prescription</LinkButton> : null}
      />
      <FilterBar>
        <SearchInput label="Search prescriptions" placeholder="Prescription no or patient" value={filters.search} onChange={(v) => setFilters((f) => ({ ...f, search: v }))} />
        <SelectField label="Status" name="status" placeholder="All statuses" options={STATUSES} value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))} />
        <CheckboxField label="Awaiting dispensing" name="pendingOnly" checked={filters.pendingOnly === 'true'} onChange={(e) => setFilters((f) => ({ ...f, pendingOnly: e.target.checked ? 'true' : '' }))} className="lg:pb-2" />
        {user.doctorId ? (
          <CheckboxField label="Only mine" name="mine" checked={Boolean(filters.doctorId)} onChange={(e) => setFilters((f) => ({ ...f, doctorId: e.target.checked ? user.doctorId : '' }))} className="lg:pb-2" />
        ) : null}
      </FilterBar>
      <RemoteTable
        path="/prescriptions"
        filters={filters}
        rowLink={(r) => `/prescriptions/${r.id}`}
        defaultSort={{ sortBy: 'createdAt', sortDir: 'desc' }}
        emptyTitle="No prescriptions found"
        columns={[
          { key: 'prescriptionNo', header: 'Prescription', sortKey: 'prescriptionNo', render: (r) => <Link className="link font-mono text-xs" to={`/prescriptions/${r.id}`}>{r.prescriptionNo}</Link> },
          { key: 'createdAt', header: 'Written', sortKey: 'createdAt', render: (r) => formatDateTime(r.createdAt) },
          { key: 'patient', header: 'Patient', render: (r) => <span><span className="font-medium text-slate-900">{fullName(r.patientFirstName, r.patientLastName)}</span><span className="block font-mono text-xs text-slate-500">{r.patientNo}</span></span> },
          { key: 'doctor', header: 'Doctor', render: (r) => doctorName(r.doctorFirstName, r.doctorLastName) },
          { key: 'items', header: 'Items', render: (r) => r.itemCount },
          { key: 'status', header: 'Status', sortKey: 'status', render: (r) => <StatusBadge status={r.status} /> },
        ]}
      />
    </div>
  );
}
