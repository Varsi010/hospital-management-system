import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ActiveBadge, DepartmentSelect, FilterBar, LinkButton, PageHeader, RemoteTable, SearchInput, SelectField } from '../../components/ui';
import { doctorName, formatMoney } from '../../utils/format';

export default function DoctorsPage() {
  const { can } = useAuth();
  const [filters, setFilters] = useState({ search: '', departmentId: '', status: 'active' });
  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e && e.target ? e.target.value : e }));

  return (
    <div>
      <PageHeader
        title="Doctors"
        subtitle="Doctor profiles, departments and schedules"
        actions={can('doctors.manage') ? <LinkButton to="/doctors/new" icon={Plus}>Add doctor</LinkButton> : null}
      />
      <FilterBar>
        <SearchInput label="Search doctors" placeholder="Name, specialization or licence" value={filters.search} onChange={set('search')} />
        <DepartmentSelect name="departmentId" placeholder="All departments" value={filters.departmentId} onChange={set('departmentId')} activeOnly={false} />
        <SelectField label="Status" name="status" placeholder="All" options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} value={filters.status} onChange={set('status')} />
      </FilterBar>
      <RemoteTable
        path="/doctors"
        filters={filters}
        rowLink={(d) => `/doctors/${d.id}`}
        defaultSort={{ sortBy: 'name', sortDir: 'asc' }}
        emptyTitle="No doctors found"
        columns={[
          { key: 'name', header: 'Doctor', sortKey: 'name', render: (d) => <Link className="link" to={`/doctors/${d.id}`}>{doctorName(d.firstName, d.lastName)}</Link> },
          { key: 'specialization', header: 'Specialization', sortKey: 'specialization' },
          { key: 'department', header: 'Department', sortKey: 'department', render: (d) => d.departmentName || '—' },
          { key: 'phone', header: 'Phone', render: (d) => d.phone || '—' },
          { key: 'room', header: 'Room', render: (d) => d.roomNo || '—' },
          { key: 'fee', header: 'Consultation fee', sortKey: 'fee', render: (d) => formatMoney(d.consultationFee) },
          { key: 'status', header: 'Status', render: (d) => <ActiveBadge active={d.isActive} /> },
        ]}
      />
    </div>
  );
}
