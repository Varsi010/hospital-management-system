import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button, DoctorSelect, FilterBar, LinkButton, PageHeader, RemoteTable, SearchInput, SelectField, StatusBadge, TextField } from '../../components/ui';
import { doctorName, formatDateTime, fullName, todayStr } from '../../utils/format';

const STATUSES = ['SCHEDULED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'NO_SHOW'].map((s) => ({ value: s, label: s.replace('_', ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) }));

export default function AppointmentsPage() {
  const { can, user } = useAuth();
  const isDoctor = user.role.code === 'DOCTOR';
  const [filters, setFilters] = useState({ search: '', dateFrom: todayStr(), dateTo: '', doctorId: '', status: '' });
  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e && e.target ? e.target.value : e }));

  return (
    <div>
      <PageHeader
        title={isDoctor ? 'My appointments' : 'Appointments'}
        subtitle="Book, reschedule and track appointment status"
        actions={
          <>
            <LinkButton to="/appointments/calendar" variant="secondary" icon={CalendarDays}>Calendar view</LinkButton>
            {can('appointments.manage') ? <LinkButton to="/appointments/new" icon={Plus}>Book appointment</LinkButton> : null}
          </>
        }
      />
      <FilterBar>
        <SearchInput label="Search appointments" placeholder="Patient, doctor or appointment no" value={filters.search} onChange={set('search')} className="lg:min-w-[260px]" />
        <TextField label="From" type="date" name="dateFrom" value={filters.dateFrom} onChange={set('dateFrom')} />
        <TextField label="To" type="date" name="dateTo" value={filters.dateTo} onChange={set('dateTo')} />
        {!isDoctor ? <DoctorSelect name="doctorId" placeholder="All doctors" value={filters.doctorId} onChange={set('doctorId')} /> : null}
        <SelectField label="Status" name="status" placeholder="All statuses" options={STATUSES} value={filters.status} onChange={set('status')} />
        <div className="flex gap-2 lg:pb-0.5">
          <Button variant="ghost" size="sm" onClick={() => setFilters((f) => ({ ...f, dateFrom: todayStr(), dateTo: todayStr() }))}>Today</Button>
          <Button variant="ghost" size="sm" onClick={() => setFilters({ search: '', dateFrom: '', dateTo: '', doctorId: '', status: '' })}>Clear</Button>
        </div>
      </FilterBar>
      <RemoteTable
        path="/appointments"
        filters={filters}
        rowLink={(a) => `/appointments/${a.id}`}
        defaultSort={{ sortBy: 'startAt', sortDir: 'asc' }}
        emptyTitle="No appointments found"
        emptyMessage="Adjust the filters or book a new appointment."
        columns={[
          { key: 'appointmentNo', header: 'No', sortKey: 'appointmentNo', render: (a) => <Link className="link font-mono text-xs" to={`/appointments/${a.id}`}>{a.appointmentNo}</Link> },
          { key: 'startAt', header: 'Date & time', sortKey: 'startAt', render: (a) => formatDateTime(a.startAt) },
          { key: 'patient', header: 'Patient', sortKey: 'patient', render: (a) => <span><span className="font-medium text-slate-900">{fullName(a.patientFirstName, a.patientLastName)}</span><span className="block font-mono text-xs text-slate-500">{a.patientNo}</span></span> },
          { key: 'doctor', header: 'Doctor', sortKey: 'doctor', render: (a) => <span>{doctorName(a.doctorFirstName, a.doctorLastName)}<span className="block text-xs text-slate-500">{a.departmentName}</span></span> },
          { key: 'reason', header: 'Reason', render: (a) => <span className="line-clamp-2">{a.reason || '—'}</span> },
          { key: 'status', header: 'Status', sortKey: 'status', render: (a) => <StatusBadge status={a.status} /> },
        ]}
      />
    </div>
  );
}
