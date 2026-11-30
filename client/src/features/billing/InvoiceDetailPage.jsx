import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Printer, Wallet, XCircle } from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useFetch } from '../../hooks/useFetch';
import { useForm } from '../../hooks/useForm';
import { Alert, Button, ConfirmDialog, ErrorState, FormError, FormGrid, Modal, PageHeader, PageLoader, SelectField, StatusBadge, TextField } from '../../components/ui';
import { formatDate, formatDateTime, formatMoney, fullName, humanize, toCents, toInputDateTime } from '../../utils/format';

const METHODS = ['CASH', 'CARD', 'BANK_TRANSFER', 'ONLINE', 'CHEQUE', 'OTHER'].map((m) => ({ value: m, label: humanize(m) }));

/** Itemised invoice (printable) with payments and outstanding balance. */
export default function InvoiceDetailPage() {
  const { id } = useParams();
  const { can } = useAuth();
  const toast = useToast();
  const { data: inv, loading, error, reload, setData } = useFetch(`/billing/invoices/${id}`);
  const [payOpen, setPayOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const form = useForm({ amount: '', method: 'CASH', transactionRef: '', paidAt: '', notes: '' });

  if (loading && !inv) return <PageLoader />;
  if (error) return <div className="card"><ErrorState error={error} onRetry={reload} /></div>;
  if (!inv) return null;

  const balanceCents = toCents(inv.balance);
  const open = ['UNPAID', 'PARTIALLY_PAID'].includes(inv.status);

  const openPayment = () => {
    form.reset({ amount: inv.balance, method: 'CASH', transactionRef: '', paidAt: toInputDateTime(new Date()), notes: '' });
    setPayOpen(true);
  };

  const submitPayment = form.submit(
    async (values) => {
      const res = await api.post(`/billing/invoices/${id}/payments`, values);
      setData(res.data.invoice);
      setPayOpen(false);
      toast.success('Payment recorded.');
    },
    {
      validate: (v) => {
        const e = {};
        const cents = toCents(v.amount);
        if (!(cents > 0)) e.amount = 'Enter an amount greater than zero';
        else if (cents > balanceCents) e.amount = `Cannot exceed the balance (${formatMoney(inv.balance)})`;
        if (!['CASH', 'OTHER'].includes(v.method) && !v.transactionRef.trim()) e.transactionRef = 'Reference is required for this method';
        return e;
      },
    }
  );

  return (
    <div>
      <PageHeader
        back="/billing"
        title={`Invoice ${inv.invoiceNo}`}
        subtitle={<StatusBadge status={inv.status} />}
        actions={
          <>
            <Button variant="secondary" icon={Printer} onClick={() => window.print()}>Print / PDF</Button>
            {can('billing.manage') && inv.status !== 'CANCELLED' && toCents(inv.amountPaid) === 0 ? <Button variant="danger" icon={XCircle} onClick={() => setCancelOpen(true)}>Cancel invoice</Button> : null}
            {can('payments.record') && open ? <Button icon={Wallet} onClick={openPayment}>Record payment</Button> : null}
          </>
        }
      />

      {inv.status === 'CANCELLED' ? (
        <Alert variant="warning" className="mb-4">
          Cancelled {formatDateTime(inv.cancelledAt)}{inv.cancelledByName ? ` by ${inv.cancelledByName}` : ''}: {inv.cancelReason}. Linked charges can be billed again.
        </Alert>
      ) : null}

      <div className="card p-6 print:border-0 print:p-0">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 sm:flex-row">
          <div>
            <p className="text-lg font-semibold">{inv.hospital.name}</p>
            <p className="text-sm text-slate-500">{inv.hospital.address}</p>
            <p className="text-sm text-slate-500">{inv.hospital.phone}</p>
          </div>
          <div className="text-sm sm:text-right">
            <p className="text-xl font-semibold uppercase tracking-wide text-slate-800">Invoice</p>
            <p className="font-mono">{inv.invoiceNo}</p>
            <p className="text-slate-500">Issued {formatDate(inv.issuedAt)}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 py-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase text-slate-500">Bill to</p>
            <p className="font-medium text-slate-900">
              <Link to={`/patients/${inv.patientId}`} className="hover:underline">{fullName(inv.patientFirstName, inv.patientLastName)}</Link>
            </p>
            <p className="text-slate-600">{inv.patientNo}</p>
            {inv.patientAddress ? <p className="text-slate-600">{inv.patientAddress}</p> : null}
            {inv.patientPhone ? <p className="text-slate-600">{inv.patientPhone}</p> : null}
          </div>
          <div className="sm:text-right">
            {inv.admissionNo ? <p><span className="text-slate-500">Admission:</span> {inv.admissionNo}</p> : null}
            <p><span className="text-slate-500">Prepared by:</span> {inv.createdByName || '—'}</p>
            <p><span className="text-slate-500">Currency:</span> {inv.hospital.currencyCode}</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr><th>#</th><th>Description</th><th>Type</th><th className="text-right">Qty</th><th className="text-right">Unit price</th><th className="text-right">Amount</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {inv.items.map((i, idx) => (
                <tr key={i.id}>
                  <td>{idx + 1}</td>
                  <td>{i.description}</td>
                  <td>{humanize(i.itemType)}</td>
                  <td className="text-right">{i.quantity}</td>
                  <td className="text-right">{formatMoney(i.unitPrice)}</td>
                  <td className="text-right font-medium">{formatMoney(i.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex justify-end">
          <dl className="w-full space-y-1.5 text-sm sm:w-72">
            <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd>{formatMoney(inv.subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Discount</dt><dd>- {formatMoney(inv.discount)}</dd></div>
            <div className="flex justify-between border-t border-slate-200 pt-1.5 text-base font-semibold"><dt>Total</dt><dd>{formatMoney(inv.total)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Paid</dt><dd>{formatMoney(inv.amountPaid)}</dd></div>
            <div className={`flex justify-between font-semibold ${balanceCents > 0 && inv.status !== 'CANCELLED' ? 'text-red-700' : 'text-emerald-700'}`}>
              <dt>Balance due</dt><dd>{formatMoney(inv.status === 'CANCELLED' ? 0 : inv.balance)}</dd>
            </div>
          </dl>
        </div>

        <div className="mt-6">
          <h2 className="mb-2 text-sm font-semibold text-slate-800">Payments</h2>
          {inv.payments.length === 0 ? (
            <p className="text-sm text-slate-500">No payments recorded.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead><tr><th>Receipt</th><th>Date</th><th>Method</th><th>Reference</th><th>Received by</th><th className="text-right">Amount</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {inv.payments.map((p) => (
                    <tr key={p.id}>
                      <td><Link className="link font-mono text-xs" to={`/billing/payments/${p.id}/receipt`}>{p.receiptNo}</Link></td>
                      <td>{formatDateTime(p.paidAt)}</td>
                      <td>{humanize(p.method)}</td>
                      <td>{p.transactionRef || '—'}</td>
                      <td>{p.receivedByName || '—'}</td>
                      <td className="text-right font-medium">{formatMoney(p.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        {inv.notes ? <p className="mt-4 text-sm text-slate-600"><span className="font-medium">Notes:</span> {inv.notes}</p> : null}
        <p className="mt-6 text-center text-xs text-slate-400">Academic demonstration invoice — fictional data.</p>
      </div>

      <Modal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title="Record payment"
        description={`Outstanding balance: ${formatMoney(inv.balance)}`}
        footer={<><Button variant="secondary" onClick={() => setPayOpen(false)}>Cancel</Button><Button type="submit" form="payment-form" loading={form.submitting}>Record payment</Button></>}
      >
        <form id="payment-form" onSubmit={submitPayment} noValidate>
          <FormError message={form.formError} />
          <FormGrid>
            <TextField label="Amount" type="number" min="0.01" step="0.01" required {...form.bind('amount')} />
            <SelectField label="Method" options={METHODS} {...form.bind('method')} />
            <TextField label="Transaction reference" maxLength={100} required={!['CASH', 'OTHER'].includes(form.values.method)} {...form.bind('transactionRef')} />
            <TextField label="Paid at" type="datetime-local" {...form.bind('paidAt')} />
            <TextField label="Notes" maxLength={255} className="sm:col-span-2" {...form.bind('notes')} />
          </FormGrid>
        </form>
      </Modal>

      <ConfirmDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={async (reason) => {
          const res = await api.post(`/billing/invoices/${id}/cancel`, { reason });
          setData(res.data);
          toast.success('Invoice cancelled.');
        }}
        title="Cancel invoice?"
        message="Only invoices without payments can be cancelled. The invoice is kept for audit purposes."
        confirmLabel="Cancel invoice"
        requireReason
      />
    </div>
  );
}
