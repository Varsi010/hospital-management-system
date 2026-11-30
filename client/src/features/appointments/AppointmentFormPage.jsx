import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useForm } from '../../hooks/useForm';
import { Button, Card, DepartmentSelect, DoctorSelect, FormActions, FormError, FormGrid, PageHeader, PatientPicker, SelectField, TextField } from '../../components/ui';
import { todayStr } from '../../utils/format';
import SlotPicker from './SlotPicker';

export const DURATIONS = [10, 15, 20, 30, 45, 60].map((m) => ({ value: m, label: `${m} minutes` }));

export default function AppointmentFormPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [departmentId, setDepartmentId] = useState('');
  const form = useForm({
    patientId: params.get('patientId') || '',
    doctorId: params.get('doctorId') || '',
    date: todayStr(),
    startTime: '',
    durationMinutes: 15,
    reason: '',
  });

  const validate = (v) => {
    const e = {};
    if (!v.patientId) e.patientId = 'Select a patient';
    if (!v.doctorId) e.doctorId = 'Select a doctor';
    if (!v.date) e.date = 'Choose a date';
    else if (v.date < todayStr()) e.date = 'Date cannot be in the past';
    if (!v.startTime) e.startTime = 'Choose a time slot or enter a time';
    return e;
  };

  const onSubmit = form.submit(
    async (values) => {
      const res = await api.post('/appointments', { ...values, durationMinutes: Number(values.durationMinutes) });
      toast.success(`Appointment ${res.data.appointmentNo} booked.`);
      navigate(`/appointments/${res.data.id}`);
    },
    { validate }
  );

  return (
    <div>
      <PageHeader title="Book appointment" subtitle="Double bookings for the same doctor are prevented automatically." back />
      <form onSubmit={onSubmit} noValidate>
        <FormError message={form.formError} />
        <div className="space-y-6">
          <Card title="Patient">
            <PatientPicker value={form.values.patientId} onChange={(id) => form.setField('patientId', id)} error={form.errors.patientId} required />
          </Card>
          <Card title="Doctor & time">
            <FormGrid cols={3}>
              <DepartmentSelect name="departmentId" placeholder="All departments" value={departmentId} onChange={(e) => { setDepartmentId(e.target.value); form.setField('doctorId', ''); form.setField('startTime', ''); }} />
              <DoctorSelect departmentId={departmentId} required {...form.bind('doctorId')} onChange={(e) => { form.setField('doctorId', e.target.value); form.setField('startTime', ''); }} />
              <TextField label="Date" type="date" required min={todayStr()} {...form.bind('date')} onChange={(e) => { form.setField('date', e.target.value); form.setField('startTime', ''); }} />
            </FormGrid>
            <div className="mt-5">
              <p className="label">Available slots</p>
              <SlotPicker
                doctorId={form.values.doctorId}
                date={form.values.date}
                value={form.values.startTime}
                onSelect={(start, duration) => {
                  form.setField('startTime', start);
                  form.setField('durationMinutes', duration);
                }}
              />
            </div>
            <FormGrid cols={3} className="mt-5">
              <TextField label="Start time" type="time" required hint="Selected from a slot, or enter manually" {...form.bind('startTime')} />
              <SelectField label="Duration" options={DURATIONS} {...form.bind('durationMinutes')} />
              <TextField label="Reason for visit" maxLength={255} {...form.bind('reason')} />
            </FormGrid>
          </Card>
        </div>
        <FormActions>
          <Button variant="secondary" onClick={() => navigate(-1)}>Cancel</Button>
          <Button type="submit" loading={form.submitting}>Book appointment</Button>
        </FormActions>
      </form>
    </div>
  );
}
