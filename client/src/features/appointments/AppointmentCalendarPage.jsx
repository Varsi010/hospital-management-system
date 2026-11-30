import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, List, Plus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFetch } from '../../hooks/useFetch';
import { Button, DoctorSelect, ErrorState, LinkButton, PageHeader, Spinner, StatusBadge } from '../../components/ui';
import { addDays, doctorName, formatTime, fullName, parseDate, startOfWeek, todayStr } from '../../utils/format';

/** Week view: one column per day with that day's appointments. */
export default function AppointmentCalendarPage() {
  const { can, user } = useAuth();
  const isDoctor = user.role.code === 'DOCTOR';
  const [weekStart, setWeekStart] = useState(startOfWeek(todayStr()));
  const [doctorId, setDoctorId] = useState('');
  const weekEnd = addDays(weekStart, 6);
  const { data, loading, error, reload } = useFetch('/appointments/calendar', { dateFrom: weekStart, dateTo: weekEnd, doctorId });

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const byDay = (day) => (data || []).filter((a) => a.startAt.slice(0, 10) === day);
  const label = `${parseDate(weekStart).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} – ${parseDate(weekEnd).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  const today = todayStr();

  return (
    <div>
      <PageHeader
        title="Appointment calendar"
        subtitle={label}
        actions={
          <>
            <LinkButton to="/appointments" variant="secondary" icon={List}>List view</LinkButton>
            {can('appointments.manage') ? <LinkButton to="/appointments/new" icon={Plus}>Book appointment</LinkButton> : null}
          </>
        }
      />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setWeekStart(addDays(weekStart, -7))} aria-label="Previous week"><ChevronLeft className="h-4 w-4" /></Button>
          <Button variant="secondary" size="sm" onClick={() => setWeekStart(startOfWeek(todayStr()))}>This week</Button>
          <Button variant="secondary" size="sm" onClick={() => setWeekStart(addDays(weekStart, 7))} aria-label="Next week"><ChevronRight className="h-4 w-4" /></Button>
          {loading ? <Spinner className="h-4 w-4" /> : null}
        </div>
        {!isDoctor ? (
          <div className="sm:w-80">
            <DoctorSelect name="calendar-doctor" placeholder="All doctors" value={doctorId} onChange={(e) => setDoctorId(e.target.value)} />
          </div>
        ) : null}
      </div>

      {error ? (
        <div className="card"><ErrorState error={error} onRetry={reload} /></div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-7">
          {days.map((day) => {
            const items = byDay(day);
            const d = parseDate(day);
            const isToday = day === today;
            return (
              <section key={day} className={`card flex min-h-[140px] flex-col ${isToday ? 'ring-2 ring-primary-500' : ''}`} aria-label={d.toDateString()}>
                <header className="border-b border-slate-100 px-3 py-2">
                  <p className="text-xs font-semibold uppercase text-slate-500">{d.toLocaleDateString(undefined, { weekday: 'short' })}</p>
                  <p className={`text-lg font-semibold ${isToday ? 'text-primary-700' : 'text-slate-900'}`}>{d.getDate()}</p>
                </header>
                <ul className="flex-1 space-y-1.5 p-2">
                  {items.length === 0 ? <li className="px-1 py-2 text-xs text-slate-400">No appointments</li> : null}
                  {items.map((a) => (
                    <li key={a.id}>
                      <Link to={`/appointments/${a.id}`} className="block rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs hover:border-primary-300 hover:bg-primary-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
                        <span className="flex items-center justify-between gap-1">
                          <span className="font-mono font-semibold text-slate-700">{formatTime(a.startAt)}</span>
                          <StatusBadge status={a.status} />
                        </span>
                        <span className="mt-0.5 block truncate font-medium text-slate-900">{fullName(a.patientFirstName, a.patientLastName)}</span>
                        {!doctorId && !isDoctor ? <span className="block truncate text-slate-500">{doctorName(a.doctorFirstName, a.doctorLastName)}</span> : null}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
