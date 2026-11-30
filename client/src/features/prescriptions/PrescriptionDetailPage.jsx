import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2 as PackageCheck, Printer, XCircle } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useFetch } from '../../hooks/useFetch';
import { Alert, Button, Card, ConfirmDialog, DetailList, ErrorState, FormError, PageHeader, PageLoader, StatusBadge } from '../../components/ui';
import { ageFrom, doctorName, formatDateTime, fullName, humanize } from '../../utils/format';

export default function PrescriptionDetailPage() {
  const { id } = useParams();
  const { can, user } = useAuth();
  const toast = useToast();
  const { data: rx, loading, error, reload, setData } = useFetch(`/prescriptions/${id}`);
  const [quantities, setQuantities] = useState({});
  const [dispensing, setDispensing] = useState(false);
  const [dispenseError, setDispenseError] = useState(null);
  const [confirmCancel, setConfirmCancel] = useState(false);

  useEffect(() => {
    if (rx) {
      setQuantities(Object.fromEntries(rx.items.map((i) => {
        const remaining = i.quantity - i.quantityDispensed;
        return [i.id, String(Math.max(0, Math.min(remaining, Number(i.stockAvailable))))];
      })));
    }
  }, [rx]);

  if (loading && !rx) return <PageLoader />;
  if (error) return <div className="card"><ErrorState error={error} onRetry={reload} /></div>;
  if (!rx) return null;

  const canDispense = can('pharmacy.dispense') && ['PENDING', 'PARTIALLY_DISPENSED'].includes(rx.status);
  const canCancel = can('prescriptions.create') && rx.status === 'PENDING' && user.doctorId === rx.doctorId;

  const dispense = async () => {
    setDispenseError(null);
    const items = rx.items.map((i) => ({ prescriptionItemId: i.id, quantity: Number(quantities[i.id] || 0) })).filter((i) => i.quantity > 0);
    if (!items.length) {
      setDispenseError('Enter a quantity for at least one item.');
      return;
    }
    setDispensing(true);
    try {
      const res = await api.post(`/prescriptions/${id}/dispense`, { items });
      setData(res.data);
      toast.success(res.data.status === 'DISPENSED' ? 'Prescription fully dispensed.' : 'Items dispensed. Prescription is partially dispensed.');
    } catch (err) {
      setDispenseError(err.message);
    } finally {
      setDispensing(false);
    }
  };

  return (
    <div>
      <PageHeader
        back
        title={`Prescription ${rx.prescriptionNo}`}
        subtitle={<StatusBadge status={rx.status} />}
        actions={
          <>
            <Button variant="secondary" icon={Printer} onClick={() => window.print()}>Print</Button>
            {canCancel ? <Button variant="danger" icon={XCircle} onClick={() => setConfirmCancel(true)}>Cancel</Button> : null}
          </>
        }
      />

      {rx.patientAllergies ? <Alert variant="error" title="Patient allergies" className="mb-4">{rx.patientAllergies}</Alert> : null}

      <Card title="Prescription" className="mb-6">
        <DetailList
          cols={3}
          items={[
            ['Patient', <Link key="p" className="link" to={`/patients/${rx.patientId}`}>{fullName(rx.patientFirstName, rx.patientLastName)} ({rx.patientNo})</Link>],
            ['Age / gender', `${ageFrom(rx.patientDateOfBirth) ?? '—'} yrs · ${humanize(rx.patientGender)}`],
            ['Prescriber', `${doctorName(rx.doctorFirstName, rx.doctorLastName)} (${rx.licenseNo})`],
            ['Written', formatDateTime(rx.createdAt)],
            ['Last dispensed', rx.dispensedAt ? `${formatDateTime(rx.dispensedAt)}${rx.lastDispensedByName ? ` · ${rx.lastDispensedByName}` : ''}` : 'Not yet'],
            ['Medical record', rx.medicalRecordId && can('medical_records.view') ? <Link key="m" className="link" to={`/medical-records/${rx.medicalRecordId}`}>View record</Link> : rx.medicalRecordId ? `#${rx.medicalRecordId}` : null],
            ['Notes', rx.notes],
            rx.cancelReason ? ['Cancellation reason', rx.cancelReason] : null,
          ]}
        />
      </Card>

      <Card title={canDispense ? 'Dispense' : 'Items'} bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Medicine</th>
                <th>Directions</th>
                <th>Prescribed</th>
                <th>Dispensed</th>
                <th className="print:hidden">In stock</th>
                {canDispense ? <th className="print:hidden">Dispense now</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rx.items.map((i) => {
                const remaining = i.quantity - i.quantityDispensed;
                return (
                  <tr key={i.id}>
                    <td><span className="font-medium text-slate-900">{i.medicineName} {i.strength}</span><span className="block text-xs text-slate-500">{humanize(i.form)} · {i.medicineCode}</span></td>
                    <td>{i.dosage}, {i.frequency}{i.durationDays ? ` for ${i.durationDays} days` : ''}{i.instructions ? <span className="block text-xs text-slate-500">{i.instructions}</span> : null}</td>
                    <td>{i.quantity} {i.unit}</td>
                    <td>{i.quantityDispensed}{remaining > 0 && rx.status !== 'CANCELLED' ? <span className="block text-xs text-amber-700">{remaining} remaining</span> : null}</td>
                    <td className={`print:hidden ${Number(i.stockAvailable) < remaining ? 'font-medium text-red-600' : ''}`}>{i.stockAvailable}</td>
                    {canDispense ? (
                      <td className="print:hidden">
                        {remaining > 0 ? (
                          <input
                            type="number"
                            min="0"
                            max={remaining}
                            aria-label={`Quantity to dispense for ${i.medicineName}`}
                            className="input w-24"
                            value={quantities[i.id] ?? ''}
                            onChange={(e) => setQuantities((q) => ({ ...q, [i.id]: e.target.value }))}
                          />
                        ) : (
                          <span className="text-xs text-emerald-700">Complete</span>
                        )}
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {canDispense ? (
          <div className="border-t border-slate-100 p-4">
            <FormError message={dispenseError} />
            <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
              <p className="text-xs text-slate-500">Stock is taken from non-expired batches, earliest expiry first. Quantities above available stock are rejected and nothing is dispensed.</p>
              <Button icon={PackageCheck} onClick={dispense} loading={dispensing}>Dispense</Button>
            </div>
          </div>
        ) : null}
      </Card>

      <ConfirmDialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={async (reason) => {
          const res = await api.post(`/prescriptions/${id}/cancel`, { reason });
          setData(res.data);
          toast.success('Prescription cancelled.');
        }}
        title="Cancel prescription?"
        message="The pharmacy will no longer be able to dispense it."
        confirmLabel="Cancel prescription"
        requireReason
      />
    </div>
  );
}
