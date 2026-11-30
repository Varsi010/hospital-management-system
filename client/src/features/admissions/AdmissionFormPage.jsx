import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useFetch } from '../../hooks/useFetch';
import { useForm } from '../../hooks/useForm';
import { Button, Card, DoctorSelect, FormActions, FormError, FormGrid, PageHeader, PatientPicker, SelectField, TextField } from '../../components/ui';
import { formatMoney, toInputDateTime } from '../../utils/format';

export default function AdmissionFormPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const wards = useFetch('/admissions/wards');
  const form = useForm({ patientId: params.get('patientId') || '', doctorId: '', wardId: '', bedNumber: '', admittedAt: toInputDateTime(new Date()), reason: '' });

  const wardOptions = (wards.data || [])
    .filter((w) => w.isActive)
    .map((w) => ({ value: w.id, label: `${w.name} — ${w.available} of ${w.capacity} beds free (${formatMoney(w.dailyRate)}/day)`, disabled: w.available === 0 }));

  const validate = (v) => {
    const e = {};
    if (!v.patientId) e.patientId = 'Select a patient';
    if (!v.doctorId) e.doctorId = 'Select the attending doctor';
    if (!v.wardId) e.wardId = 'Select a ward';
    if (!v.reason.trim()) e.reason = 'Reason is required';
    return e;
  };

  const onSubmit = form.submit(
    async (values) => {
      const res = await api.post('/admissions', values);
      toast.success(`Patient admitted (${res.data.admissionNo}).`);
      navigate(`/admissions/${res.data.id}`);
    },
    { validate }
  );

  return (
    <div>
      <PageHeader title="Admit patient" subtitle="Register an inpatient admission" back />
      <form onSubmit={onSubmit} noValidate>
        <FormError message={form.formError} />
        <Card>
          <FormGrid>
            <div className="sm:col-span-2">
              <PatientPicker value={form.values.patientId} onChange={(id) => form.setField('patientId', id)} error={form.errors.patientId} required />
            </div>
            <DoctorSelect label="Attending doctor" required {...form.bind('doctorId')} />
            <SelectField label="Ward" required placeholder={wards.loading ? 'Loading wards...' : 'Select a ward'} options={wardOptions} {...form.bind('wardId')} />
            <TextField label="Bed number" maxLength={20} hint="Optional; must not be occupied" {...form.bind('bedNumber')} />
            <TextField label="Admitted at" type="datetime-local" {...form.bind('admittedAt')} />
            <TextField label="Reason for admission" required maxLength={255} className="sm:col-span-2" {...form.bind('reason')} />
          </FormGrid>
        </Card>
        <FormActions>
          <Button variant="secondary" onClick={() => navigate(-1)}>Cancel</Button>
          <Button type="submit" loading={form.submitting}>Admit patient</Button>
        </FormActions>
      </form>
    </div>
  );
}
