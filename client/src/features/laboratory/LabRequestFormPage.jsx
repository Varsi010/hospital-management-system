import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useFetch } from '../../hooks/useFetch';
import { useForm } from '../../hooks/useForm';
import { Button, Card, DoctorSelect, ErrorState, FormActions, FormError, FormGrid, PageHeader, PatientPicker, SelectField, Spinner, TextAreaField } from '../../components/ui';
import { formatMoney, fromCents, toCents } from '../../utils/format';

export default function LabRequestFormPage() {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const tests = useFetch('/lab/tests', { activeOnly: 'true' });
  const form = useForm({
    patientId: params.get('patientId') || '',
    medicalRecordId: params.get('medicalRecordId') || '',
    doctorId: '',
    priority: 'ROUTINE',
    clinicalNotes: '',
    testIds: [],
  });

  const toggleTest = (id) => {
    const set = new Set(form.values.testIds);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    form.setField('testIds', [...set]);
  };

  const grouped = (tests.data || []).reduce((acc, t) => {
    const key = t.category || 'Other';
    (acc[key] = acc[key] || []).push(t);
    return acc;
  }, {});
  const totalCents = (tests.data || []).filter((t) => form.values.testIds.includes(t.id)).reduce((s, t) => s + toCents(t.price), 0);

  const validate = (v) => {
    const e = {};
    if (!v.patientId) e.patientId = 'Select a patient';
    if (!user.doctorId && !v.doctorId) e.doctorId = 'Select the requesting doctor';
    if (!v.testIds.length) e.testIds = 'Select at least one test';
    return e;
  };

  const onSubmit = form.submit(
    async (values) => {
      const res = await api.post('/lab/requests', { ...values, doctorId: values.doctorId || null });
      toast.success(`Lab request ${res.data.requestNo} created.`);
      navigate(`/laboratory/${res.data.id}`);
    },
    { validate }
  );

  return (
    <div>
      <PageHeader title="New laboratory request" back />
      <form onSubmit={onSubmit} noValidate>
        <FormError message={form.formError} />
        <div className="space-y-6">
          <Card title="Request details">
            <FormGrid>
              <div className="sm:col-span-2">
                <PatientPicker value={form.values.patientId} onChange={(id) => form.setField('patientId', id)} error={form.errors.patientId} required />
              </div>
              {!user.doctorId ? <DoctorSelect label="Requesting doctor" required {...form.bind('doctorId')} /> : null}
              <SelectField label="Priority" options={[{ value: 'ROUTINE', label: 'Routine' }, { value: 'URGENT', label: 'Urgent' }]} {...form.bind('priority')} />
              <TextAreaField label="Clinical notes" rows={2} maxLength={500} className="sm:col-span-2" hint="Relevant clinical information for the laboratory" {...form.bind('clinicalNotes')} />
            </FormGrid>
          </Card>
          <Card title="Tests" actions={<span className="text-sm text-slate-600">{form.values.testIds.length} selected · {formatMoney(fromCents(totalCents))}</span>}>
            {tests.loading ? <Spinner /> : null}
            {tests.error ? <ErrorState error={tests.error} onRetry={tests.reload} /> : null}
            {form.errors.testIds ? <p className="mb-3 text-sm font-medium text-red-600" role="alert">{form.errors.testIds}</p> : null}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {Object.entries(grouped).map(([category, list]) => (
                <fieldset key={category}>
                  <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{category}</legend>
                  <div className="space-y-1.5">
                    {list.map((t) => (
                      <label key={t.id} className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm ${form.values.testIds.includes(t.id) ? 'border-primary-400 bg-primary-50' : 'border-slate-200 hover:bg-slate-50'}`}>
                        <span className="flex items-center gap-2">
                          <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-primary-600" checked={form.values.testIds.includes(t.id)} onChange={() => toggleTest(t.id)} />
                          <span>
                            <span className="font-medium text-slate-900">{t.name}</span>
                            <span className="ml-2 font-mono text-xs text-slate-500">{t.code}</span>
                          </span>
                        </span>
                        <span className="text-xs text-slate-600">{formatMoney(t.price)}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
          </Card>
        </div>
        <FormActions>
          <Button variant="secondary" onClick={() => navigate(-1)}>Cancel</Button>
          <Button type="submit" loading={form.submitting}>Create request</Button>
        </FormActions>
      </form>
    </div>
  );
}
