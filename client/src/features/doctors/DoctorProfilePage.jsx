import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CalendarDays, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useFetch } from '../../hooks/useFetch';
import { ActiveBadge, Button, Card, ConfirmDialog, DetailList, ErrorState, FormError, LinkButton, PageHeader, PageLoader, RemoteTable, StatusBadge } from '../../components/ui';
import { DAY_NAMES, doctorName, formatDate, formatDateTime, formatMoney, formatTime, fullName, humanize, todayStr } from '../../utils/format';

const blankBlock = () => ({ key: Math.random().toString(36).slice(2), dayOfWeek: 1, startTime: '09:00', endTime: '12:00', slotMinutes: 15 });

function ScheduleEditor({ doctorId, schedules, canEdit, onSaved }) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [blocks, setBlocks] = useState([]);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setBlocks(schedules.map((s) => ({ key: String(s.id), dayOfWeek: s.dayOfWeek, startTime: formatTime(s.startTime), endTime: formatTime(s.endTime), slotMinutes: s.slotMinutes })));
  }, [schedules]);

  const update = (key, field, value) => setBlocks((list) => list.map((b) => (b.key === key ? { ...b, [field]: value } : b)));

  const save = async () => {
    setError(null);
    if (blocks.some((b) => !b.startTime || !b.endTime || b.endTime <= b.startTime)) {
      setError('Each block needs an end time after its start time.');
      return;
    }
    setSaving(true);
    try {
      await api.put(`/doctors/${doctorId}/schedules`, { schedules: blocks.map(({ key, ...b }) => ({ ...b, dayOfWeek: Number(b.dayOfWeek), slotMinutes: Number(b.slotMinutes) })) });
      toast.success('Schedule saved.');
      setEditing(false);
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    const byDay = DAY_NAMES.map((name, day) => ({ name, items: schedules.filter((s) => s.dayOfWeek === day) }));
    return (
      <Card title="Weekly schedule" actions={canEdit ? <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>Edit schedule</Button> : null}>
        {schedules.length === 0 ? (
          <p className="text-sm text-slate-500">No working hours configured. Appointments can be booked at any time until a schedule is set.</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {byDay.map((d) => (
              <li key={d.name} className="flex justify-between gap-4 py-2">
                <span className="font-medium text-slate-700">{d.name}</span>
                <span className="text-right text-slate-600">{d.items.length ? d.items.map((s) => `${formatTime(s.startTime)}–${formatTime(s.endTime)} (${s.slotMinutes} min slots)`).join(', ') : 'Off'}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    );
  }

  return (
    <Card title="Edit weekly schedule" actions={<Button size="sm" variant="secondary" icon={Plus} onClick={() => setBlocks((l) => [...l, blankBlock()])}>Add block</Button>}>
      <FormError message={error} />
      <div className="space-y-3">
        {blocks.length === 0 ? <p className="text-sm text-slate-500">No blocks. Add working hours for each day.</p> : null}
        {blocks.map((b) => (
          <div key={b.key} className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-5 sm:items-end">
            <div>
              <label className="label" htmlFor={`day-${b.key}`}>Day</label>
              <select id={`day-${b.key}`} className="input" value={b.dayOfWeek} onChange={(e) => update(b.key, 'dayOfWeek', Number(e.target.value))}>
                {DAY_NAMES.map((n, i) => <option key={n} value={i}>{n}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor={`start-${b.key}`}>Start</label>
              <input id={`start-${b.key}`} type="time" className="input" value={b.startTime} onChange={(e) => update(b.key, 'startTime', e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor={`end-${b.key}`}>End</label>
              <input id={`end-${b.key}`} type="time" className="input" value={b.endTime} onChange={(e) => update(b.key, 'endTime', e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor={`slot-${b.key}`}>Slot (min)</label>
              <select id={`slot-${b.key}`} className="input" value={b.slotMinutes} onChange={(e) => update(b.key, 'slotMinutes', Number(e.target.value))}>
                {[10, 15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <Button variant="ghost" icon={Trash2} className="text-red-600" onClick={() => setBlocks((l) => l.filter((x) => x.key !== b.key))}>Remove</Button>
          </div>
        ))}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" onClick={() => setEditing(false)}>Cancel</Button>
        <Button onClick={save} loading={saving}>Save schedule</Button>
      </div>
    </Card>
  );
}

export default function DoctorProfilePage() {
  const { id } = useParams();
  const { can } = useAuth();
  const toast = useToast();
  const { data: d, loading, error, reload } = useFetch(`/doctors/${id}`);
  const [confirm, setConfirm] = useState(false);

  if (loading && !d) return <PageLoader />;
  if (error) return <div className="card"><ErrorState error={error} onRetry={reload} /></div>;
  if (!d) return null;

  return (
    <div>
      <PageHeader
        back="/doctors"
        title={doctorName(d.firstName, d.lastName)}
        subtitle={<span className="flex items-center gap-2">{d.specialization} · {d.departmentName} <ActiveBadge active={d.isActive} /></span>}
        actions={
          <>
            {can('appointments.manage') && d.isActive ? <LinkButton to={`/appointments/new?doctorId=${d.id}`} variant="secondary" icon={CalendarDays}>Book appointment</LinkButton> : null}
            {can('doctors.manage') ? <Button variant={d.isActive ? 'secondary' : 'success'} onClick={() => setConfirm(true)}>{d.isActive ? 'Deactivate' : 'Activate'}</Button> : null}
            {can('doctors.manage') ? <LinkButton to={`/doctors/${d.id}/edit`} icon={Pencil}>Edit</LinkButton> : null}
          </>
        }
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Profile">
          <DetailList
            items={[
              ['Employee no', d.employeeNo],
              ['Licence no', d.licenseNo],
              ['Qualifications', d.qualifications],
              ['Consultation fee', formatMoney(d.consultationFee)],
              ['Room', d.roomNo],
              ['Gender', humanize(d.gender)],
              ['Phone', d.phone],
              ['Email', d.email],
              ['Hire date', formatDate(d.hireDate)],
              ['User account', d.username || 'Not linked'],
            ]}
          />
        </Card>
        <ScheduleEditor doctorId={d.id} schedules={d.schedules || []} canEdit={can('schedules.manage')} onSaved={reload} />
      </div>

      {can('appointments.view') ? (
        <div className="mt-6">
          <h2 className="mb-3 text-sm font-semibold text-slate-800">Upcoming appointments</h2>
          <RemoteTable
            path="/appointments"
            filters={{ doctorId: d.id, dateFrom: todayStr() }}
            rowLink={(a) => `/appointments/${a.id}`}
            defaultSort={{ sortBy: 'startAt', sortDir: 'asc' }}
            pageSize={10}
            emptyTitle="No upcoming appointments"
            columns={[
              { key: 'startAt', header: 'Date & time', sortKey: 'startAt', render: (a) => formatDateTime(a.startAt) },
              { key: 'patient', header: 'Patient', render: (a) => fullName(a.patientFirstName, a.patientLastName) },
              { key: 'reason', header: 'Reason', render: (a) => a.reason || '—' },
              { key: 'status', header: 'Status', render: (a) => <StatusBadge status={a.status} /> },
            ]}
          />
        </div>
      ) : null}

      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={async () => {
          await api.patch(`/doctors/${d.id}/status`, { isActive: !d.isActive });
          toast.success(d.isActive ? 'Doctor deactivated.' : 'Doctor activated.');
          reload();
        }}
        title={d.isActive ? 'Deactivate doctor?' : 'Activate doctor?'}
        message={d.isActive ? 'Inactive doctors cannot receive new appointments, admissions or lab requests. History is preserved.' : 'The doctor will be available for bookings again.'}
        confirmLabel={d.isActive ? 'Deactivate' : 'Activate'}
        variant={d.isActive ? 'danger' : 'primary'}
      />
    </div>
  );
}
