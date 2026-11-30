import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useFetch } from '../../hooks/useFetch';
import { useForm } from '../../hooks/useForm';
import { Alert, Button, Card, DepartmentSelect, ErrorState, FormActions, FormError, FormGrid, PageHeader, PageLoader, SelectField, TextField } from '../../components/ui';
import { humanize } from '../../utils/format';

const STAFF_TYPES = ['ADMINISTRATOR', 'NURSE', 'RECEPTIONIST', 'LAB_STAFF', 'PHARMACIST', 'ACCOUNTANT', 'OTHER'].map((t) => ({ value: t, label: humanize(t) }));
const EMPTY = { firstName: '', lastName: '', gender: '', dateOfBirth: '', nic: '', phone: '', email: '', address: '', jobTitle: '', employeeType: '', departmentId: '', hireDate: '' };

export default function StaffFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();
  const form = useForm(EMPTY);
  const existing = useFetch(isEdit ? `/staff/${id}` : null);
  const isDoctor = existing.data?.employeeType === 'DOCTOR';

  useEffect(() => {
    if (existing.data) form.setValues(Object.fromEntries(Object.keys(EMPTY).map((k) => [k, existing.data[k] ?? ''])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existing.data]);

  const validate = (v) => {
    const e = {};
    if (!v.firstName.trim()) e.firstName = 'Required';
    if (!v.lastName.trim()) e.lastName = 'Required';
    if (!v.employeeType) e.employeeType = 'Select a type';
    return e;
  };

  const onSubmit = form.submit(
    async (values) => {
      const res = isEdit ? await api.put(`/staff/${id}`, values) : await api.post('/staff', values);
      toast.success(isEdit ? 'Employee updated.' : `Employee ${res.data.employeeNo} registered.`);
      navigate(`/staff/${res.data.id}`);
    },
    { validate }
  );

  if (isEdit && existing.loading) return <PageLoader />;
  if (isEdit && existing.error) return <div className="card"><ErrorState error={existing.error} onRetry={existing.reload} /></div>;

  return (
    <div>
      <PageHeader title={isEdit ? 'Edit employee' : 'Add employee'} subtitle={isEdit ? existing.data?.employeeNo : 'Doctors are added from the Doctors module.'} back />
      {isDoctor ? <Alert variant="info" className="mb-4">This employee is a doctor. Professional details (specialization, licence, fee) are edited from the Doctors module.</Alert> : null}
      <form onSubmit={onSubmit} noValidate>
        <FormError message={form.formError} />
        <div className="space-y-6">
          <Card title="Employment">
            <FormGrid cols={3}>
              <SelectField label="Employee type" required placeholder="Select type" options={isDoctor ? [{ value: 'DOCTOR', label: 'Doctor' }] : STAFF_TYPES} disabled={isDoctor} {...form.bind('employeeType')} />
              <TextField label="Job title" maxLength={100} {...form.bind('jobTitle')} />
              <DepartmentSelect placeholder="No department" {...form.bind('departmentId')} />
              <TextField label="Hire date" type="date" {...form.bind('hireDate')} />
            </FormGrid>
          </Card>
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
        </div>
        <FormActions>
          <Button variant="secondary" onClick={() => navigate(-1)}>Cancel</Button>
          <Button type="submit" loading={form.submitting}>{isEdit ? 'Save changes' : 'Add employee'}</Button>
        </FormActions>
      </form>
    </div>
  );
}
