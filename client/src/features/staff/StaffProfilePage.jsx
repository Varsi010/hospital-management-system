import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Pencil } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useFetch } from '../../hooks/useFetch';
import { Button, Card, ConfirmDialog, DataTable, DetailList, ErrorState, LinkButton, PageHeader, PageLoader, RemoteTable, SelectField, StatusBadge } from '../../components/ui';
import { formatDate, formatTime, fullName, humanize } from '../../utils/format';

export default function StaffProfilePage() {
  const { id } = useParams();
  const { can } = useAuth();
  const toast = useToast();
  const { data: e, loading, error, reload } = useFetch(`/staff/${id}`);
  const attendance = useFetch(`/staff/${id}/attendance`);
  const [newStatus, setNewStatus] = useState('');

  if (loading && !e) return <PageLoader />;
  if (error) return <div className="card"><ErrorState error={error} onRetry={reload} /></div>;
  if (!e) return null;

  return (
    <div>
      <PageHeader
        back="/staff"
        title={fullName(e.firstName, e.lastName)}
        subtitle={<span className="flex items-center gap-2"><span className="font-mono">{e.employeeNo}</span> · {humanize(e.employeeType)} <StatusBadge status={e.status} /></span>}
        actions={
          <>
            {e.doctorId && can('doctors.view') ? <LinkButton to={`/doctors/${e.doctorId}`} variant="secondary">Doctor profile</LinkButton> : null}
            {can('staff.manage') ? <LinkButton to={`/staff/${e.id}/edit`} icon={Pencil}>Edit</LinkButton> : null}
          </>
        }
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card title="Employee details" className="lg:col-span-2">
          <DetailList
            items={[
              ['Job title', e.jobTitle],
              ['Department', e.departmentName],
              ['Hire date', formatDate(e.hireDate)],
              ['Gender', humanize(e.gender)],
              ['Date of birth', formatDate(e.dateOfBirth)],
              ['NIC', e.nic],
              ['Phone', e.phone],
              ['Email', e.email],
              ['Address', e.address],
              ['User account', e.username || 'None'],
            ]}
          />
        </Card>
        {can('staff.manage') ? (
          <Card title="Employment status">
            <p className="mb-3 text-sm text-slate-600">Current status: <StatusBadge status={e.status} /></p>
            <SelectField
              label="Change status to"
              name="new-status"
              placeholder="Select"
              options={['ACTIVE', 'ON_LEAVE', 'INACTIVE'].filter((s) => s !== e.status).map((s) => ({ value: s, label: humanize(s) }))}
              value={newStatus}
              onChange={(ev) => setNewStatus(ev.target.value)}
            />
            <p className="mt-2 text-xs text-slate-500">Setting a doctor to inactive also deactivates their doctor profile.</p>
          </Card>
        ) : null}
      </div>

      <Card title="Attendance — last 30 days" className="mt-6" bodyClassName="p-0">
        <DataTable
          rows={attendance.data || []}
          loading={attendance.loading}
          error={attendance.error}
          onRetry={attendance.reload}
          emptyTitle="No attendance recorded"
          columns={[
            { key: 'date', header: 'Date', render: (a) => formatDate(a.attendanceDate) },
            { key: 'status', header: 'Status', render: (a) => <StatusBadge status={a.status} /> },
            { key: 'in', header: 'Check in', render: (a) => (a.checkIn ? formatTime(a.checkIn) : '—') },
            { key: 'out', header: 'Check out', render: (a) => (a.checkOut ? formatTime(a.checkOut) : '—') },
            { key: 'notes', header: 'Notes', render: (a) => a.notes || '—' },
          ]}
        />
      </Card>

      {can('leave.manage') || can('staff.view') ? (
        <div className="mt-6">
          <h2 className="mb-3 text-sm font-semibold text-slate-800">Leave history</h2>
          <RemoteTable
            path="/staff/leave"
            filters={{ employeeId: e.id }}
            pageSize={10}
            emptyTitle="No leave records"
            columns={[
              { key: 'type', header: 'Type', render: (l) => humanize(l.leaveType) },
              { key: 'dates', header: 'Dates', sortKey: 'startDate', render: (l) => `${formatDate(l.startDate)} – ${formatDate(l.endDate)}` },
              { key: 'days', header: 'Days', render: (l) => l.days },
              { key: 'status', header: 'Status', render: (l) => <StatusBadge status={l.status} /> },
            ]}
          />
          {can('leave.manage') ? <p className="mt-2 text-sm"><Link className="link" to="/staff?tab=leave">Manage leave requests</Link></p> : null}
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(newStatus)}
        onClose={() => setNewStatus('')}
        onConfirm={async () => {
          await api.patch(`/staff/${e.id}/status`, { status: newStatus });
          toast.success('Employee status updated.');
          reload();
        }}
        title="Change employment status?"
        message={`Set ${fullName(e.firstName, e.lastName)} to "${humanize(newStatus)}".`}
        confirmLabel="Change status"
        variant={newStatus === 'INACTIVE' ? 'danger' : 'primary'}
      />
    </div>
  );
}
