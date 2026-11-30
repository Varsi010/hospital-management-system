import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ClipboardList, FlaskConical as TestTube, Printer, XCircle } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useConfig } from '../../context/ConfigContext';
import { useToast } from '../../context/ToastContext';
import { useFetch } from '../../hooks/useFetch';
import { Alert, Badge, Button, Card, ConfirmDialog, DetailList, ErrorState, FormError, PageHeader, PageLoader, StatusBadge } from '../../components/ui';
import { ageFrom, doctorName, formatDateTime, fullName, humanize } from '../../utils/format';

/** Lab request detail: sample collection, result entry/correction and printable report. */
export default function LabRequestDetailPage() {
  const { id } = useParams();
  const { can } = useAuth();
  const config = useConfig();
  const toast = useToast();
  const { data: r, loading, error, reload, setData } = useFetch(`/lab/requests/${id}`);
  const [confirm, setConfirm] = useState(null);
  const [editing, setEditing] = useState(false);
  const [results, setResults] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);

  useEffect(() => {
    if (r) {
      setResults(
        Object.fromEntries(
          r.items.map((i) => [
            i.id,
            {
              resultValue: i.resultValue || '',
              resultUnit: i.resultUnit || i.defaultUnit || '',
              referenceRange: i.referenceRange || i.defaultReferenceRange || '',
              resultNotes: i.resultNotes || '',
              isAbnormal: Boolean(i.isAbnormal),
            },
          ])
        )
      );
    }
  }, [r]);

  if (loading && !r) return <PageLoader />;
  if (error) return <div className="card"><ErrorState error={error} onRetry={reload} /></div>;
  if (!r) return null;

  const process = can('lab.process');
  const canEnter = process && ['SAMPLE_COLLECTED', 'IN_PROGRESS', 'COMPLETED'].includes(r.status);
  const setValue = (itemId, key, value) => setResults((prev) => ({ ...prev, [itemId]: { ...prev[itemId], [key]: value } }));

  const saveResults = async () => {
    setSaveError(null);
    const items = Object.entries(results)
      .filter(([, v]) => v.resultValue.trim())
      .map(([itemId, v]) => ({ itemId: Number(itemId), ...v }));
    if (!items.length) {
      setSaveError('Enter at least one result value.');
      return;
    }
    setSaving(true);
    try {
      const res = await api.put(`/lab/requests/${id}/results`, { items });
      setData(res.data);
      setEditing(false);
      toast.success(res.data.status === 'COMPLETED' ? 'Results saved. Request completed.' : 'Results saved.');
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const dialogs = {
    collect: { title: 'Record sample collection?', message: 'Confirm the sample has been collected for this request.', label: 'Sample collected', variant: 'primary', fn: async () => { const res = await api.post(`/lab/requests/${id}/collect-sample`, {}); setData(res.data); toast.success('Sample collection recorded.'); } },
    cancel: { title: 'Cancel lab request?', message: 'Cancelled requests cannot be processed or billed.', label: 'Cancel request', requireReason: true, fn: async (reason) => { const res = await api.post(`/lab/requests/${id}/cancel`, { reason }); setData(res.data); toast.success('Request cancelled.'); } },
  };
  const current = confirm ? dialogs[confirm] : null;

  return (
    <div>
      <PageHeader
        back
        title={`Lab request ${r.requestNo}`}
        subtitle={<span className="flex items-center gap-2"><StatusBadge status={r.status} /> <StatusBadge status={r.priority} /></span>}
        actions={
          <>
            {process && r.status === 'REQUESTED' ? <Button icon={TestTube} onClick={() => setConfirm('collect')}>Collect sample</Button> : null}
            {canEnter && !editing ? <Button icon={ClipboardList} onClick={() => setEditing(true)}>{r.status === 'COMPLETED' ? 'Correct results' : 'Enter results'}</Button> : null}
            {(can('lab.request') || process) && ['REQUESTED', 'SAMPLE_COLLECTED'].includes(r.status) ? <Button variant="danger" icon={XCircle} onClick={() => setConfirm('cancel')}>Cancel</Button> : null}
            {r.status === 'COMPLETED' ? <Button variant="secondary" icon={Printer} onClick={() => window.print()}>Print report</Button> : null}
          </>
        }
      />

      <div className="card space-y-6 p-6 print:border-0 print:p-0">
        <div className="hidden justify-between border-b border-slate-200 pb-4 print:flex">
          <div>
            <p className="text-lg font-semibold">{config.hospitalName}</p>
            <p className="text-sm text-slate-500">{[config.hospitalAddress, config.hospitalPhone].filter(Boolean).join(' · ')}</p>
          </div>
          <p className="font-semibold uppercase tracking-wide text-slate-700">Laboratory Report</p>
        </div>
        <DetailList
          cols={3}
          items={[
            ['Patient', <Link key="p" className="link" to={`/patients/${r.patientId}`}>{fullName(r.patientFirstName, r.patientLastName)}</Link>],
            ['Patient no', r.patientNo],
            ['Age / gender', `${ageFrom(r.patientDateOfBirth) ?? '—'} yrs · ${humanize(r.patientGender)}`],
            ['Requesting doctor', doctorName(r.doctorFirstName, r.doctorLastName)],
            ['Requested', `${formatDateTime(r.createdAt)}${r.requestedByName ? ` · ${r.requestedByName}` : ''}`],
            ['Sample collected', r.sampleCollectedAt ? `${formatDateTime(r.sampleCollectedAt)} · ${r.sampleCollectedByName || ''}` : 'Not yet'],
            ['Completed', formatDateTime(r.completedAt)],
            ['Clinical notes', r.clinicalNotes],
            r.cancelReason ? ['Cancellation reason', r.cancelReason] : null,
          ]}
        />

        {editing ? (
          <Card title="Enter results" bodyClassName="p-4 space-y-4">
            <FormError message={saveError} />
            {r.items.map((i) => (
              <fieldset key={i.id} className="rounded-lg border border-slate-200 p-3">
                <legend className="px-1 text-sm font-semibold text-slate-800">{i.testName} <span className="font-mono text-xs text-slate-500">{i.testCode}</span></legend>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="label" htmlFor={`rv-${i.id}`}>Result</label>
                    <input id={`rv-${i.id}`} className="input" value={results[i.id]?.resultValue || ''} onChange={(e) => setValue(i.id, 'resultValue', e.target.value)} maxLength={255} />
                  </div>
                  <div>
                    <label className="label" htmlFor={`ru-${i.id}`}>Unit</label>
                    <input id={`ru-${i.id}`} className="input" value={results[i.id]?.resultUnit || ''} onChange={(e) => setValue(i.id, 'resultUnit', e.target.value)} maxLength={30} />
                  </div>
                  <div>
                    <label className="label" htmlFor={`rr-${i.id}`}>Reference range</label>
                    <input id={`rr-${i.id}`} className="input" value={results[i.id]?.referenceRange || ''} onChange={(e) => setValue(i.id, 'referenceRange', e.target.value)} maxLength={120} />
                  </div>
                  <label className="flex items-center gap-2 text-sm sm:pt-6">
                    <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-red-600" checked={Boolean(results[i.id]?.isAbnormal)} onChange={(e) => setValue(i.id, 'isAbnormal', e.target.checked)} />
                    Flag as abnormal
                  </label>
                  <div className="sm:col-span-2 lg:col-span-4">
                    <label className="label" htmlFor={`rn-${i.id}`}>Notes</label>
                    <input id={`rn-${i.id}`} className="input" value={results[i.id]?.resultNotes || ''} onChange={(e) => setValue(i.id, 'resultNotes', e.target.value)} maxLength={500} />
                  </div>
                </div>
              </fieldset>
            ))}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setEditing(false)}>Cancel</Button>
              <Button onClick={saveResults} loading={saving}>Save results</Button>
            </div>
          </Card>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Test</th>
                  <th>Result</th>
                  <th>Reference range</th>
                  <th>Notes</th>
                  <th className="print:hidden">Entered by</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {r.items.map((i) => (
                  <tr key={i.id}>
                    <td><span className="font-medium text-slate-900">{i.testName}</span><span className="block text-xs text-slate-500">{i.sampleType}</span></td>
                    <td>
                      {i.status === 'COMPLETED' ? (
                        <span className={i.isAbnormal ? 'font-semibold text-red-700' : 'text-slate-900'}>
                          {i.resultValue} {i.resultUnit}
                          {i.isAbnormal ? <Badge tone="red" className="ml-2">Abnormal</Badge> : null}
                        </span>
                      ) : (
                        <StatusBadge status="PENDING" />
                      )}
                    </td>
                    <td>{i.referenceRange || i.defaultReferenceRange || '—'}</td>
                    <td>{i.resultNotes || '—'}</td>
                    <td className="text-xs text-slate-500 print:hidden">
                      {i.resultEnteredByName ? `${i.resultEnteredByName}, ${formatDateTime(i.resultEnteredAt)}` : '—'}
                      {i.resultUpdatedByName ? <span className="block">Corrected by {i.resultUpdatedByName}, {formatDateTime(i.resultUpdatedAt)}</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {r.status === 'REQUESTED' && process ? <Alert variant="info">Record sample collection before entering results.</Alert> : null}
        <p className="hidden text-xs text-slate-500 print:block">Academic demonstration report — fictional data, not valid for clinical use.</p>
      </div>

      <ConfirmDialog
        open={Boolean(current)}
        onClose={() => setConfirm(null)}
        onConfirm={(reason) => current.fn(reason)}
        title={current?.title}
        message={current?.message}
        confirmLabel={current?.label}
        variant={current?.variant || 'danger'}
        requireReason={current?.requireReason}
      />
    </div>
  );
}
