import { useState } from 'react';
import { Link } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ActiveBadge, FilterBar, LinkButton, PageHeader, RemoteTable, SearchInput, SelectField } from '../../components/ui';
import { ageFrom, formatDate, fullName, humanize } from '../../utils/format';

export default function PatientsPage() {
  const { can } = useAuth();
  const [filters, setFilters] = useState({ search: '', gender: '', status: 'active' });
  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e && e.target ? e.target.value : e }));

  const columns = [
    { key: 'patientNo', header: 'Patient No', sortKey: 'patientNo', render: (p) => <Link to={`/patients/${p.id}`} className="link font-mono text-xs">{p.patientNo}</Link> },
    { key: 'name', header: 'Name', sortKey: 'name', render: (p) => <span className="font-medium text-slate-900">{fullName(p.firstName, p.lastName)}</span> },
    { key: 'gender', header: 'Gender', render: (p) => humanize(p.gender) },
    { key: 'age', header: 'Age', sortKey: 'dateOfBirth', render: (p) => `${ageFrom(p.dateOfBirth) ?? '—'} yrs` },
    { key: 'phone', header: 'Phone' },
    { key: 'city', header: 'City', render: (p) => p.city || '—' },
    { key: 'createdAt', header: 'Registered', sortKey: 'createdAt', render: (p) => formatDate(p.createdAt) },
    { key: 'status', header: 'Status', render: (p) => <ActiveBadge active={p.isActive} /> },
  ];

  return (
    <div>
      <PageHeader
        title="Patients"
        subtitle="Search, view and register patients"
        actions={can('patients.create') ? <LinkButton to="/patients/new" icon={UserPlus}>Register patient</LinkButton> : null}
      />
      <FilterBar>
        <SearchInput label="Search patients" placeholder="Name, patient no, phone or NIC" value={filters.search} onChange={set('search')} className="lg:min-w-[320px]" />
        <SelectField label="Gender" name="gender" value={filters.gender} onChange={set('gender')} placeholder="All genders" options={[{ value: 'FEMALE', label: 'Female' }, { value: 'MALE', label: 'Male' }, { value: 'OTHER', label: 'Other' }]} />
        <SelectField label="Status" name="status" value={filters.status} onChange={set('status')} placeholder="All" options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Archived' }]} />
      </FilterBar>
      <RemoteTable
        path="/patients"
        filters={filters}
        columns={columns}
        defaultSort={{ sortBy: 'createdAt', sortDir: 'desc' }}
        rowLink={(p) => `/patients/${p.id}`}
        emptyTitle="No patients found"
        emptyMessage={filters.search ? 'Try a different search term.' : 'Registered patients will appear here.'}
      />
    </div>
  );
}
