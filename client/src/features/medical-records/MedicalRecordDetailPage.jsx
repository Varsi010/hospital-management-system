import { Link, useParams } from 'react-router-dom';
import { FlaskConical, Pencil, Pill, Printer } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useConfig } from '../../context/ConfigContext';
import { useFetch } from '../../hooks/useFetch';
import { Alert, Button, Card, DetailList, ErrorState, LinkButton, PageHeader, PageLoader, StatusBadge } from '../../components/ui';
import { ageFrom, doctorName, formatDate, formatDateTime, fullName, humanize } from '../../utils/format';

/** Medical record view, doubling as a printable medical report. */
export default function MedicalRecordDetailPage() {
  const { id } = useParams();
  const { can } = useAuth();
  const config = useConfig();
  const { data: r, loading, error, reload } = useFetch(`/medical-records/${id}`);

  if (loading && !r) return <PageLoader />;
  if (error) return <div className="card"><ErrorState error={error} onRetry={reload} /></div>;
  if (!r) return null;

  const q = `patientId=${r.patientId}&medicalRecordId=${r.id}`;

  return (
    <div>
      <PageHeader
        back
        title="Medical record"
        subtitle={`${fullName(r.patientFirstName, r.patientLastName)} · ${formatDate(r.visitDate)}`}
        actions={
          <>
            {can('prescriptions.create') && r.canEdit ? <LinkButton to={`/prescriptions/new?${q}`} variant="secondary" icon={Pill}>Prescribe</LinkButton> : null}
            {can('lab.request') ? <LinkButton to={`/laboratory/new?${q}`} variant="secondary" icon={FlaskConical}>Request lab test</LinkButton> : null}
            <Button variant="secondary" icon={Printer} onClick={() => window.print()}>Print report</Button>
            {r.canEdit ? <LinkButton to={`/medical-records/${r.id}/edit`} icon={Pencil}>Edit</LinkButton> : null}
          </>
        }
      />

      <div className="card space-y-6 p-6 print:border-0 print:p-0">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-200 pb-4 sm:flex-row">
          <div>
            <p className="text-lg font-semibold">{config.hospitalName}</p>
            <p className="text-sm text-slate-500">{[config.hospitalAddress, config.hospitalPhone].filter(Boolean).join(' · ')}</p>
          </div>
          <div className="text-sm sm:text-right">
            <p className="font-semibold uppercase tracking-wide text-slate-700">Medical Report</p>
            <p className="text-slate-500">Record #{r.id} · Visit {formatDate(r.visitDate)}</p>
          </div>
        </div>

        <DetailList
          cols={3}
          items={[
            ['Patient', <Link key="p" className="link" to={`/patients/${r.patientId}`}>{fullName(r.patientFirstName, r.patientLastName)}</Link>],
            ['Patient no', r.patientNo],
            ['Age / gender', `${ageFrom(r.patientDateOfBirth) ?? '—'} yrs · ${humanize(r.patientGender)}`],
            ['Blood group', r.patientBloodGroup],
            ['Doctor', `${doctorName(r.doctorFirstName, r.doctorLastName)} (${r.specialization})`],
            ['Department', r.departmentName],
            ['Appointment', r.appointmentNo ? <Link key="a" className="link" to={`/appointments/${r.appointmentId}`}>{r.appointmentNo}</Link> : null],
            ['Admission', r.admissionNo ? <Link key="ad" className="link" to={`/admissions/${r.admissionId}`}>{r.admissionNo}</Link> : null],
            ['Follow-up', formatDate(r.followUpDate)],
          ]}
        />

        {r.patientAllergies ? <Alert variant="error" title="Allergies">{r.patientAllergies}</Alert> : null}

        <div className="space-y-4">
          <Section title="Chief complaint">{r.chiefComplaint}</Section>
          <Section title="Diagnosis"><span className="font-medium text-slate-900">{r.diagnosis}</span></Section>
          <Section title="Treatment / plan">{r.treatment}</Section>
          <Section title="Clinical notes">{r.clinicalNotes}</Section>
        </div>

        {r.prescriptions?.length ? (
          <div>
            <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Prescriptions</h3>
            {r.prescriptions.map((p) => (
              <div key={p.id} className="mb-3 rounded-lg border border-slate-200 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <Link className="link font-mono text-sm" to={`/prescriptions/${p.id}`}>{p.prescriptionNo}</Link>
                  <StatusBadge status={p.status} />
                </div>
                <ul className="space-y-1 text-sm">
                  {p.items?.map((i) => (
                    <li key={i.id}>
                      <span className="font-medium">{i.medicineName} {i.strength}</span> — {i.dosage}, {i.frequency}
                      {i.durationDays ? ` for ${i.durationDays} days` : ''} (qty {i.quantity}){i.instructions ? ` · ${i.instructions}` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : null}

        {r.labRequests?.length ? (
          <div>
            <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Laboratory requests</h3>
            <ul className="space-y-1 text-sm">
              {r.labRequests.map((l) => (
                <li key={l.id} className="flex items-center gap-3">
                  <Link className="link font-mono" to={`/laboratory/${l.id}`}>{l.requestNo}</Link>
                  <StatusBadge status={l.status} />
                  <span className="text-slate-500">{formatDateTime(l.createdAt)}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="border-t border-slate-200 pt-4 text-xs text-slate-500">
          Created {formatDateTime(r.createdAt)} · Last updated {formatDateTime(r.updatedAt)}
          {r.updatedByName ? ` by ${r.updatedByName}` : ''} · Licence {r.licenseNo}
          <p className="mt-1">Academic demonstration document — fictional data, not valid for clinical use.</p>
        </div>
      </div>
      <Card className="mt-6 print:hidden" title="Note">
        <p className="text-sm text-slate-600">Records can only be edited by the authoring doctor. All changes are recorded in the audit log.</p>
      </Card>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
      <div className="mt-1 whitespace-pre-line text-sm text-slate-800">{children || '—'}</div>
    </div>
  );
}
