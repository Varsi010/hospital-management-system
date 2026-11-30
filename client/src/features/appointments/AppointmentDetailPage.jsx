import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Clock as CalendarClock, FileText, LogIn, UserX, XCircle } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useFetch } from '../../hooks/useFetch';
import { useForm } from '../../hooks/useForm';
import { Button, Card, ConfirmDialog, DetailList, ErrorState, FormError, FormGrid, LinkButton, Modal, PageHeader, PageLoader, SelectField, StatusBadge, TextField } from '../../components/ui';
import { doctorName, formatDateTime, formatMoney, fullName, humanize, parseDate, todayStr } from '../../utils/format';
import SlotPicker from './SlotPicker';
import { DURATIONS } from './AppointmentFormPage';

export default function AppointmentDetailPage() {
  const { id } = useParams();
  const { can } = useAuth();
  const toast = useToast();
  const { data: a, loading, error, reload, setData } = useFetch(`/appointments/${id}`);
  const [confirm, setConfirm] = useState(null); // 'cancel' | 'checkIn' | 'complete' | 'noShow'
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const form = useForm({ date: todayStr(), startTime: '', durationMinutes: 15, note: '' });

  if (loading && !a) return <PageLoader />;
  if (error) return <div className="card"><ErrorState error={error} onRetry={reload} /></div>;
  if (!a) return null;

  const manage = can('appointments.manage');
  const isToday = a.startAt.slice(0, 10) === todayStr();
  const started = parseDate(a.startAt) <= new Date();
  const duration = Math.round((parseDate(a.endAt) - parseDate(a.startAt)) / 60000);

  const run = (path, body, message) => async () => {
    const res = await api.post(`/appointments/${id}/${path}`, body);
    setData(res.data);
    toast.success(message);
  };

  const actions = {
    cancel: { title: 'Cancel appointment?', message: 'The time slot will be released. This cannot be undone.', label: 'Cancel appointment', requireReason: true, fn: (reason) => run('cancel', { reason }, 'Appointment cancelled.')() },
    checkIn: { title: 'Check in patient?', message: 'The patient will be added to the outpatient waiting list.', label: 'Check in', variant: 'primary', fn: run('check-in', {}, 'Patient checked in.') },
    complete: { title: 'Mark as completed?', message: 'Confirm the consultation has been completed.', label: 'Complete', variant: 'success', fn: run('complete', {}, 'Appointment completed.') },
    noShow: { title: 'Mark as no-show?', message: 'Record that the patient did not attend.', label: 'Mark no-show', fn: run('no-show', {}, 'Marked as no-show.') },
  };
  const current = confirm ? actions[confirm] : null;

  const openReschedule = () => {
    form.reset({ date: a.startAt.slice(0, 10) < todayStr() ? todayStr() : a.startAt.slice(0, 10), startTime: '', durationMinutes: duration, note: '' });
    setRescheduleOpen(true);
  };

  const submitReschedule = form.submit(
    async (values) => {
      const res = await api.put(`/appointments/${id}/reschedule`, { ...values, durationMinutes: Number(values.durationMinutes) });
      setData(res.data);
      setRescheduleOpen(false);
      toast.success('Appointment rescheduled.');
    },
    { validate: (v) => (!v.startTime ? { startTime: 'Choose a new time' } : v.date < todayStr() ? { date: 'Date cannot be in the past' } : {}) }
  );

  return (
    <div>
      <PageHeader
        back
        title={`Appointment ${a.appointmentNo}`}
        subtitle={<span className="flex items-center gap-2">{formatDateTime(a.startAt)} <StatusBadge status={a.status} /></span>}
        actions={
          <>
            {manage && a.status === 'SCHEDULED' && isToday ? <Button icon={LogIn} onClick={() => setConfirm('checkIn')}>Check in</Button> : null}
            {(manage || can('appointments.complete')) && a.status === 'CHECKED_IN' ? <Button variant="success" icon={CheckCircle2} onClick={() => setConfirm('complete')}>Complete</Button> : null}
            {manage && a.status === 'SCHEDULED' ? <Button variant="secondary" icon={CalendarClock} onClick={openReschedule}>Reschedule</Button> : null}
            {manage && a.status === 'SCHEDULED' && started ? <Button variant="secondary" icon={UserX} onClick={() => setConfirm('noShow')}>No-show</Button> : null}
            {manage && ['SCHEDULED', 'CHECKED_IN'].includes(a.status) ? <Button variant="danger" icon={XCircle} onClick={() => setConfirm('cancel')}>Cancel</Button> : null}
            {can('medical_records.create') && ['CHECKED_IN', 'COMPLETED'].includes(a.status) ? (
              <LinkButton to={`/medical-records/new?patientId=${a.patientId}&appointmentId=${a.id}`} variant="secondary" icon={FileText}>Write record</LinkButton>
            ) : null}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card title="Details" className="lg:col-span-2">
          <DetailList
            items={[
              ['Patient', <Link key="p" className="link" to={`/patients/${a.patientId}`}>{fullName(a.patientFirstName, a.patientLastName)} ({a.patientNo})</Link>],
              ['Patient phone', a.patientPhone],
              ['Doctor', `${doctorName(a.doctorFirstName, a.doctorLastName)} — ${a.specialization}`],
              ['Department', a.departmentName],
              ['Start', formatDateTime(a.startAt)],
              ['Duration', `${duration} minutes`],
              ['Consultation fee', formatMoney(a.consultationFee)],
              ['Reason', a.reason],
              ['Checked in', formatDateTime(a.checkedInAt)],
              ['Completed', formatDateTime(a.completedAt)],
              a.cancelReason ? ['Cancellation reason', a.cancelReason] : null,
              a.visit ? ['Outpatient visit', `${a.visit.visitNo} (${humanize(a.visit.status)})`] : null,
            ]}
          />
        </Card>
        <Card title="Change history">
          <ol className="relative space-y-4 border-l border-slate-200 pl-4">
            {(a.history || []).map((h) => (
              <li key={h.id}>
                <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full border-2 border-white bg-primary-500" aria-hidden="true" />
                <p className="text-sm font-medium text-slate-800">{humanize(h.action)}</p>
                <p className="text-xs text-slate-500">
                  {formatDateTime(h.createdAt)}
                  {h.changedByName ? ` · ${h.changedByName}` : ''}
                </p>
                {h.action === 'RESCHEDULED' ? <p className="text-xs text-slate-600">{formatDateTime(h.oldStartAt)} → {formatDateTime(h.newStartAt)}</p> : null}
                {h.note ? <p className="text-xs text-slate-600">{h.note}</p> : null}
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(current)}
        onClose={() => setConfirm(null)}
        onConfirm={(reason) => current.fn(reason)}
        title={current?.title}
        message={current?.message}
        confirmLabel={current?.label}
        variant={current?.variant || 'danger'}
        requireReason={current?.requireReason}
        reasonLabel="Cancellation reason"
      />

      <Modal
        open={rescheduleOpen}
        onClose={() => setRescheduleOpen(false)}
        title="Reschedule appointment"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRescheduleOpen(false)}>Close</Button>
            <Button type="submit" form="reschedule-form" loading={form.submitting}>Save new time</Button>
          </>
        }
      >
        <form id="reschedule-form" onSubmit={submitReschedule} noValidate className="space-y-4">
          <FormError message={form.formError} />
          <FormGrid cols={3}>
            <TextField label="New date" type="date" min={todayStr()} required {...form.bind('date')} onChange={(e) => { form.setField('date', e.target.value); form.setField('startTime', ''); }} />
            <TextField label="Start time" type="time" required {...form.bind('startTime')} />
            <SelectField label="Duration" options={DURATIONS} {...form.bind('durationMinutes')} />
          </FormGrid>
          <SlotPicker doctorId={a.doctorId} date={form.values.date} value={form.values.startTime} onSelect={(start, d) => { form.setField('startTime', start); form.setField('durationMinutes', d); }} />
          <TextField label="Reason for change" maxLength={255} {...form.bind('note')} />
        </form>
      </Modal>
    </div>
  );
}
