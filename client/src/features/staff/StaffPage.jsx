import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Save } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useFetch } from '../../hooks/useFetch';
import { useForm } from '../../hooks/useForm';
import {
  Button, DataTable, DepartmentSelect, FilterBar, FormError, FormGrid, LinkButton, Modal, PageHeader, RemoteTable,
  SearchInput, SelectField, StatusBadge, Tabs, TextAreaField, TextField,
} from '../../components/ui';
import { formatDate, fullName, humanize, todayStr } from '../../utils/format';

const TYPES = ['ADMINISTRATOR', 'DOCTOR', 'NURSE', 'RECEPTIONIST', 'LAB_STAFF', 'PHARMACIST', 'ACCOUNTANT', 'OTHER'].map((t) => ({ value: t, label: humanize(t) }));
const ATTENDANCE = ['PRESENT', 'LATE', 'HALF_DAY', 'ABSENT', 'ON_LEAVE'].map((s) => ({ value: s, label: humanize(s) }));
const LEAVE_TYPES = ['ANNUAL', 'SICK', 'CASUAL', 'MATERNITY', 'UNPAID', 'OTHER'].map((t) => ({ value: t, label: humanize(t) }));

function Employees() {
  const [filters, setFilters] = useState({ search: '', departmentId: '', employeeType: '', status: 'ACTIVE' });
  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e && e.target ? e.target.value : e }));
  return (
    <>
      <FilterBar>
        <SearchInput label="Search staff" placeholder="Name, employee no, phone or NIC" value={filters.search} onChange={set('search')} />
        <DepartmentSelect name="departmentId" placeholder="All departments" activeOnly={false} value={filters.departmentId} onChange={set('departmentId')} />
        <SelectField label="Type" name="employeeType" placeholder="All types" options={TYPES} value={filters.employeeType} onChange={set('employeeType')} />
        <SelectField label="Status" name="status" placeholder="All" options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'ON_LEAVE', label: 'On leave' }, { value: 'INACTIVE', label: 'Inactive' }]} value={filters.status} onChange={set('status')} />
      </FilterBar>
      <RemoteTable
        path="/staff"
        filters={filters}
        rowLink={(e) => `/staff/${e.id}`}
        defaultSort={{ sortBy: 'name', sortDir: 'asc' }}
        emptyTitle="No employees found"
        columns={[
          { key: 'employeeNo', header: 'Employee no', sortKey: 'employeeNo', render: (e) => <span className="font-mono text-xs">{e.employeeNo}</span> },
          { key: 'name', header: 'Name', sortKey: 'name', render: (e) => <Link className="link" to={`/staff/${e.id}`}>{fullName(e.firstName, e.lastName)}</Link> },
          { key: 'type', header: 'Type', sortKey: 'type', render: (e) => humanize(e.employeeType) },
          { key: 'title', header: 'Job title', render: (e) => e.jobTitle || '—' },
          { key: 'department', header: 'Department', sortKey: 'department', render: (e) => e.departmentName || '—' },
          { key: 'phone', header: 'Phone', render: (e) => e.phone || '—' },
          { key: 'account', header: 'User account', render: (e) => e.username || '—' },
          { key: 'status', header: 'Status', sortKey: 'status', render: (e) => <StatusBadge status={e.status} /> },
        ]}
      />
    </>
  );
}

function Attendance() {
  const toast = useToast();
  const [date, setDate] = useState(todayStr());
  const [departmentId, setDepartmentId] = useState('');
  const { data, loading, error, reload } = useFetch('/staff/attendance', { date, departmentId });
  const [rows, setRows] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setRows(Object.fromEntries((data || []).map((r) => [r.employeeId, { status: r.status || '', checkIn: r.checkIn ? r.checkIn.slice(0, 5) : '', checkOut: r.checkOut ? r.checkOut.slice(0, 5) : '', notes: r.notes || '' }])));
  }, [data]);

  const update = (id, field, value) => setRows((r) => ({ ...r, [id]: { ...r[id], [field]: value } }));
  const markAll = (status) => setRows((r) => Object.fromEntries(Object.entries(r).map(([id, v]) => [id, { ...v, status: v.status || status }])));

  const save = async () => {
    const records = Object.entries(rows)
      .filter(([, v]) => v.status)
      .map(([employeeId, v]) => ({ employeeId: Number(employeeId), status: v.status, checkIn: v.checkIn || null, checkOut: v.checkOut || null, notes: v.notes || null }));
    if (!records.length) {
      toast.error('Select a status for at least one employee.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/staff/attendance', { date, records });
      toast.success(`Attendance saved for ${records.length} employee(s).`);
      reload();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <FilterBar>
        <TextField label="Date" type="date" name="attendance-date" max={todayStr()} value={date} onChange={(e) => setDate(e.target.value)} />
        <DepartmentSelect name="att-dept" placeholder="All departments" activeOnly={false} value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} />
        <div className="flex gap-2 lg:ml-auto">
          <Button variant="secondary" onClick={() => markAll('PRESENT')}>Mark unmarked as present</Button>
          <Button icon={Save} onClick={save} loading={saving}>Save attendance</Button>
        </div>
      </FilterBar>
      <DataTable
        rows={data || []}
        rowKey="employeeId"
        loading={loading}
        error={error}
        onRetry={reload}
        emptyTitle="No active employees"
        columns={[
          { key: 'name', header: 'Employee', render: (r) => <span><span className="font-medium text-slate-900">{fullName(r.firstName, r.lastName)}</span><span className="block text-xs text-slate-500">{r.employeeNo} · {humanize(r.employeeType)}</span></span> },
          { key: 'department', header: 'Department', render: (r) => r.departmentName || '—' },
          {
            key: 'status',
            header: 'Status',
            render: (r) => (
              <select aria-label={`Attendance status for ${r.firstName} ${r.lastName}`} className="input min-w-[130px]" value={rows[r.employeeId]?.status || ''} onChange={(e) => update(r.employeeId, 'status', e.target.value)}>
                <option value="">Not marked</option>
                {ATTENDANCE.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
              </select>
            ),
          },
          { key: 'in', header: 'Check in', render: (r) => <input type="time" aria-label="Check in time" className="input w-32" value={rows[r.employeeId]?.checkIn || ''} onChange={(e) => update(r.employeeId, 'checkIn', e.target.value)} /> },
          { key: 'out', header: 'Check out', render: (r) => <input type="time" aria-label="Check out time" className="input w-32" value={rows[r.employeeId]?.checkOut || ''} onChange={(e) => update(r.employeeId, 'checkOut', e.target.value)} /> },
          { key: 'notes', header: 'Notes', render: (r) => <input aria-label="Notes" className="input min-w-[160px]" maxLength={255} value={rows[r.employeeId]?.notes || ''} onChange={(e) => update(r.employeeId, 'notes', e.target.value)} /> },
        ]}
      />
    </>
  );
}

function Leave() {
  const { can } = useAuth();
  const toast = useToast();
  const [filters, setFilters] = useState({ search: '', status: '' });
  const [reloadKey, setReloadKey] = useState(0);
  const [open, setOpen] = useState(false);
  const employees = useFetch(open ? '/staff' : null, { pageSize: 100, status: 'ACTIVE', sortBy: 'name', sortDir: 'asc' });
  const form = useForm({ employeeId: '', leaveType: 'ANNUAL', startDate: todayStr(), endDate: todayStr(), reason: '' });
  const manage = can('leave.manage');

  const review = async (leave, status) => {
    try {
      await api.patch(`/staff/leave/${leave.id}/status`, { status });
      toast.success(`Leave ${status.toLowerCase()}.`);
      setReloadKey((k) => k + 1);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const onSubmit = form.submit(
    async (values) => {
      await api.post('/staff/leave', values);
      toast.success('Leave request recorded.');
      setOpen(false);
      setReloadKey((k) => k + 1);
    },
    { validate: (v) => ({ ...(!v.employeeId ? { employeeId: 'Select an employee' } : {}), ...(v.endDate < v.startDate ? { endDate: 'End date must be on or after start date' } : {}) }) }
  );

  return (
    <>
      <FilterBar>
        <SearchInput label="Search leave" placeholder="Employee name or number" value={filters.search} onChange={(v) => setFilters((f) => ({ ...f, search: v }))} />
        <SelectField label="Status" name="leave-status" placeholder="All" options={['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'].map((s) => ({ value: s, label: humanize(s) }))} value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))} />
        {manage ? <div className="lg:ml-auto"><Button icon={Plus} onClick={() => { form.reset(); setOpen(true); }}>Record leave</Button></div> : null}
      </FilterBar>
      <RemoteTable
        path="/staff/leave"
        filters={filters}
        reloadKey={reloadKey}
        defaultSort={{ sortBy: 'startDate', sortDir: 'desc' }}
        emptyTitle="No leave records"
        columns={[
          { key: 'employee', header: 'Employee', render: (l) => <span><span className="font-medium text-slate-900">{fullName(l.firstName, l.lastName)}</span><span className="block text-xs text-slate-500">{l.employeeNo} · {l.departmentName || '—'}</span></span> },
          { key: 'type', header: 'Type', render: (l) => humanize(l.leaveType) },
          { key: 'dates', header: 'Dates', sortKey: 'startDate', render: (l) => `${formatDate(l.startDate)} – ${formatDate(l.endDate)} (${l.days} day${l.days === 1 ? '' : 's'})` },
          { key: 'reason', header: 'Reason', render: (l) => l.reason || '—' },
          { key: 'status', header: 'Status', sortKey: 'status', render: (l) => <span><StatusBadge status={l.status} />{l.reviewedByName ? <span className="block text-xs text-slate-500">by {l.reviewedByName}</span> : null}</span> },
          {
            key: 'actions',
            header: <span className="sr-only">Actions</span>,
            render: (l) =>
              manage ? (
                <div className="flex justify-end gap-1">
                  {l.status === 'PENDING' ? <Button size="sm" variant="success" onClick={() => review(l, 'APPROVED')}>Approve</Button> : null}
                  {l.status === 'PENDING' ? <Button size="sm" variant="secondary" onClick={() => review(l, 'REJECTED')}>Reject</Button> : null}
                  {['PENDING', 'APPROVED'].includes(l.status) ? <Button size="sm" variant="ghost" onClick={() => review(l, 'CANCELLED')}>Cancel</Button> : null}
                </div>
              ) : null,
          },
        ]}
      />
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Record leave"
        size="lg"
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" form="leave-form" loading={form.submitting}>Save</Button></>}
      >
        <form id="leave-form" onSubmit={onSubmit} noValidate>
          <FormError message={form.formError} />
          <FormGrid>
            <SelectField label="Employee" required className="sm:col-span-2" placeholder={employees.loading ? 'Loading...' : 'Select employee'} options={(employees.data || []).map((e) => ({ value: e.id, label: `${fullName(e.firstName, e.lastName)} (${e.employeeNo})` }))} {...form.bind('employeeId')} />
            <SelectField label="Leave type" options={LEAVE_TYPES} {...form.bind('leaveType')} />
            <div />
            <TextField label="Start date" type="date" required {...form.bind('startDate')} />
            <TextField label="End date" type="date" required min={form.values.startDate} {...form.bind('endDate')} />
            <TextAreaField label="Reason" rows={2} maxLength={500} className="sm:col-span-2" {...form.bind('reason')} />
          </FormGrid>
        </form>
      </Modal>
    </>
  );
}

export default function StaffPage() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const tabs = [
    can('staff.view') && { key: 'employees', label: 'Employees' },
    can('attendance.manage') && { key: 'attendance', label: 'Attendance' },
    (can('leave.manage') || can('staff.view')) && { key: 'leave', label: 'Leave' },
  ].filter(Boolean);
  const tab = tabs.some((t) => t.key === params.get('tab')) ? params.get('tab') : tabs[0]?.key;

  return (
    <div>
      <PageHeader
        title="Staff management"
        subtitle="Employees, attendance and leave"
        actions={can('staff.manage') && tab === 'employees' ? <LinkButton to="/staff/new" icon={Plus}>Add employee</LinkButton> : null}
      />
      <Tabs tabs={tabs} active={tab} onChange={(key) => setParams({ tab: key }, { replace: true })} />
      {tab === 'employees' ? <Employees /> : null}
      {tab === 'attendance' ? <Attendance /> : null}
      {tab === 'leave' ? <Leave /> : null}
    </div>
  );
}
