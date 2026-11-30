import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useFetch } from '../../hooks/useFetch';
import { useForm } from '../../hooks/useForm';
import { Button, Card, DepartmentSelect, ErrorState, FormActions, FormError, FormGrid, PageHeader, PageLoader, SelectField, TextField } from '../../components/ui';

const EMPTY = {
  firstName: '', lastName: '', gender: '', dateOfBirth: '', nic: '', phone: '', email: '', address: '',
  departmentId: '', hireDate: '', specialization: '', qualifications: '', licenseNo: '', consultationFee: '', roomNo: '',
};

export default function DoctorFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();
  const form = useForm(EMPTY);
  const existing = useFetch(isEdit ? `/doctors/${id}` : null);

  useEffect(() => {
    if (existing.data) form.setValues(Object.fromEntries(Object.keys(EMPTY).map((k) => [k, existing.data[k] ?? ''])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existing.data]);

  const validate = (v) => {
    const e = {};
    ['firstName', 'lastName', 'specialization', 'licenseNo'].forEach((k) => { if (!String(v[k]).trim()) e[k] = 'Required'; });
    if (!v.departmentId) e.departmentId = 'Select a department';
    if (v.consultationFee === '' || Number(v.consultationFee) < 0) e.consultationFee = 'Enter a fee (0 or more)';
    return e;
  };

  const onSubmit = form.submit(
    async (values) => {
      const res = isEdit ? await api.put(`/doctors/${id}`, values) : await api.post('/doctors', values);
      toast.success(isEdit ? 'Doctor updated.' : 'Doctor added.');
      navigate(`/doctors/${res.data.id}`);
    },
    { validate }
  );

  if (isEdit && existing.loading) return <PageLoader />;
  if (isEdit && existing.error) return <div className="card"><ErrorState error={existing.error} onRetry={existing.reload} /></div>;

  return (
    <div>
      <PageHeader title={isEdit ? 'Edit doctor' : 'Add doctor'} subtitle="A doctor is also registered as an employee." back />
      <form onSubmit={onSubmit} noValidate>
        <FormError message={form.formError} />
        <div className="space-y-6">
          <Card title="Personal & contact details">
            <FormGrid cols={3}>
              <TextField label="First name" required maxLength={80} {...form.bind('firstName')} />
              <TextField label="Last name" required maxLength={80} {...form.bind('lastName')} />
              <SelectField label="Gender" placeholder="Select" options={[{ value: 'FEMALE', label: 'Female' }, { value: 'MALE', label: 'Male' }, { value: 'OTHER', label: 'Other' }]} {...form.bind('gender')} />
              <TextField label="Date of birth" type="date" {...form.bind('dateOfBirth')} />
              <TextField label="NIC" maxLength={20} {...form.bind('nic')} />
              <TextField label="Phone" type="tel" maxLength={20} {...form.bind('phone')} />
              <TextField label="Email" type="email" maxLength={150} {...form.bind('email')} />
              <TextField label="Address" maxLength={255} className="sm:col-span-2" {...form.bind('address')} />
            </FormGrid>
          </Card>
          <Card title="Professional details">
            <FormGrid cols={3}>
              <DepartmentSelect required {...form.bind('departmentId')} />
              <TextField label="Specialization" required maxLength={120} {...form.bind('specialization')} />
              <TextField label="Qualifications" maxLength={255} {...form.bind('qualifications')} />
              <TextField label="Medical licence no" required maxLength={50} {...form.bind('licenseNo')} />
              <TextField label="Consultation fee" type="number" min="0" step="0.01" required {...form.bind('consultationFee')} />
              <TextField label="Room" maxLength={20} {...form.bind('roomNo')} />
              <TextField label="Hire date" type="date" {...form.bind('hireDate')} />
            </FormGrid>
          </Card>
        </div>
        <FormActions>
          <Button variant="secondary" onClick={() => navigate(-1)}>Cancel</Button>
          <Button type="submit" loading={form.submitting}>{isEdit ? 'Save changes' : 'Add doctor'}</Button>
        </FormActions>
      </form>
    </div>
  );
}
