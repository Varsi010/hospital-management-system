import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useFetch } from '../../hooks/useFetch';
import { Alert, Button, Card, FormActions, FormError, PageHeader, PatientPicker, TextAreaField } from '../../components/ui';
import { fieldErrorsFrom } from '../../hooks/useForm';

const FREQUENCIES = ['Once daily', 'Twice daily', 'Three times daily', 'Four times daily', 'At night', 'When required', 'Immediately (stat)'];
const blankItem = () => ({ key: Math.random().toString(36).slice(2), medicineId: '', dosage: '', frequency: 'Twice daily', durationDays: '', quantity: '', instructions: '' });

export default function PrescriptionFormPage() {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const medicines = useFetch('/pharmacy/medicines/options');
  const [patientId, setPatientId] = useState(params.get('patientId') || '');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState([blankItem()]);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const medicalRecordId = params.get('medicalRecordId') || '';

  if (!user.doctorId) {
    return (
      <div>
        <PageHeader title="New prescription" back />
        <Alert variant="warning" title="Doctor profile required">Only user accounts linked to a doctor profile can write prescriptions.</Alert>
      </div>
    );
  }

  const medById = new Map((medicines.data || []).map((m) => [m.id, m]));
  const updateItem = (key, field, value) => setItems((list) => list.map((i) => (i.key === key ? { ...i, [field]: value } : i)));

  const validate = () => {
    const e = {};
    if (!patientId) e.patientId = 'Select a patient';
    items.forEach((i, idx) => {
      if (!i.medicineId) e[`items.${idx}.medicineId`] = 'Select a medicine';
      if (!i.dosage.trim()) e[`items.${idx}.dosage`] = 'Required';
      if (!(Number(i.quantity) > 0)) e[`items.${idx}.quantity`] = 'Enter quantity';
    });
    const ids = items.map((i) => i.medicineId).filter(Boolean);
    if (new Set(ids).size !== ids.length) e.items = 'Each medicine can only be added once.';
    return e;
  };

  const submit = async (e) => {
    e.preventDefault();
    setFormError(null);
    const clientErrors = validate();
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) {
      setFormError(clientErrors.items || 'Please correct the highlighted fields.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/prescriptions', {
        patientId: Number(patientId),
        medicalRecordId: medicalRecordId || null,
        notes,
        items: items.map(({ key, ...rest }) => ({ ...rest, medicineId: Number(rest.medicineId), quantity: Number(rest.quantity), durationDays: rest.durationDays || null })),
      });
      toast.success(`Prescription ${res.data.prescriptionNo} created.`);
      navigate(`/prescriptions/${res.data.id}`);
    } catch (err) {
      setErrors(fieldErrorsFrom(err));
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader title="New prescription" subtitle="The pharmacy will see this prescription for dispensing. No automated prescribing advice is provided." back />
      <form onSubmit={submit} noValidate>
        <FormError message={formError} />
        <div className="space-y-6">
          <Card title="Patient">
            <PatientPicker value={patientId} onChange={(id) => setPatientId(id)} error={errors.patientId} required />
          </Card>
          <Card title="Medicines" actions={<Button size="sm" variant="secondary" icon={Plus} onClick={() => setItems((l) => [...l, blankItem()])} disabled={items.length >= 30}>Add medicine</Button>}>
            <div className="space-y-4">
              {items.map((item, idx) => {
                const med = medById.get(Number(item.medicineId));
                return (
                  <fieldset key={item.key} className="rounded-lg border border-slate-200 p-3">
                    <legend className="px-1 text-xs font-semibold uppercase text-slate-500">Item {idx + 1}</legend>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
                      <div className="sm:col-span-2">
                        <label className="label" htmlFor={`med-${item.key}`}>Medicine <span className="text-red-600">*</span></label>
                        <select id={`med-${item.key}`} className={`input ${errors[`items.${idx}.medicineId`] ? 'input-error' : ''}`} value={item.medicineId} onChange={(e) => updateItem(item.key, 'medicineId', e.target.value)}>
                          <option value="">{medicines.loading ? 'Loading...' : 'Select medicine'}</option>
                          {(medicines.data || []).map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} {m.strength} ({m.stockQuantity} {m.unit} in stock)
                            </option>
                          ))}
                        </select>
                        {errors[`items.${idx}.medicineId`] ? <p className="mt-1 text-xs text-red-600">{errors[`items.${idx}.medicineId`]}</p> : null}
                        {med && Number(item.quantity) > Number(med.stockQuantity) ? <p className="mt-1 text-xs text-amber-700">Requested quantity exceeds current stock ({med.stockQuantity}).</p> : null}
                      </div>
                      <div>
                        <label className="label" htmlFor={`dose-${item.key}`}>Dosage <span className="text-red-600">*</span></label>
                        <input id={`dose-${item.key}`} className={`input ${errors[`items.${idx}.dosage`] ? 'input-error' : ''}`} placeholder="e.g. 1 tablet" value={item.dosage} onChange={(e) => updateItem(item.key, 'dosage', e.target.value)} maxLength={60} />
                      </div>
                      <div>
                        <label className="label" htmlFor={`freq-${item.key}`}>Frequency</label>
                        <select id={`freq-${item.key}`} className="input" value={item.frequency} onChange={(e) => updateItem(item.key, 'frequency', e.target.value)}>
                          {FREQUENCIES.map((f) => <option key={f} value={f}>{f}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="label" htmlFor={`dur-${item.key}`}>Days</label>
                        <input id={`dur-${item.key}`} type="number" min="1" max="365" className="input" value={item.durationDays} onChange={(e) => updateItem(item.key, 'durationDays', e.target.value)} />
                      </div>
                      <div>
                        <label className="label" htmlFor={`qty-${item.key}`}>Quantity <span className="text-red-600">*</span></label>
                        <input id={`qty-${item.key}`} type="number" min="1" className={`input ${errors[`items.${idx}.quantity`] ? 'input-error' : ''}`} value={item.quantity} onChange={(e) => updateItem(item.key, 'quantity', e.target.value)} />
                      </div>
                      <div className="sm:col-span-2 lg:col-span-5">
                        <label className="label" htmlFor={`ins-${item.key}`}>Instructions</label>
                        <input id={`ins-${item.key}`} className="input" placeholder="e.g. after meals" value={item.instructions} onChange={(e) => updateItem(item.key, 'instructions', e.target.value)} maxLength={255} />
                      </div>
                      <div className="flex items-end">
                        <Button variant="ghost" icon={Trash2} className="text-red-600" onClick={() => setItems((l) => l.filter((i) => i.key !== item.key))} disabled={items.length === 1}>Remove</Button>
                      </div>
                    </div>
                  </fieldset>
                );
              })}
            </div>
          </Card>
          <Card title="Notes">
            <TextAreaField label="Notes for the pharmacist" name="notes" rows={2} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Card>
        </div>
        <FormActions>
          <Button variant="secondary" onClick={() => navigate(-1)}>Cancel</Button>
          <Button type="submit" loading={submitting}>Save prescription</Button>
        </FormActions>
      </form>
    </div>
  );
}
