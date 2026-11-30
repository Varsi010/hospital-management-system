import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { RefreshCw as ArrowRightLeft, LogOut, Receipt } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useFetch } from '../../hooks/useFetch';
import { useForm } from '../../hooks/useForm';
import { Alert, Button, Card, DetailList, DoctorSelect, ErrorState, FormError, FormGrid, LinkButton, Modal, PageHeader, PageLoader, SelectField, StatusBadge, TextAreaField, TextField } from '../../components/ui';
import { ageFrom, doctorName, formatDateTime, formatMoney, fullName, humanize, toInputDateTime } from '../../utils/format';
import NursingNotesPanel from '../medical-records/NursingNotesPanel';

export default function AdmissionDetailPage() {
  const { id } = useParams();
  const { can } = useAuth();
  const toast = useToast();
  const { data: a, loading, error, reload, setData } = useFetch(`/admissions/${id}`);
  const wards = useFetch(can('admissions.manage') ? '/admissions/wards' : null);
  const [modal, setModal] = useState(null); // 'transfer' | 'discharge'
  const transfer = useForm({ doctorId: '', wardId: '', bedNumber: '', reason: '' });
  const discharge = useForm({ dischargedAt: '', dischargeSummary: '' });

  if (loading && !a) return <PageLoader />;
  if (error) return <div className="card"><ErrorState error={error} onRetry={reload} /></div>;
  if (!a) return null;

  const admitted = a.status === 'ADMITTED';
  const openTransfer = () => {
    transfer.reset({ doctorId: a.doctorId, wardId: a.wardId, bedNumber: a.bedNumber || '', reason: a.reason });
    setModal('transfer');
  };
  const openDischarge = () => {
    discharge.reset({ dischargedAt: toInputDateTime(new Date()), dischargeSummary: '' });
    setModal('discharge');
  };

  const submitTransfer = transfer.submit(async (values) => {
    const res = await api.put(`/admissions/${id}`, values);
    setData(res.data);
    setModal(null);
    toast.success('Admission updated.');
  });

  const submitDischarge = discharge.submit(
    async (values) => {
      const res = await api.post(`/admissions/${id}/discharge`, values);
      setData(res.data);
      setModal(null);
      toast.success('Patient discharged.');
    },
    { validate: (v) => (v.dischargeSummary.trim() ? {} : { dischargeSummary: 'Discharge summary is required' }) }
  );

  const wardOptions = (wards.data || []).filter((w) => w.isActive).map((w) => ({ value: w.id, label: `${w.name} (${w.available} free)`, disabled: w.available === 0 && w.id !== a.wardId }));

  return (
    <div>
      <PageHeader
        back
        title={`Admission ${a.admissionNo}`}
        subtitle={<span className="flex items-center gap-2">{fullName(a.patientFirstName, a.patientLastName)} <StatusBadge status={a.status} /></span>}
        actions={
          <>
            {can('admissions.manage') && admitted ? <Button variant="secondary" icon={ArrowRightLeft} onClick={openTransfer}>Transfer / update</Button> : null}
            {can('admissions.manage') && admitted ? <Button icon={LogOut} onClick={openDischarge}>Discharge</Button> : null}
            {can('billing.manage') && !admitted && !a.invoice ? <LinkButton to={`/billing/invoices/new?patientId=${a.patientId}&admissionId=${a.id}`} variant="secondary" icon={Receipt}>Bill admission</LinkButton> : null}
          </>
        }
      />
      {a.invoice ? (
        <Alert variant="info" className="mb-4">
          Ward charges billed on invoice{' '}
          {can('billing.view') ? <Link className="link" to={`/billing/invoices/${a.invoice.id}`}>{a.invoice.invoiceNo}</Link> : a.invoice.invoiceNo} ({humanize(a.invoice.status)}).
        </Alert>
      ) : null}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card title="Admission details" className="lg:col-span-2">
          <DetailList
            items={[
              ['Patient', <Link key="p" className="link" to={`/patients/${a.patientId}`}>{fullName(a.patientFirstName, a.patientLastName)} ({a.patientNo})</Link>],
              ['Age / gender', `${ageFrom(a.patientDateOfBirth) ?? '—'} yrs · ${humanize(a.patientGender)}`],
              ['Ward', `${a.wardName} (${humanize(a.wardType)})`],
              ['Bed', a.bedNumber],
              ['Attending doctor', doctorName(a.doctorFirstName, a.doctorLastName)],
              ['Reason', a.reason],
              ['Admitted', formatDateTime(a.admittedAt)],
              ['Discharged', formatDateTime(a.dischargedAt)],
              ['Length of stay', `${a.lengthOfStayDays} day(s)`],
              ['Ward charges (estimate)', formatMoney(Number(a.dailyRate) * a.lengthOfStayDays)],
              a.dischargedByName ? ['Discharged by', a.dischargedByName] : null,
            ]}
          />
          {a.dischargeSummary ? (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Discharge summary</h3>
              <p className="mt-1 whitespace-pre-line text-sm text-slate-800">{a.dischargeSummary}</p>
            </div>
          ) : null}
        </Card>
        <Card title="Related">
          <div className="flex flex-col gap-2">
            {can('medical_records.create') ? <LinkButton to={`/medical-records/new?patientId=${a.patientId}&admissionId=${a.id}`} variant="secondary">Write medical record</LinkButton> : null}
            {can('lab.request') ? <LinkButton to={`/laboratory/new?patientId=${a.patientId}`} variant="secondary">Request lab test</LinkButton> : null}
            {can('prescriptions.create') ? <LinkButton to={`/prescriptions/new?patientId=${a.patientId}`} variant="secondary">Write prescription</LinkButton> : null}
            <LinkButton to={`/patients/${a.patientId}`} variant="ghost">Open patient profile</LinkButton>
          </div>
        </Card>
      </div>

      {can('nursing_notes.view') ? (
        <div className="mt-6">
          <NursingNotesPanel patientId={a.patientId} admissionId={a.id} />
        </div>
      ) : null}

      <Modal
        open={modal === 'transfer'}
        onClose={() => setModal(null)}
        title="Transfer / update admission"
        size="lg"
        footer={<><Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button><Button type="submit" form="transfer-form" loading={transfer.submitting}>Save</Button></>}
      >
        <form id="transfer-form" onSubmit={submitTransfer} noValidate>
          <FormError message={transfer.formError} />
          <FormGrid>
            <DoctorSelect label="Attending doctor" required {...transfer.bind('doctorId')} />
            <SelectField label="Ward" required options={wardOptions} {...transfer.bind('wardId')} />
            <TextField label="Bed number" maxLength={20} {...transfer.bind('bedNumber')} />
            <TextField label="Reason" required maxLength={255} {...transfer.bind('reason')} />
          </FormGrid>
        </form>
      </Modal>

      <Modal
        open={modal === 'discharge'}
        onClose={() => setModal(null)}
        title="Discharge patient"
        size="lg"
        footer={<><Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button><Button type="submit" form="discharge-form" loading={discharge.submitting}>Confirm discharge</Button></>}
      >
        <form id="discharge-form" onSubmit={submitDischarge} noValidate className="space-y-4">
          <FormError message={discharge.formError} />
          <TextField label="Discharge date & time" type="datetime-local" {...discharge.bind('dischargedAt')} />
          <TextAreaField label="Discharge summary" required rows={5} maxLength={5000} {...discharge.bind('dischargeSummary')} />
          <p className="text-xs text-slate-500">After discharge, ward charges become available to bill from the Billing module.</p>
        </form>
      </Modal>
    </div>
  );
}
