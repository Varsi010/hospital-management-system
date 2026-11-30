import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity, AlertTriangle, BedDouble, Briefcase, CalendarDays, ClipboardList, FlaskConical, Plus, Users, Wallet } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFetch } from '../../hooks/useFetch';
import { Card, EmptyState, ErrorState, LinkButton, PageHeader, PageLoader, StatCard, StatusBadge } from '../../components/ui';
import { formatMoney, formatNumber, formatTime, fullName, doctorName, parseDate } from '../../utils/format';

const dayLabel = (day) => parseDate(day)?.toLocaleDateString(undefined, { weekday: 'short' }) || day;

export default function DashboardPage() {
  const { user, can } = useAuth();
  const { data, loading, error, reload } = useFetch('/dashboard/summary');

  const quickActions = [
    can('patients.create') && { to: '/patients/new', label: 'Register patient' },
    can('appointments.manage') && { to: '/appointments/new', label: 'Book appointment' },
    can('medical_records.create') && { to: '/medical-records/new', label: 'New medical record' },
    can('lab.request') && { to: '/laboratory/new', label: 'Lab request' },
    can('billing.manage') && { to: '/billing/invoices/new', label: 'New invoice' },
    can('admissions.manage') && { to: '/admissions/new', label: 'Admit patient' },
  ].filter(Boolean);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div>
      <PageHeader
        title={`${greeting}, ${user.fullName.split(' ')[0]}`}
        subtitle={`${user.role.name} · ${new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}`}
        actions={quickActions.slice(0, 3).map((a) => (
          <LinkButton key={a.to} to={a.to} variant="secondary" icon={Plus} size="sm">
            {a.label}
          </LinkButton>
        ))}
      />

      {loading && !data ? <PageLoader label="Loading dashboard..." /> : null}
      {error ? (
        <div className="card">
          <ErrorState error={error} onRetry={reload} />
        </div>
      ) : null}

      {data ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {data.cards.patients ? (
              <StatCard icon={Users} label="Total patients" value={formatNumber(data.cards.patients.total)} hint={`${data.cards.patients.newToday} registered today`} to="/patients" />
            ) : null}
            {data.cards.appointmentsToday ? (
              <StatCard
                icon={CalendarDays}
                tone="blue"
                label={user.role.code === 'DOCTOR' ? 'My appointments today' : "Today's appointments"}
                value={formatNumber(data.cards.appointmentsToday.total)}
                hint={`${data.cards.appointmentsToday.checkedIn} checked in · ${data.cards.appointmentsToday.completed} completed`}
                to="/appointments"
              />
            ) : null}
            {data.cards.revenue ? (
              <StatCard icon={Wallet} tone="green" label="Revenue today" value={formatMoney(data.cards.revenue.today)} hint={`This month: ${formatMoney(data.cards.revenue.month)}`} to={can('billing.view') ? '/billing' : undefined} />
            ) : null}
            {data.cards.laboratory ? (
              <StatCard icon={FlaskConical} tone="purple" label="Pending lab requests" value={formatNumber(data.cards.laboratory.pending)} hint={`${data.cards.laboratory.urgent} urgent · ${data.cards.laboratory.awaitingSample} awaiting sample`} to="/laboratory" />
            ) : null}
            {data.cards.pharmacy ? (
              <StatCard
                icon={AlertTriangle}
                tone={data.cards.pharmacy.lowStock + data.cards.pharmacy.expired > 0 ? 'red' : 'yellow'}
                label="Pharmacy stock alerts"
                value={formatNumber(data.cards.pharmacy.lowStock + data.cards.pharmacy.nearExpiry + data.cards.pharmacy.expired)}
                hint={`${data.cards.pharmacy.lowStock} low · ${data.cards.pharmacy.nearExpiry} near expiry · ${data.cards.pharmacy.expired} expired`}
                to="/pharmacy?tab=alerts"
              />
            ) : null}
            {data.cards.prescriptions ? (
              <StatCard icon={ClipboardList} tone="yellow" label="Prescriptions to dispense" value={formatNumber(data.cards.prescriptions.pending)} to="/prescriptions" />
            ) : null}
            {data.cards.admissions ? (
              <StatCard icon={BedDouble} tone="purple" label="Current inpatients" value={formatNumber(data.cards.admissions.current)} hint={`${data.cards.admissions.available} of ${data.cards.admissions.capacity} beds available`} to="/admissions" />
            ) : null}
            {data.cards.revenue ? (
              <StatCard icon={Activity} tone="red" label="Outstanding balance" value={formatMoney(data.cards.revenue.outstanding)} hint={`${data.cards.revenue.openInvoices} open invoices`} to={can('billing.view') ? '/billing?outstanding=1' : undefined} />
            ) : null}
            {data.cards.staff ? (
              <StatCard icon={Briefcase} tone="blue" label="Active staff" value={formatNumber(data.cards.staff.headcount)} hint={`${data.cards.staff.onLeave} on leave · ${data.cards.staff.pendingLeave} leave requests pending`} to="/staff" />
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {data.charts.appointmentsLast7Days ? (
              <Card title="Appointments — last 7 days">
                <div className="h-64" role="img" aria-label="Bar chart of appointments per day for the last 7 days">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.charts.appointmentsLast7Days}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="day" tickFormatter={dayLabel} tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} width={32} />
                      <Tooltip labelFormatter={dayLabel} formatter={(v) => [v, 'Appointments']} />
                      <Bar dataKey="value" fill="#0d9488" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            ) : null}
            {data.charts.revenueLast7Days ? (
              <Card title="Payments received — last 7 days">
                <div className="h-64" role="img" aria-label="Line chart of payments received per day for the last 7 days">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.charts.revenueLast7Days}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="day" tickFormatter={dayLabel} tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} width={70} tickFormatter={(v) => formatNumber(v)} />
                      <Tooltip labelFormatter={dayLabel} formatter={(v) => [formatMoney(v), 'Received']} />
                      <Line type="monotone" dataKey="value" stroke="#0284c7" strokeWidth={2} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            ) : null}
          </div>

          {data.lists.todaysAppointments ? (
            <Card title="Upcoming appointments today" actions={<Link to="/appointments/calendar" className="link text-sm">Open calendar</Link>} bodyClassName="p-0">
              {data.lists.todaysAppointments.length === 0 ? (
                <EmptyState title="No more appointments today" icon={CalendarDays} />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {data.lists.todaysAppointments.map((a) => (
                    <li key={a.id}>
                      <Link to={`/appointments/${a.id}`} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 hover:bg-slate-50">
                        <span className="flex items-center gap-3">
                          <span className="w-12 font-mono text-sm font-semibold text-slate-700">{formatTime(a.startAt)}</span>
                          <span>
                            <span className="block text-sm font-medium text-slate-900">{fullName(a.patientFirstName, a.patientLastName)}</span>
                            <span className="block text-xs text-slate-500">{doctorName(a.doctorFirstName, a.doctorLastName)}</span>
                          </span>
                        </span>
                        <StatusBadge status={a.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ) : null}

          {quickActions.length ? (
            <Card title="Quick actions">
              <div className="flex flex-wrap gap-2">
                {quickActions.map((a) => (
                  <LinkButton key={a.to} to={a.to} variant="secondary" icon={Plus}>
                    {a.label}
                  </LinkButton>
                ))}
              </div>
            </Card>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
