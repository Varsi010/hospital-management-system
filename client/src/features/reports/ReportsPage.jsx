import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Printer } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFetch } from '../../hooks/useFetch';
import { Badge, Button, Card, DataTable, DoctorSelect, EmptyState, ErrorState, FilterBar, PageHeader, PageLoader, StatCard, StatusBadge, Tabs, TextField } from '../../components/ui';
import { addDays, formatDate, formatMoney, formatNumber, fullName, humanize, parseDate, todayStr } from '../../utils/format';

const shortDay = (d) => parseDate(d)?.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) || d;

function BarSeries({ data, xKey, yKey, money = false, label, xFormatter = (v) => v }) {
  if (!data || data.length === 0) return <EmptyState title="No data for this period" />;
  const rows = data.map((d) => ({ ...d, [yKey]: Number(d[yKey]) }));
  return (
    <div className="h-64" role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey={xKey} tickFormatter={xFormatter} tick={{ fontSize: 11 }} />
          <YAxis allowDecimals={money} tick={{ fontSize: 11 }} width={money ? 80 : 36} tickFormatter={(v) => formatNumber(v)} />
          <Tooltip labelFormatter={xFormatter} formatter={(v) => [money ? formatMoney(v) : v, label]} />
          <Bar dataKey={yKey} fill="#0d9488" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function SimpleTable({ rows, columns, empty = 'No data for this period' }) {
  return <DataTable rows={rows} columns={columns} emptyTitle={empty} rowKey={columns[0].key} />;
}

function PatientsReport({ d }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total patients" value={formatNumber(d.totals.totalPatients)} />
        <StatCard label="Active patients" value={formatNumber(d.totals.activePatients)} tone="green" />
        <StatCard label="New in period" value={formatNumber(d.totals.newPatients)} tone="blue" />
      </div>
      <Card title="New registrations per day"><BarSeries data={d.perDay} xKey="day" yKey="total" label="Registrations" xFormatter={shortDay} /></Card>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="New patients by gender" bodyClassName="p-0"><SimpleTable rows={d.byGender} columns={[{ key: 'gender', header: 'Gender', render: (r) => humanize(r.gender) }, { key: 'total', header: 'Patients' }]} /></Card>
        <Card title="Active patients by age group" bodyClassName="p-0"><SimpleTable rows={d.byAgeGroup} columns={[{ key: 'ageGroup', header: 'Age group' }, { key: 'total', header: 'Patients' }]} /></Card>
      </div>
      <Card title={`Patients registered in period (${d.recent.length})`} bodyClassName="p-0">
        <SimpleTable
          rows={d.recent}
          columns={[
            { key: 'patientNo', header: 'Patient no' },
            { key: 'name', header: 'Name', render: (p) => fullName(p.firstName, p.lastName) },
            { key: 'gender', header: 'Gender', render: (p) => humanize(p.gender) },
            { key: 'city', header: 'City', render: (p) => p.city || '—' },
            { key: 'createdAt', header: 'Registered', render: (p) => formatDate(p.createdAt) },
          ]}
        />
      </Card>
    </div>
  );
}

function AppointmentsReport({ d }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Total" value={formatNumber(d.total)} />
        {d.byStatus.map((s) => <StatCard key={s.status} label={humanize(s.status)} value={formatNumber(s.total)} tone="blue" />)}
      </div>
      <Card title="Appointments per day"><BarSeries data={d.perDay} xKey="day" yKey="total" label="Appointments" xFormatter={shortDay} /></Card>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card title="By doctor" className="lg:col-span-2" bodyClassName="p-0">
          <SimpleTable
            rows={d.byDoctor}
            columns={[
              { key: 'doctorId', header: 'Doctor', render: (r) => <span>Dr. {r.doctorName}<span className="block text-xs text-slate-500">{r.departmentName}</span></span> },
              { key: 'total', header: 'Total' },
              { key: 'completed', header: 'Completed' },
              { key: 'cancelled', header: 'Cancelled' },
              { key: 'noShow', header: 'No-show' },
            ]}
          />
        </Card>
        <Card title="By department" bodyClassName="p-0"><SimpleTable rows={d.byDepartment} columns={[{ key: 'departmentName', header: 'Department' }, { key: 'total', header: 'Total' }]} /></Card>
      </div>
    </div>
  );
}

function RevenueReport({ d }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Collected (payments)" value={formatMoney(d.totals.collected)} hint={`${d.totals.paymentCount} payments`} tone="green" />
        <StatCard label="Invoiced" value={formatMoney(d.totals.invoiced)} hint={`${d.totals.invoiceCount} invoices`} />
        <StatCard label="Discounts given" value={formatMoney(d.totals.discounts)} tone="yellow" />
        <StatCard label="Outstanding (all open invoices)" value={formatMoney(d.totals.outstanding)} hint={`${d.totals.openInvoices} open invoices`} tone="red" />
      </div>
      <Card title="Payments received per day"><BarSeries data={d.perDay} xKey="day" yKey="amount" money label="Collected" xFormatter={shortDay} /></Card>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="By payment method" bodyClassName="p-0">
          <SimpleTable rows={d.byMethod} columns={[{ key: 'method', header: 'Method', render: (r) => humanize(r.method) }, { key: 'count', header: 'Payments' }, { key: 'amount', header: 'Amount', render: (r) => formatMoney(r.amount) }]} />
        </Card>
        <Card title="Invoiced by service type" bodyClassName="p-0">
          <SimpleTable rows={d.byItemType} columns={[{ key: 'itemType', header: 'Service', render: (r) => humanize(r.itemType) }, { key: 'lines', header: 'Items' }, { key: 'amount', header: 'Amount', render: (r) => formatMoney(r.amount) }]} />
        </Card>
      </div>
    </div>
  );
}

function PharmacyReport({ d }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Stock value (at selling price)" value={formatMoney(d.totals.stockValue)} hint={`${d.totals.medicineCount} active medicines`} />
        <StatCard label="Low stock items" value={d.totals.lowStockCount} hint={`${d.totals.outOfStockCount} out of stock`} tone="yellow" />
        <StatCard label={`Units expiring in ${d.nearExpiryDays} days`} value={formatNumber(d.totals.nearExpiryUnits)} tone="yellow" />
        <StatCard label="Expired units in stock" value={formatNumber(d.totals.expiredUnits)} tone="red" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Stock movements in period" bodyClassName="p-0">
          <SimpleTable rows={d.movements} columns={[{ key: 'movementType', header: 'Type', render: (r) => humanize(r.movementType) }, { key: 'count', header: 'Entries' }, { key: 'units', header: 'Units' }]} />
        </Card>
        <Card title="Top dispensed medicines" bodyClassName="p-0">
          <SimpleTable rows={d.topDispensed} columns={[{ key: 'id', header: 'Medicine', render: (r) => `${r.name} ${r.strength || ''}` }, { key: 'units', header: 'Units', render: (r) => `${r.units} ${r.unit}` }]} />
        </Card>
      </div>
      <Card title="Current stock levels" bodyClassName="p-0">
        <SimpleTable
          rows={d.stockLevels}
          columns={[
            { key: 'id', header: 'Medicine', render: (r) => `${r.name} ${r.strength || ''}` },
            { key: 'code', header: 'Code' },
            { key: 'stockQuantity', header: 'Available', render: (r) => `${r.stockQuantity} ${r.unit}` },
            { key: 'reorderLevel', header: 'Reorder level' },
            { key: 'status', header: 'Status', render: (r) => (r.stockQuantity === 0 ? <Badge tone="red">Out of stock</Badge> : r.stockQuantity <= r.reorderLevel ? <Badge tone="yellow">Low</Badge> : <Badge tone="green">OK</Badge>) },
          ]}
        />
      </Card>
    </div>
  );
}

function LaboratoryReport({ d }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Requests in period" value={formatNumber(d.total)} />
        <StatCard label="Completed" value={formatNumber(d.completedCount)} tone="green" />
        <StatCard label="Average turnaround" value={d.averageTurnaroundHours === null ? '—' : `${d.averageTurnaroundHours} h`} tone="blue" />
      </div>
      <Card title="Requests per day"><BarSeries data={d.perDay} xKey="day" yKey="total" label="Requests" xFormatter={shortDay} /></Card>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card title="By status" bodyClassName="p-0"><SimpleTable rows={d.byStatus} columns={[{ key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> }, { key: 'total', header: 'Requests' }]} /></Card>
        <Card title="Most requested tests" className="lg:col-span-2" bodyClassName="p-0">
          <SimpleTable rows={d.topTests} columns={[{ key: 'id', header: 'Test', render: (r) => `${r.name} (${r.code})` }, { key: 'total', header: 'Requested' }, { key: 'abnormal', header: 'Abnormal results' }]} />
        </Card>
      </div>
    </div>
  );
}

function StaffReport({ d }) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Active headcount" value={formatNumber(d.headcount)} />
        <StatCard label="On approved leave today" value={formatNumber(d.onLeaveToday.length)} tone="yellow" />
        <StatCard label="Attendance records in period" value={formatNumber(d.attendance.reduce((s, a) => s + a.total, 0))} tone="blue" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card title="By department" bodyClassName="p-0"><SimpleTable rows={d.byDepartment} columns={[{ key: 'departmentName', header: 'Department' }, { key: 'total', header: 'Staff' }]} /></Card>
        <Card title="By type" bodyClassName="p-0"><SimpleTable rows={d.byType} columns={[{ key: 'employeeType', header: 'Type', render: (r) => humanize(r.employeeType) }, { key: 'total', header: 'Staff' }]} /></Card>
        <Card title="Attendance summary" bodyClassName="p-0"><SimpleTable rows={d.attendance} columns={[{ key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> }, { key: 'total', header: 'Days' }]} /></Card>
      </div>
      <Card title="Attendance by employee" bodyClassName="p-0">
        <SimpleTable rows={d.attendanceByEmployee} columns={[{ key: 'id', header: 'Employee', render: (r) => `${r.employeeName} (${r.employeeNo})` }, { key: 'present', header: 'Present' }, { key: 'late', header: 'Late' }, { key: 'halfDay', header: 'Half day' }, { key: 'absent', header: 'Absent' }, { key: 'onLeave', header: 'On leave' }]} />
      </Card>
      <Card title="Leave in period" bodyClassName="p-0">
        <SimpleTable rows={d.leave.map((l, i) => ({ ...l, id: i }))} columns={[{ key: 'id', header: 'Type', render: (r) => humanize(r.leaveType) }, { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> }, { key: 'requests', header: 'Requests' }, { key: 'days', header: 'Days' }]} />
      </Card>
    </div>
  );
}

const REPORTS = [
  { key: 'patients', label: 'Patients', perm: 'reports.patients', path: '/reports/patients', Component: PatientsReport },
  { key: 'appointments', label: 'Appointments', perm: 'reports.appointments', path: '/reports/appointments', Component: AppointmentsReport },
  { key: 'revenue', label: 'Revenue', perm: 'reports.revenue', path: '/reports/revenue', Component: RevenueReport },
  { key: 'pharmacy', label: 'Pharmacy', perm: 'reports.pharmacy', path: '/reports/pharmacy', Component: PharmacyReport },
  { key: 'laboratory', label: 'Laboratory', perm: 'reports.laboratory', path: '/reports/laboratory', Component: LaboratoryReport },
  { key: 'staff', label: 'Staff', perm: 'reports.staff', path: '/reports/staff', Component: StaffReport },
];

export default function ReportsPage() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const available = REPORTS.filter((r) => can(r.perm));
  const active = available.find((r) => r.key === params.get('tab')) || available[0];
  const [range, setRange] = useState({ dateFrom: addDays(todayStr(), -29), dateTo: todayStr(), doctorId: '' });
  const invalid = range.dateFrom && range.dateTo && range.dateFrom > range.dateTo;
  const query = { dateFrom: range.dateFrom, dateTo: range.dateTo, ...(active?.key === 'appointments' ? { doctorId: range.doctorId } : {}) };
  const { data, loading, error, reload } = useFetch(active && !invalid ? active.path : null, query);

  if (!active) return null;
  const Report = active.Component;

  return (
    <div>
      <PageHeader title="Reports" subtitle={`${active.label} report · ${formatDate(range.dateFrom)} – ${formatDate(range.dateTo)}`} actions={<Button variant="secondary" icon={Printer} onClick={() => window.print()}>Print</Button>} />
      <Tabs tabs={available.map((r) => ({ key: r.key, label: r.label }))} active={active.key} onChange={(key) => setParams({ tab: key }, { replace: true })} />
      <div className="print:hidden">
        <FilterBar>
          <TextField label="From" type="date" name="report-from" value={range.dateFrom} max={range.dateTo} onChange={(e) => setRange((r) => ({ ...r, dateFrom: e.target.value }))} error={invalid ? 'Start must be before end' : undefined} />
          <TextField label="To" type="date" name="report-to" value={range.dateTo} onChange={(e) => setRange((r) => ({ ...r, dateTo: e.target.value }))} />
          {active.key === 'appointments' ? <DoctorSelect name="report-doctor" placeholder="All doctors" value={range.doctorId} onChange={(e) => setRange((r) => ({ ...r, doctorId: e.target.value }))} /> : null}
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => setRange((r) => ({ ...r, dateFrom: todayStr(), dateTo: todayStr() }))}>Today</Button>
            <Button variant="ghost" size="sm" onClick={() => setRange((r) => ({ ...r, dateFrom: addDays(todayStr(), -6), dateTo: todayStr() }))}>7 days</Button>
            <Button variant="ghost" size="sm" onClick={() => setRange((r) => ({ ...r, dateFrom: addDays(todayStr(), -29), dateTo: todayStr() }))}>30 days</Button>
          </div>
        </FilterBar>
      </div>
      {loading && !data ? <PageLoader label="Building report..." /> : null}
      {error ? <div className="card"><ErrorState error={error} onRetry={reload} /></div> : null}
      {data && !error ? <div className={loading ? 'opacity-60' : ''}><Report d={data} /></div> : null}
    </div>
  );
}
