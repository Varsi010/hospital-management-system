import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { CheckboxField, FilterBar, LinkButton, PageHeader, RemoteTable, SearchInput, TextField } from '../../components/ui';
import { doctorName, formatDate, fullName } from '../../utils/format';

export default function MedicalRecordsPage() {
  const { can, user } = useAuth();
  const [filters, setFilters] = useState({ search: '', dateFrom: '', dateTo: '', mine: Boolean(user.doctorId) });

  return (
    <div>
      <PageHeader
        title="Medical records"
        subtitle="Diagnoses, treatment history and clinical notes"
        actions={can('medical_records.create') && user.doctorId ? <LinkButton to="/medical-records/new" icon={Plus}>New record</LinkButton> : null}
      />
      <FilterBar>
        <SearchInput label="Search records" placeholder="Patient, patient no or diagnosis" value={filters.search} onChange={(v) => setFilters((f) => ({ ...f, search: v }))} className="lg:min-w-[300px]" />
        <TextField label="From" type="date" name="dateFrom" value={filters.dateFrom} onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value }))} />
        <TextField label="To" type="date" name="dateTo" value={filters.dateTo} onChange={(e) => setFilters((f) => ({ ...f, dateTo: e.target.value }))} />
        {user.doctorId ? (
          <CheckboxField label="Only my records" name="mine" checked={filters.mine} onChange={(e) => setFilters((f) => ({ ...f, mine: e.target.checked }))} className="lg:pb-2" />
        ) : null}
      </FilterBar>
      <RemoteTable
        path="/medical-records"
        filters={{ ...filters, mine: filters.mine ? 'true' : '' }}
        rowLink={(r) => `/medical-records/${r.id}`}
        defaultSort={{ sortBy: 'visitDate', sortDir: 'desc' }}
        emptyTitle="No medical records found"
        columns={[
          { key: 'visitDate', header: 'Visit date', sortKey: 'visitDate', render: (r) => <Link className="link" to={`/medical-records/${r.id}`}>{formatDate(r.visitDate)}</Link> },
          { key: 'patient', header: 'Patient', sortKey: 'patient', render: (r) => <span><span className="font-medium text-slate-900">{fullName(r.patientFirstName, r.patientLastName)}</span><span className="block font-mono text-xs text-slate-500">{r.patientNo}</span></span> },
          { key: 'diagnosis', header: 'Diagnosis', render: (r) => r.diagnosis },
          { key: 'doctor', header: 'Doctor', sortKey: 'doctor', render: (r) => doctorName(r.doctorFirstName, r.doctorLastName) },
          { key: 'department', header: 'Department', render: (r) => r.departmentName || '—' },
          { key: 'followUp', header: 'Follow-up', render: (r) => formatDate(r.followUpDate) },
        ]}
      />
    </div>
  );
}
