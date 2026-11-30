import { useParams } from 'react-router-dom';
import { Printer } from 'lucide-react';
import { useFetch } from '../../hooks/useFetch';
import { Button, ErrorState, LinkButton, PageHeader, PageLoader } from '../../components/ui';
import { formatDateTime, formatMoney, fullName, humanize, fromCents, toCents } from '../../utils/format';

/** Printable payment receipt (use the browser's "Save as PDF" to download). */
export default function ReceiptPage() {
  const { id } = useParams();
  const { data: p, loading, error, reload } = useFetch(`/billing/payments/${id}`);

  if (loading && !p) return <PageLoader />;
  if (error) return <div className="card"><ErrorState error={error} onRetry={reload} /></div>;
  if (!p) return null;

  const balance = fromCents(toCents(p.invoiceTotal) - toCents(p.invoiceAmountPaid));

  return (
    <div>
      <PageHeader
        back
        title={`Receipt ${p.receiptNo}`}
        actions={
          <>
            <LinkButton to={`/billing/invoices/${p.invoiceId}`} variant="secondary">View invoice</LinkButton>
            <Button icon={Printer} onClick={() => window.print()}>Print / PDF</Button>
          </>
        }
      />
      <div className="card mx-auto max-w-lg p-6 print:max-w-none print:border-0">
        <div className="border-b border-dashed border-slate-300 pb-4 text-center">
          <p className="text-lg font-semibold">{p.hospital.name}</p>
          <p className="text-xs text-slate-500">{[p.hospital.address, p.hospital.phone].filter(Boolean).join(' · ')}</p>
          <p className="mt-3 text-sm font-semibold uppercase tracking-widest text-slate-700">Payment Receipt</p>
        </div>
        <dl className="space-y-2 py-4 text-sm">
          {[
            ['Receipt no', <span key="r" className="font-mono">{p.receiptNo}</span>],
            ['Date', formatDateTime(p.paidAt)],
            ['Received from', `${fullName(p.patientFirstName, p.patientLastName)} (${p.patientNo})`],
            ['Invoice', p.invoiceNo],
            ['Payment method', humanize(p.method)],
            p.transactionRef ? ['Reference', p.transactionRef] : null,
            ['Received by', p.receivedByName || '—'],
          ]
            .filter(Boolean)
            .map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4">
                <dt className="text-slate-500">{label}</dt>
                <dd className="text-right text-slate-900">{value}</dd>
              </div>
            ))}
        </dl>
        <div className="flex items-center justify-between border-y border-dashed border-slate-300 py-3">
          <span className="font-semibold">Amount paid</span>
          <span className="text-xl font-bold">{formatMoney(p.amount)}</span>
        </div>
        <p className="mt-3 text-right text-xs text-slate-500">Invoice balance after all payments: {formatMoney(balance)}</p>
        <p className="mt-6 text-center text-xs text-slate-400">Thank you. Academic demonstration receipt — fictional data.</p>
      </div>
    </div>
  );
}
