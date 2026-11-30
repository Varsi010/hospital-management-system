import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../services/api';
import { useForm } from '../../hooks/useForm';
import { useFetch } from '../../hooks/useFetch';
import { useToast } from '../../context/ToastContext';
import { Alert, Button, Card, ErrorState, FormActions, FormError, FormGrid, PageHeader, PageLoader, SelectField, TextAreaField, TextField } from '../../components/ui';
import { formatDate, fullName, todayStr } from '../../utils/format';

const EMPTY = {
  firstName: '',
  lastName: '',
  gender: '',
  dateOfBirth: '',
  nic: '',
  phone: '',
  email: '',
  address: '',
  city: '',
  bloodGroup: '',
  allergies: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  emergencyContactRelation: '',
};

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((b) => ({ value: b, label: b }));

export default function PatientFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();
  const form = useForm(EMPTY);
  const [duplicates, setDuplicates] = useState(null);
  const existing = useFetch(isEdit ? `/patients/${id}` : null);

  useEffect(() => {
    if (existing.data) {
      const p = existing.data;
      form.setValues(Object.fromEntries(Object.keys(EMPTY).map((k) => [k, p[k] ?? ''])));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existing.data]);

  const validate = (v) => {
    const e = {};
    if (!v.firstName.trim()) e.firstName = 'First name is required';
    if (!v.lastName.trim()) e.lastName = 'Last name is required';
    if (!v.gender) e.gender = 'Select a gender';
    if (!v.dateOfBirth) e.dateOfBirth = 'Date of birth is required';
    else if (v.dateOfBirth > todayStr()) e.dateOfBirth = 'Date of birth cannot be in the future';
    if (!v.phone.trim()) e.phone = 'Phone number is required';
    if (v.email && !/^\S+@\S+\.\S+$/.test(v.email)) e.email = 'Enter a valid email address';
    return e;
  };

  const save = async (values, allowPossibleDuplicate = false) => {
    const body = { ...values, allowPossibleDuplicate };
    const res = isEdit ? await api.put(`/patients/${id}`, body) : await api.post('/patients', body);
    toast.success(isEdit ? 'Patient details updated.' : `Patient registered as ${res.data.patientNo}.`);
    navigate(`/patients/${res.data.id}`);
  };

  const onSubmit = form.submit((values) => save(values), {
    validate,
    onError: (err) => {
      if (err.code === 'POSSIBLE_DUPLICATE') {
        setDuplicates(err.details?.matches || []);
        return true;
      }
      return false;
    },
  });

  const confirmDuplicate = form.submit((values) => save(values, true));

  if (isEdit && existing.loading) return <PageLoader />;
  if (isEdit && existing.error) return <div className="card"><ErrorState error={existing.error} onRetry={existing.reload} /></div>;

  return (
    <div>
      <PageHeader title={isEdit ? 'Edit patient' : 'Register patient'} subtitle={isEdit ? existing.data?.patientNo : 'A unique patient number is generated automatically.'} back />
      <form onSubmit={onSubmit} noValidate>
        <FormError message={form.formError} />
        {duplicates ? (
          <Alert variant="warning" title="Possible duplicate patient" className="mb-4">
            <p>A patient with the same name and date of birth already exists:</p>
            <ul className="my-2 list-disc pl-5">
              {duplicates.map((d) => (
                <li key={d.id}>
                  <Link to={`/patients/${d.id}`} className="link">
                    {d.patientNo}
                  </Link>{' '}
                  — {fullName(d.firstName, d.lastName)}, born {formatDate(d.dateOfBirth)}, {d.phone}
                </li>
              ))}
            </ul>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => setDuplicates(null)}>
                Review details
              </Button>
              <Button size="sm" onClick={confirmDuplicate} loading={form.submitting}>
                This is a different person — save anyway
              </Button>
            </div>
          </Alert>
        ) : null}

        <div className="space-y-6">
          <Card title="Personal details">
            <FormGrid cols={3}>
              <TextField label="First name" required maxLength={80} {...form.bind('firstName')} />
              <TextField label="Last name" required maxLength={80} {...form.bind('lastName')} />
              <SelectField label="Gender" required placeholder="Select" options={[{ value: 'FEMALE', label: 'Female' }, { value: 'MALE', label: 'Male' }, { value: 'OTHER', label: 'Other' }]} {...form.bind('gender')} />
              <TextField label="Date of birth" type="date" required max={todayStr()} {...form.bind('dateOfBirth')} />
              <TextField label="NIC / ID number" maxLength={20} hint="Optional; must be unique" {...form.bind('nic')} />
              <SelectField label="Blood group" placeholder="Unknown" options={BLOOD_GROUPS} {...form.bind('bloodGroup')} />
            </FormGrid>
          </Card>

          <Card title="Contact details">
            <FormGrid cols={3}>
              <TextField label="Phone" type="tel" required maxLength={20} {...form.bind('phone')} />
              <TextField label="Email" type="email" maxLength={150} {...form.bind('email')} />
              <TextField label="City" maxLength={80} {...form.bind('city')} />
              <TextField label="Address" maxLength={255} className="sm:col-span-2 lg:col-span-3" {...form.bind('address')} />
            </FormGrid>
          </Card>

          <Card title="Medical alerts & emergency contact">
            <FormGrid cols={3}>
              <TextAreaField label="Known allergies" rows={2} maxLength={2000} className="sm:col-span-2 lg:col-span-3" hint="e.g. Penicillin. Leave blank if none known." {...form.bind('allergies')} />
              <TextField label="Emergency contact name" maxLength={150} {...form.bind('emergencyContactName')} />
              <TextField label="Emergency contact phone" type="tel" maxLength={20} {...form.bind('emergencyContactPhone')} />
              <TextField label="Relationship" maxLength={50} {...form.bind('emergencyContactRelation')} />
            </FormGrid>
          </Card>
        </div>

        <FormActions>
          <Button variant="secondary" onClick={() => navigate(-1)}>
            Cancel
          </Button>
          <Button type="submit" loading={form.submitting}>
            {isEdit ? 'Save changes' : 'Register patient'}
          </Button>
        </FormActions>
      </form>
    </div>
  );
}
