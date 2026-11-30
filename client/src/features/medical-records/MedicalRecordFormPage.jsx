import { useEffect } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useFetch } from '../../hooks/useFetch';
import { useForm } from '../../hooks/useForm';
import { Alert, Button, Card, ErrorState, FormActions, FormError, FormGrid, PageHeader, PageLoader, PatientPicker, SelectField, TextAreaField, TextField } from '../../components/ui';
import { formatDateTime, todayStr } from '../../utils/format';

export default function MedicalRecordFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const [params] = useSearchParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const form = useForm({
    patientId: params.get('patientId') || '',
    appointmentId: params.get('appointmentId') || '',
    admissionId: params.get('admissionId') || '',
    visitDate: todayStr(),
    chiefComplaint: '',
    diagnosis: '',
    treatment: '',
    clinicalNotes: '',
    followUpDate: '',
  });
  const existing = useFetch(isEdit ? `/medical-records/${id}` : null);
  const patientId = form.values.patientId;
  const appointments = useFetch(patientId ? '/appointments' : null, { patientId, pageSize: 20, sortBy: 'startAt', sortDir: 'desc' });

  useEffect(() => {
    const r = existing.data;
    if (r) {
      form.setValues({
        patientId: r.patientId,
        appointmentId: r.appointmentId || '',
        admissionId: r.admissionId || '',
        visitDate: r.visitDate,
        chiefComplaint: r.chiefComplaint || '',
        diagnosis: r.diagnosis || '',
        treatment: r.treatment || '',
        clinicalNotes: r.clinicalNotes || '',
        followUpDate: r.followUpDate || '',
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existing.data]);

  const validate = (v) => {
    const e = {};
    if (!v.patientId) e.patientId = 'Select a patient';
    if (!v.visitDate) e.visitDate = 'Visit date is required';
    if (!v.diagnosis.trim()) e.diagnosis = 'Diagnosis is required';
    if (v.followUpDate && v.followUpDate < v.visitDate) e.followUpDate = 'Follow-up must be on or after the visit date';
    return e;
  };

  const onSubmit = form.submit(
    async (values) => {
      const body = { ...values, patientId: Number(values.patientId) };
      const res = isEdit ? await api.put(`/medical-records/${id}`, body) : await api.post('/medical-records', body);
      toast.success(isEdit ? 'Medical record updated.' : 'Medical record saved.');
      navigate(`/medical-records/${res.data.id}`);
    },
    { validate }
  );

  if (!user.doctorId) {
    return (
      <div>
        <PageHeader title="New medical record" back />
        <Alert variant="warning" title="Doctor profile required">
          Only user accounts linked to a doctor profile can write clinical records. Ask an administrator to link your account to your doctor profile.
        </Alert>
      </div>
    );
  }
  if (isEdit && existing.loading) return <PageLoader />;
  if (isEdit && existing.error) return <div className="card"><ErrorState error={existing.error} onRetry={existing.reload} /></div>;
  if (isEdit && existing.data && !existing.data.canEdit) {
    return (
      <div>
        <PageHeader title="Edit medical record" back />
        <Alert variant="warning">Only the doctor who wrote this record can edit it.</Alert>
      </div>
    );
  }

  const appointmentOptions = (appointments.data || [])
    .filter((a) => ['CHECKED_IN', 'COMPLETED'].includes(a.status) || a.id === Number(form.values.appointmentId))
    .map((a) => ({ value: a.id, label: `${a.appointmentNo} — ${formatDateTime(a.startAt)} (${a.status.toLowerCase().replace('_', ' ')})` }));

  return (
    <div>
      <PageHeader title={isEdit ? 'Edit medical record' : 'New medical record'} subtitle="Use structured, factual clinical notes. Fictional data only." back />
      <form onSubmit={onSubmit} noValidate>
        <FormError message={form.formError} />
        <div className="space-y-6">
          <Card title="Patient & visit">
            <FormGrid>
              <div className="sm:col-span-2">
                <PatientPicker value={form.values.patientId} onChange={(pid) => { form.setField('patientId', pid); form.setField('appointmentId', ''); }} error={form.errors.patientId} required disabled={isEdit} />
              </div>
              <TextField label="Visit date" type="date" required max={todayStr()} {...form.bind('visitDate')} />
              <SelectField label="Related appointment" placeholder={patientId ? 'None' : 'Select a patient first'} options={appointmentOptions} {...form.bind('appointmentId')} disabled={!patientId} />
            </FormGrid>
          </Card>
          <Card title="Clinical details">
            <FormGrid cols={1}>
              <TextField label="Chief complaint" maxLength={500} {...form.bind('chiefComplaint')} />
              <TextField label="Diagnosis" required maxLength={500} {...form.bind('diagnosis')} />
              <TextAreaField label="Treatment / plan" rows={4} maxLength={5000} {...form.bind('treatment')} />
              <TextAreaField label="Clinical notes" rows={5} maxLength={5000} {...form.bind('clinicalNotes')} />
              <TextField label="Follow-up date" type="date" min={form.values.visitDate} className="sm:max-w-xs" {...form.bind('followUpDate')} />
            </FormGrid>
          </Card>
        </div>
        <FormActions>
          <Button variant="secondary" onClick={() => navigate(-1)}>Cancel</Button>
          <Button type="submit" loading={form.submitting}>{isEdit ? 'Save changes' : 'Save record'}</Button>
        </FormActions>
      </form>
    </div>
  );
}
