import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { CheckboxField, FilterBar, LinkButton, PageHeader, RemoteTable, SearchInput, SelectField, StatusBadge, Tabs, TextField } from '../../components/ui';
import { formatDate, formatDateTime, formatMoney, fullName, humanize } from '../../utils/format';

const STATUSES = [
  { value: 'UNPAID', label: 'Unpaid' },
  { value: 'PARTIALLY_PAID', label: 'Partially paid' },
  { value: 'PAID', label: 'Paid' },
  { value: 'CANCELLED', label: 'Cancelled' },
];
const METHODS = ['CASH', 'CARD', 'BANK_TRANSFER', 'ONLINE', 'CHEQUE', 'OTHER'].map((m) => ({ value: m, label: humanize(m) }));

export default function BillingPage() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'payments' ? 'payments' : 'invoices';
  const [filters, setFilters] = useState({ search: '', status: '', outstandingOnly: params.get('outstanding') ? 'true' : '', dateFrom: '', dateTo: '' });
  const [payFilters, setPayFilters] = useState({ search: '', method: '', dateFrom: '', dateTo: '' });
  const set = (setter) => (key) => (e) => setter((f) => ({ ...f, [key]: e && e.target ? e.target.value : e }));

  return (
    <div>
      <PageHeader
        title="Billing"
        subtitle="Invoices, payments and outstanding balances"
        actions={can('billing.manage') ? <LinkButton to="/billing/invoices/new" icon={Plus}>New invoice</LinkButton> : null}
      />
      <Tabs tabs={[{ key: 'invoices', label: 'Invoices' }, { key: 'payments', label: 'Payments' }]} active={tab} onChange={(key) => setParams({ tab: key }, { replace: true })} />

      {tab === 'invoices' ? (
        <>
          <FilterBar>
            <SearchInput label="Search invoices" placeholder="Invoice no or patient" value={filters.search} onChange={set(setFilters)('search')} />
            <SelectField label="Status" name="status" placeholder="All statuses" options={STATUSES} value={filters.status} onChange={set(setFilters)('status')} />
            <TextField label="Issued from" type="date" name="dateFrom" value={filters.dateFrom} onChange={set(setFilters)('dateFrom')} />
            <TextField label="Issued to" type="date" name="dateTo" value={filters.dateTo} onChange={set(setFilters)('dateTo')} />
            <CheckboxField label="Outstanding only" name="outstanding" checked={filters.outstandingOnly === 'true'} onChange={(e) => setFilters((f) => ({ ...f, outstandingOnly: e.target.checked ? 'true' : '' }))} className="lg:pb-2" />
          </FilterBar>
          <RemoteTable
            path="/billing/invoices"
            filters={filters}
            rowLink={(r) => `/billing/invoices/${r.id}`}
            defaultSort={{ sortBy: 'issuedAt', sortDir: 'desc' }}
            emptyTitle="No invoices found"
            columns={[
              { key: 'invoiceNo', header: 'Invoice', sortKey: 'invoiceNo', render: (r) => <Link className="link font-mono text-xs" to={`/billing/invoices/${r.id}`}>{r.invoiceNo}</Link> },
              { key: 'issuedAt', header: 'Issued', sortKey: 'issuedAt', render: (r) => formatDate(r.issuedAt) },
              { key: 'patient', header: 'Patient', render: (r) => <span><span className="font-medium text-slate-900">{fullName(r.patientFirstName, r.patientLastName)}</span><span className="block font-mono text-xs text-slate-500">{r.patientNo}</span></span> },
              { key: 'total', header: 'Total', sortKey: 'total', render: (r) => formatMoney(r.total) },
              { key: 'paid', header: 'Paid', render: (r) => formatMoney(r.amountPaid) },
              { key: 'balance', header: 'Balance', sortKey: 'balance', render: (r) => <span className={r.status !== 'CANCELLED' && Number(r.balance) > 0 ? 'font-semibold text-red-700' : ''}>{formatMoney(r.status === 'CANCELLED' ? 0 : r.balance)}</span> },
              { key: 'status', header: 'Status', sortKey: 'status', render: (r) => <StatusBadge status={r.status} /> },
            ]}
          />
        </>
      ) : (
        <>
          <FilterBar>
            <SearchInput label="Search payments" placeholder="Receipt, invoice, reference or patient" value={payFilters.search} onChange={set(setPayFilters)('search')} />
            <SelectField label="Method" name="method" placeholder="All methods" options={METHODS} value={payFilters.method} onChange={set(setPayFilters)('method')} />
            <TextField label="From" type="date" name="pFrom" value={payFilters.dateFrom} onChange={set(setPayFilters)('dateFrom')} />
            <TextField label="To" type="date" name="pTo" value={payFilters.dateTo} onChange={set(setPayFilters)('dateTo')} />
          </FilterBar>
          <RemoteTable
            path="/billing/payments"
            filters={payFilters}
            defaultSort={{ sortBy: 'paidAt', sortDir: 'desc' }}
            emptyTitle="No payments found"
            columns={[
              { key: 'receiptNo', header: 'Receipt', render: (p) => <Link className="link font-mono text-xs" to={`/billing/payments/${p.id}/receipt`}>{p.receiptNo}</Link> },
              { key: 'paidAt', header: 'Paid at', sortKey: 'paidAt', render: (p) => formatDateTime(p.paidAt) },
              { key: 'invoice', header: 'Invoice', render: (p) => <Link className="link font-mono text-xs" to={`/billing/invoices/${p.invoiceId}`}>{p.invoiceNo}</Link> },
              { key: 'patient', header: 'Patient', render: (p) => fullName(p.patientFirstName, p.patientLastName) },
              { key: 'method', header: 'Method', sortKey: 'method', render: (p) => humanize(p.method) },
              { key: 'ref', header: 'Reference', render: (p) => p.transactionRef || '—' },
              { key: 'amount', header: 'Amount', sortKey: 'amount', render: (p) => <span className="font-medium">{formatMoney(p.amount)}</span> },
              { key: 'by', header: 'Received by', render: (p) => p.receivedByName || '—' },
            ]}
          />
        </>
      )}
    </div>
  );
}
