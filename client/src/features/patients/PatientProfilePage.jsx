import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CalendarDays, FileText, Pencil, Receipt } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useFetch } from '../../hooks/useFetch';
import { ActiveBadge, Alert, Button, Card, ConfirmDialog, DetailList, ErrorState, LinkButton, PageHeader, PageLoader, RemoteTable, StatusBadge, Tabs } from '../../components/ui';
import { ageFrom, doctorName, formatDate, formatDateTime, formatMoney, fullName, humanize } from '../../utils/format';
import NursingNotesPanel from '../medical-records/NursingNotesPanel';
import DocumentsPanel from './DocumentsPanel';

export default function PatientProfilePage() {
  const { id } = useParams();
  const { can } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [confirmStatus, setConfirmStatus] = useState(false);
  const { data: patient, loading, error, reload } = useFetch(`/patients/${id}`);

  if (loading && !patient) return <PageLoader />;
  if (error) return <div className="card"><ErrorState error={error} onRetry={reload} /></div>;
  if (!patient) return null;

  const tabs = [
    { key: 'overview', label: 'Overview' },
    can('appointments.view') && { key: 'appointments', label: 'Appointments' },
    can('medical_records.view') && { key: 'records', label: 'Medical records' },
    can('nursing_notes.view') && { key: 'nursing', label: 'Nursing notes' },
    can('lab.view') && { key: 'lab', label: 'Laboratory' },
    can('prescriptions.view') && { key: 'prescriptions', label: 'Prescriptions' },
    can('admissions.view') && { key: 'admissions', label: 'Admissions' },
    can('billing.view') && { key: 'billing', label: 'Billing' },
    can('patient_documents.view') && { key: 'documents', label: 'Documents' },
  ].filter(Boolean);
  const requested = searchParams.get('tab');
  const tab = tabs.some((t) => t.key === requested) ? requested : 'overview';
  const setTab = (key) => setSearchParams({ tab: key }, { replace: true });

  const toggleStatus = async () => {
    await api.patch(`/patients/${id}/status`, { isActive: !patient.isActive });
    toast.success(patient.isActive ? 'Patient archived.' : 'Patient reactivated.');
    reload();
  };

  const q = `patientId=${patient.id}`;
  const actions = (
    <>
      {can('appointments.manage') && patient.isActive ? <LinkButton to={`/appointments/new?${q}`} variant="secondary" icon={CalendarDays}>Book appointment</LinkButton> : null}
      {can('medical_records.create') ? <LinkButton to={`/medical-records/new?${q}`} variant="secondary" icon={FileText}>New record</LinkButton> : null}
      {can('billing.manage') ? <LinkButton to={`/billing/invoices/new?${q}`} variant="secondary" icon={Receipt}>New invoice</LinkButton> : null}
      {can('patients.update') ? <LinkButton to={`/patients/${id}/edit`} icon={Pencil}>Edit</LinkButton> : null}
    </>
  );

  return (
    <div>
      <PageHeader
        back="/patients"
        title={fullName(patient.firstName, patient.lastName)}
        subtitle={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono">{patient.patientNo}</span>·<span>{humanize(patient.gender)}</span>·<span>{ageFrom(patient.dateOfBirth)} years</span>·<ActiveBadge active={patient.isActive} />
          </span>
        }
        actions={actions}
      />

      {patient.allergies ? (
        <Alert variant="error" title="Allergies" className="mb-4">
          {patient.allergies}
        </Alert>
      ) : null}
      {!patient.isActive ? (
        <Alert variant="warning" className="mb-4">
          This patient record is archived. New appointments cannot be booked.
        </Alert>
      ) : null}

      <Tabs tabs={tabs} active={tab} onChange={setTab} />

      {tab === 'overview' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card title="Patient details" className="lg:col-span-2">
            <DetailList
              items={[
                ['Patient number', patient.patientNo],
                ['Date of birth', formatDate(patient.dateOfBirth)],
                ['NIC / ID', patient.nic],
                ['Blood group', patient.bloodGroup],
                ['Phone', patient.phone],
                ['Email', patient.email],
                ['Address', [patient.address, patient.city].filter(Boolean).join(', ')],
                ['Emergency contact', patient.emergencyContactName ? `${patient.emergencyContactName}${patient.emergencyContactRelation ? ` (${patient.emergencyContactRelation})` : ''} — ${patient.emergencyContactPhone || 'no phone'}` : null],
                ['Registered', `${formatDateTime(patient.createdAt)}${patient.createdByName ? ` by ${patient.createdByName}` : ''}`],
                ['Last updated', formatDateTime(patient.updatedAt)],
              ]}
            />
          </Card>
          <div className="space-y-6">
            <Card title="Summary">
              <DetailList
                cols={1}
                items={[
                  ['Total appointments', patient.summary.appointmentCount],
                  [
                    'Next appointment',
                    patient.summary.nextAppointment ? (
                      <Link className="link" to={`/appointments/${patient.summary.nextAppointment.id}`}>
                        {formatDateTime(patient.summary.nextAppointment.startAt)} with {doctorName(patient.summary.nextAppointment.doctorFirstName, patient.summary.nextAppointment.doctorLastName)}
                      </Link>
                    ) : (
                      'None scheduled'
                    ),
                  ],
                  [
                    'Current admission',
                    patient.summary.activeAdmission ? (
                      <Link className="link" to={`/admissions/${patient.summary.activeAdmission.id}`}>
                        {patient.summary.activeAdmission.wardName}
                        {patient.summary.activeAdmission.bedNumber ? `, bed ${patient.summary.activeAdmission.bedNumber}` : ''} (since {formatDate(patient.summary.activeAdmission.admittedAt)})
                      </Link>
                    ) : (
                      'Not admitted'
                    ),
                  ],
                ]}
              />
            </Card>
            <Card title="More actions">
              <div className="flex flex-col gap-2">
                {can('lab.request') ? <LinkButton to={`/laboratory/new?${q}`} variant="secondary">Request lab test</LinkButton> : null}
                {can('prescriptions.create') ? <LinkButton to={`/prescriptions/new?${q}`} variant="secondary">Write prescription</LinkButton> : null}
                {can('admissions.manage') && patient.isActive && !patient.summary.activeAdmission ? <LinkButton to={`/admissions/new?${q}`} variant="secondary">Admit patient</LinkButton> : null}
                {can('patients.update') ? (
                  <Button variant={patient.isActive ? 'danger' : 'success'} icon={patient.isActive ? AlertTriangle : undefined} onClick={() => setConfirmStatus(true)}>
                    {patient.isActive ? 'Archive patient' : 'Reactivate patient'}
                  </Button>
                ) : null}
              </div>
            </Card>
          </div>
        </div>
      ) : null}

      {tab === 'appointments' ? (
        <RemoteTable
          path="/appointments"
          filters={{ patientId: patient.id }}
          rowLink={(a) => `/appointments/${a.id}`}
          defaultSort={{ sortBy: 'startAt', sortDir: 'desc' }}
          emptyTitle="No appointments"
          columns={[
            { key: 'appointmentNo', header: 'No', render: (a) => <Link className="link font-mono text-xs" to={`/appointments/${a.id}`}>{a.appointmentNo}</Link> },
            { key: 'startAt', header: 'Date & time', sortKey: 'startAt', render: (a) => formatDateTime(a.startAt) },
            { key: 'doctor', header: 'Doctor', render: (a) => doctorName(a.doctorFirstName, a.doctorLastName) },
            { key: 'department', header: 'Department', render: (a) => a.departmentName },
            { key: 'reason', header: 'Reason', render: (a) => a.reason || '—' },
            { key: 'status', header: 'Status', render: (a) => <StatusBadge status={a.status} /> },
          ]}
        />
      ) : null}

      {tab === 'records' ? (
        <RemoteTable
          path="/medical-records"
          filters={{ patientId: patient.id }}
          rowLink={(r) => `/medical-records/${r.id}`}
          emptyTitle="No medical records"
          columns={[
            { key: 'visitDate', header: 'Visit date', sortKey: 'visitDate', render: (r) => <Link className="link" to={`/medical-records/${r.id}`}>{formatDate(r.visitDate)}</Link> },
            { key: 'diagnosis', header: 'Diagnosis', render: (r) => <span className="font-medium text-slate-900">{r.diagnosis}</span> },
            { key: 'doctor', header: 'Doctor', render: (r) => doctorName(r.doctorFirstName, r.doctorLastName) },
            { key: 'followUp', header: 'Follow-up', render: (r) => formatDate(r.followUpDate) },
          ]}
        />
      ) : null}

      {tab === 'nursing' ? <NursingNotesPanel patientId={patient.id} /> : null}

      {tab === 'lab' ? (
        <RemoteTable
          path="/lab/requests"
          filters={{ patientId: patient.id }}
          rowLink={(r) => `/laboratory/${r.id}`}
          emptyTitle="No laboratory requests"
          columns={[
            { key: 'requestNo', header: 'Request', render: (r) => <Link className="link font-mono text-xs" to={`/laboratory/${r.id}`}>{r.requestNo}</Link> },
            { key: 'createdAt', header: 'Requested', sortKey: 'createdAt', render: (r) => formatDateTime(r.createdAt) },
            { key: 'tests', header: 'Tests', render: (r) => r.testNames },
            { key: 'priority', header: 'Priority', render: (r) => <StatusBadge status={r.priority} /> },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
        />
      ) : null}

      {tab === 'prescriptions' ? (
        <RemoteTable
          path="/prescriptions"
          filters={{ patientId: patient.id }}
          rowLink={(r) => `/prescriptions/${r.id}`}
          emptyTitle="No prescriptions"
          columns={[
            { key: 'prescriptionNo', header: 'Prescription', render: (r) => <Link className="link font-mono text-xs" to={`/prescriptions/${r.id}`}>{r.prescriptionNo}</Link> },
            { key: 'createdAt', header: 'Date', sortKey: 'createdAt', render: (r) => formatDateTime(r.createdAt) },
            { key: 'doctor', header: 'Doctor', render: (r) => doctorName(r.doctorFirstName, r.doctorLastName) },
            { key: 'items', header: 'Items', render: (r) => r.itemCount },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
        />
      ) : null}

      {tab === 'admissions' ? (
        <RemoteTable
          path="/admissions"
          filters={{ patientId: patient.id }}
          rowLink={(r) => `/admissions/${r.id}`}
          emptyTitle="No admissions"
          columns={[
            { key: 'admissionNo', header: 'Admission', render: (r) => <Link className="link font-mono text-xs" to={`/admissions/${r.id}`}>{r.admissionNo}</Link> },
            { key: 'admittedAt', header: 'Admitted', sortKey: 'admittedAt', render: (r) => formatDateTime(r.admittedAt) },
            { key: 'ward', header: 'Ward / bed', render: (r) => `${r.wardName}${r.bedNumber ? ` / ${r.bedNumber}` : ''}` },
            { key: 'dischargedAt', header: 'Discharged', render: (r) => formatDateTime(r.dischargedAt) },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
        />
      ) : null}

      {tab === 'billing' ? (
        <RemoteTable
          path="/billing/invoices"
          filters={{ patientId: patient.id }}
          rowLink={(r) => `/billing/invoices/${r.id}`}
          emptyTitle="No invoices"
          columns={[
            { key: 'invoiceNo', header: 'Invoice', render: (r) => <Link className="link font-mono text-xs" to={`/billing/invoices/${r.id}`}>{r.invoiceNo}</Link> },
            { key: 'issuedAt', header: 'Issued', sortKey: 'issuedAt', render: (r) => formatDate(r.issuedAt) },
            { key: 'total', header: 'Total', render: (r) => formatMoney(r.total) },
            { key: 'balance', header: 'Balance', render: (r) => formatMoney(r.status === 'CANCELLED' ? 0 : r.balance) },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
        />
      ) : null}

      {tab === 'documents' ? <DocumentsPanel patientId={patient.id} /> : null}

      <ConfirmDialog
        open={confirmStatus}
        onClose={() => setConfirmStatus(false)}
        onConfirm={toggleStatus}
        title={patient.isActive ? 'Archive this patient?' : 'Reactivate this patient?'}
        message={patient.isActive ? 'Archived patients keep all their history but cannot be booked for new appointments.' : 'The patient will become available for new appointments again.'}
        confirmLabel={patient.isActive ? 'Archive' : 'Reactivate'}
        variant={patient.isActive ? 'danger' : 'primary'}
      />
    </div>
  );
}
