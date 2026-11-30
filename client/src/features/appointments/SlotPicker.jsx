import { useFetch } from '../../hooks/useFetch';
import { Alert, Spinner } from '../../components/ui';

/** Shows a doctor's free/booked slots for a date; clicking a free slot selects it. */
export default function SlotPicker({ doctorId, date, value, onSelect }) {
  const { data, loading, error } = useFetch(doctorId && date ? `/doctors/${doctorId}/availability` : null, { date });

  if (!doctorId || !date) return <p className="text-sm text-slate-500">Select a doctor and date to see available time slots.</p>;
  if (loading) return <div className="flex items-center gap-2 text-sm text-slate-500"><Spinner className="h-4 w-4" /> Loading availability...</div>;
  if (error) return <Alert variant="error">{error.message}</Alert>;
  if (!data) return null;
  if (!data.hasSchedule) return <Alert variant="info">The doctor has no working hours set for this day. You can still enter a time manually if the doctor has no weekly schedule configured.</Alert>;

  const free = data.slots.filter((s) => s.available).length;
  return (
    <div>
      <p className="mb-2 text-sm text-slate-600">
        {free} of {data.slots.length} slots available
      </p>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-8" role="group" aria-label="Available time slots">
        {data.slots.map((s) => {
          const selected = value === s.start;
          return (
            <button
              key={s.start}
              type="button"
              disabled={!s.available}
              onClick={() => onSelect(s.start, s.durationMinutes)}
              aria-pressed={selected}
              title={s.booked ? 'Already booked' : !s.available ? 'In the past' : `Book ${s.start}–${s.end}`}
              className={`rounded-lg border px-2 py-1.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
                selected
                  ? 'border-primary-600 bg-primary-600 text-white'
                  : s.available
                    ? 'border-slate-300 bg-white text-slate-700 hover:border-primary-400 hover:bg-primary-50'
                    : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 line-through'
              }`}
            >
              {s.start}
            </button>
          );
        })}
      </div>
    </div>
  );
}
