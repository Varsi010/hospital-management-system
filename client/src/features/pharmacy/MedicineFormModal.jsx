import { useEffect } from 'react';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useForm } from '../../hooks/useForm';
import { Button, CheckboxField, FormError, FormGrid, Modal, SelectField, TextField } from '../../components/ui';
import { humanize } from '../../utils/format';

export const FORMS = ['TABLET', 'CAPSULE', 'SYRUP', 'INJECTION', 'CREAM', 'DROPS', 'INHALER', 'SACHET', 'OTHER'].map((f) => ({ value: f, label: humanize(f) }));

const EMPTY = { code: '', name: '', genericName: '', form: 'TABLET', strength: '', unit: 'tablet', unitPrice: '', reorderLevel: 10, isActive: true };

/** Create / edit a medicine master record. */
export default function MedicineFormModal({ open, medicine, onClose, onSaved }) {
  const toast = useToast();
  const form = useForm(EMPTY);

  useEffect(() => {
    if (open) {
      form.reset(
        medicine
          ? { code: medicine.code, name: medicine.name, genericName: medicine.genericName || '', form: medicine.form, strength: medicine.strength || '', unit: medicine.unit, unitPrice: medicine.unitPrice, reorderLevel: medicine.reorderLevel, isActive: medicine.isActive }
          : EMPTY
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, medicine]);

  const onSubmit = form.submit(async (values) => {
    const res = medicine ? await api.put(`/pharmacy/medicines/${medicine.id}`, values) : await api.post('/pharmacy/medicines', values);
    toast.success('Medicine saved.');
    onSaved(res.data);
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={medicine ? 'Edit medicine' : 'Add medicine'}
      size="lg"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="medicine-form" loading={form.submitting}>Save</Button></>}
    >
      <form id="medicine-form" onSubmit={onSubmit} noValidate>
        <FormError message={form.formError} />
        <FormGrid>
          <TextField label="Code" required maxLength={20} {...form.bind('code')} />
          <TextField label="Brand / name" required maxLength={120} {...form.bind('name')} />
          <TextField label="Generic name" maxLength={120} {...form.bind('genericName')} />
          <SelectField label="Dosage form" options={FORMS} {...form.bind('form')} />
          <TextField label="Strength" maxLength={50} placeholder="e.g. 500 mg" {...form.bind('strength')} />
          <TextField label="Dispensing unit" required maxLength={20} placeholder="e.g. tablet, bottle" {...form.bind('unit')} />
          <TextField label="Unit price" type="number" min="0" step="0.01" required {...form.bind('unitPrice')} />
          <TextField label="Reorder level" type="number" min="0" required hint="Low-stock alert at or below this quantity" {...form.bind('reorderLevel')} />
          <CheckboxField label="Active (available for prescribing)" {...form.bindCheckbox('isActive')} />
        </FormGrid>
      </form>
    </Modal>
  );
}
