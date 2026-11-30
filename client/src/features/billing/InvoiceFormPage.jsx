import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Trash2 } from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useFetch } from '../../hooks/useFetch';
import { fieldErrorsFrom } from '../../hooks/useForm';
import { Alert, Button, Card, EmptyState, FormActions, FormError, PageHeader, PatientPicker, Spinner, TextAreaField, TextField } from '../../components/ui';
import { formatMoney, fromCents, humanize, toCents } from '../../utils/format';

const ITEM_TYPES = ['CONSULTATION', 'LABORATORY', 'PHARMACY', 'ADMISSION', 'PROCEDURE', 'OTHER'];
const uid = () => Math.random().toString(36).slice(2);
const sourceKey = (c) => `${c.sourceType}:${c.sourceId}`;

export default function InvoiceFormPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [patientId, setPatientId] = useState(params.get('patientId') || '');
  const admissionId = params.get('admissionId') || '';
  const [items, setItems] = useState([]);
  const [discount, setDiscount] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState(null);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const unbilled = useFetch(patientId ? `/billing/unbilled/${patientId}` : null);

  // When billing an admission, pre-select its ward charges.
  useEffect(() => {
    if (admissionId && unbilled.data) {
      const charge = unbilled.data.find((c) => c.sourceType === 'ADMISSION' && String(c.sourceId) === admissionId);
      if (charge) setItems((list) => (list.some((i) => i.sourceKey === sourceKey(charge)) ? list : [...list, { ...charge, key: uid(), sourceKey: sourceKey(charge) }]));
    }
  }, [admissionId, unbilled.data]);

  const changePatient = (id) => {
    setPatientId(id);
    setItems([]);
  };

  const toggleCharge = (charge) => {
    const key = sourceKey(charge);
    setItems((list) => (list.some((i) => i.sourceKey === key) ? list.filter((i) => i.sourceKey !== key) : [...list, { ...charge, key: uid(), sourceKey: key }]));
  };

  const addManual = () => setItems((list) => [...list, { key: uid(), itemType: 'OTHER', description: '', quantity: 1, unitPrice: '', sourceType: null, sourceId: null }]);
  const updateItem = (key, field, value) => setItems((list) => list.map((i) => (i.key === key ? { ...i, [field]: value } : i)));

  const subtotal = items.reduce((s, i) => s + toCents(i.unitPrice) * (Number(i.quantity) || 0), 0);
  const discountCents = toCents(discount);
  const total = subtotal - discountCents;

  const submit = async (e) => {
    e.preventDefault();
    setFormError(null);
    const errs = {};
    if (!patientId) errs.patientId = 'Select a patient';
    if (!items.length) errs.items = 'Add at least one item';
    items.forEach((i) => {
      if (!i.description || !String(i.description).trim()) errs[`d-${i.key}`] = 'Required';
      if (!(Number(i.quantity) >= 1)) errs[`q-${i.key}`] = 'Min 1';
      if (i.unitPrice === '' || !/^\d+(\.\d{1,2})?$/.test(String(i.unitPrice))) errs[`p-${i.key}`] = 'Invalid';
    });
    if (discount && !/^\d+(\.\d{1,2})?$/.test(discount)) errs.discount = 'Enter a valid amount';
    if (discountCents > subtotal) errs.discount = 'Discount cannot exceed subtotal';
    setErrors(errs);
    if (Object.keys(errs).length) {
      setFormError(errs.items || 'Please correct the highlighted fields.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/billing/invoices', {
        patientId: Number(patientId),
        admissionId: admissionId || null,
        discount: discount || '0',
        notes,
        items: items.map((i) => ({
          itemType: i.itemType,
          description: i.description,
          quantity: Number(i.quantity),
          unitPrice: String(i.unitPrice),
          sourceType: i.sourceType || null,
          sourceId: i.sourceId || null,
        })),
      });
      toast.success(`Invoice ${res.data.invoiceNo} created.`);
      navigate(`/billing/invoices/${res.data.id}`);
    } catch (err) {
      setErrors(fieldErrorsFrom(err));
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const selectedKeys = new Set(items.map((i) => i.sourceKey).filter(Boolean));

  return (
    <div>
      <PageHeader title="New invoice" subtitle="Add unbilled charges from other modules or enter items manually." back />
      <form onSubmit={submit} noValidate>
        <FormError message={formError} />
        <div className="space-y-6">
          <Card title="Patient">
            <PatientPicker value={patientId} onChange={changePatient} error={errors.patientId} required />
          </Card>

          {patientId ? (
            <Card title="Unbilled charges">
              {unbilled.loading ? <Spinner /> : null}
              {unbilled.error ? <Alert variant="error">{unbilled.error.message}</Alert> : null}
              {unbilled.data && unbilled.data.length === 0 ? <EmptyState title="No unbilled charges" message="Consultations, lab tests, dispensed medicines and discharged admissions appear here once they are ready to bill." /> : null}
              {unbilled.data && unbilled.data.length > 0 ? (
                <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {unbilled.data.map((c) => {
                    const key = sourceKey(c);
                    return (
                      <li key={key}>
                        <label className="flex cursor-pointer items-center justify-between gap-3 px-3 py-2 text-sm hover:bg-slate-50">
                          <span className="flex items-center gap-3">
                            <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-primary-600" checked={selectedKeys.has(key)} onChange={() => toggleCharge(c)} />
                            <span>
                              <span className="block font-medium text-slate-900">{c.description}</span>
                              <span className="block text-xs text-slate-500">{humanize(c.itemType)} · {c.quantity} × {formatMoney(c.unitPrice)}</span>
                            </span>
                          </span>
                          <span className="font-medium">{formatMoney(fromCents(toCents(c.unitPrice) * c.quantity))}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </Card>
          ) : null}

          <Card title="Invoice items" actions={<Button size="sm" variant="secondary" icon={Plus} onClick={addManual}>Add manual item</Button>}>
            {items.length === 0 ? <p className="text-sm text-slate-500">No items yet. Select unbilled charges above or add a manual item.</p> : null}
            <div className="space-y-3">
              {items.map((i) => (
                <div key={i.key} className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-12">
                  <div className="sm:col-span-2">
                    <label className="label" htmlFor={`type-${i.key}`}>Type</label>
                    <select id={`type-${i.key}`} className="input" value={i.itemType} onChange={(e) => updateItem(i.key, 'itemType', e.target.value)} disabled={Boolean(i.sourceType)}>
                      {ITEM_TYPES.map((t) => <option key={t} value={t}>{humanize(t)}</option>)}
                    </select>
                  </div>
                  <div className="sm:col-span-5">
                    <label className="label" htmlFor={`desc-${i.key}`}>Description</label>
                    <input id={`desc-${i.key}`} className={`input ${errors[`d-${i.key}`] ? 'input-error' : ''}`} value={i.description} maxLength={255} onChange={(e) => updateItem(i.key, 'description', e.target.value)} />
                  </div>
                  <div className="sm:col-span-1">
                    <label className="label" htmlFor={`qty-${i.key}`}>Qty</label>
                    <input id={`qty-${i.key}`} type="number" min="1" className={`input ${errors[`q-${i.key}`] ? 'input-error' : ''}`} value={i.quantity} onChange={(e) => updateItem(i.key, 'quantity', e.target.value)} disabled={Boolean(i.sourceType)} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label" htmlFor={`price-${i.key}`}>Unit price</label>
                    <input id={`price-${i.key}`} type="number" min="0" step="0.01" className={`input ${errors[`p-${i.key}`] ? 'input-error' : ''}`} value={i.unitPrice} onChange={(e) => updateItem(i.key, 'unitPrice', e.target.value)} />
                  </div>
                  <div className="flex items-end justify-between gap-2 sm:col-span-2">
                    <span className="pb-2 text-sm font-medium">{formatMoney(fromCents(toCents(i.unitPrice) * (Number(i.quantity) || 0)))}</span>
                    <Button variant="ghost" icon={Trash2} className="text-red-600" aria-label="Remove item" onClick={() => setItems((list) => list.filter((x) => x.key !== i.key))} />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-col gap-4 border-t border-slate-100 pt-4 sm:flex-row sm:justify-between">
              <TextAreaField label="Notes" name="invoice-notes" rows={2} maxLength={500} className="sm:w-1/2" value={notes} onChange={(e) => setNotes(e.target.value)} />
              <dl className="space-y-2 text-sm sm:w-72">
                <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd>{formatMoney(fromCents(subtotal))}</dd></div>
                <div className="flex items-center justify-between gap-3">
                  <dt><label htmlFor="discount" className="text-slate-500">Discount</label></dt>
                  <dd><TextField name="discount" id="discount" type="number" min="0" step="0.01" className="w-32" value={discount} onChange={(e) => setDiscount(e.target.value)} error={errors.discount} /></dd>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-semibold"><dt>Total</dt><dd>{formatMoney(fromCents(Math.max(0, total)))}</dd></div>
              </dl>
            </div>
          </Card>
        </div>
        <FormActions>
          <Button variant="secondary" onClick={() => navigate(-1)}>Cancel</Button>
          <Button type="submit" loading={submitting}>Create invoice</Button>
        </FormActions>
      </form>
    </div>
  );
}
