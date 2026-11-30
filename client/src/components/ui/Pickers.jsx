import { useEffect, useId, useState } from 'react';
import { Search, X } from 'lucide-react';
import { api } from '../../services/api';
import { useDebounce } from '../../hooks/useDebounce';
import { useFetch } from '../../hooks/useFetch';
import { Field, SelectField } from './Form';
import { Spinner } from './Feedback';
import { ageFrom, doctorName, fullName } from '../../utils/format';

/** Searchable patient selector (searches by name, patient number, phone or NIC). */
export function PatientPicker({ label = 'Patient', value, onChange, error, required, disabled, hint }) {
  const inputId = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const debounced = useDebounce(query, 300);

  // Resolve the label for an initially supplied id.
  useEffect(() => {
    if (!value) {
      setSelected(null);
      return;
    }
    if (selected && selected.id === Number(value)) return;
    api
      .get('/patients/options', { includeId: value })
      .then((res) => setSelected(res.data.find((p) => p.id === Number(value)) || null))
      .catch(() => setSelected(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    setLoading(true);
    api
      .get('/patients/options', { search: debounced })
      .then((res) => active && setResults(res.data))
      .catch(() => active && setResults([]))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [debounced, open]);

  const choose = (patient) => {
    setSelected(patient);
    setOpen(false);
    setQuery('');
    onChange(patient.id, patient);
  };

  if (selected && value) {
    return (
      <Field label={label} htmlFor={inputId} error={error} required={required} hint={hint}>
        <div id={inputId} className="flex items-center justify-between gap-3 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm">
          <div className="min-w-0">
            <p className="truncate font-medium text-slate-900">{fullName(selected.firstName, selected.lastName)}</p>
            <p className="truncate text-xs text-slate-500">
              {selected.patientNo} · {selected.gender ? selected.gender.toLowerCase() : ''} · {ageFrom(selected.dateOfBirth) ?? '?'} yrs · {selected.phone}
            </p>
          </div>
          {!disabled ? (
            <button type="button" className="btn-ghost btn-sm" onClick={() => { setSelected(null); onChange('', null); }} aria-label="Change patient">
              <X className="h-4 w-4" /> Change
            </button>
          ) : null}
        </div>
      </Field>
    );
  }

  return (
    <Field label={label} htmlFor={inputId} error={error} required={required} hint={hint || 'Search by name, patient number, phone or NIC'}>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input
          id={inputId}
          type="search"
          autoComplete="off"
          className={`input pl-9 ${error ? 'input-error' : ''}`}
          placeholder="Start typing to search patients..."
          value={query}
          disabled={disabled}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 200)}
          aria-expanded={open}
          aria-autocomplete="list"
        />
        {open ? (
          <ul className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg" role="listbox">
            {loading ? (
              <li className="flex items-center gap-2 px-3 py-2 text-sm text-slate-500">
                <Spinner className="h-4 w-4" /> Searching...
              </li>
            ) : results.length === 0 ? (
              <li className="px-3 py-2 text-sm text-slate-500">No matching patients</li>
            ) : (
              results.map((p) => (
                <li key={p.id} role="option" aria-selected="false">
                  <button type="button" className="block w-full px-3 py-2 text-left text-sm hover:bg-primary-50 focus:bg-primary-50 focus:outline-none" onMouseDown={(e) => e.preventDefault()} onClick={() => choose(p)}>
                    <span className="font-medium text-slate-900">{fullName(p.firstName, p.lastName)}</span>
                    <span className="ml-2 text-xs text-slate-500">
                      {p.patientNo} · {p.phone}
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        ) : null}
      </div>
    </Field>
  );
}

/** Active doctors drop-down (optionally filtered by department). */
export function DoctorSelect({ label = 'Doctor', departmentId, placeholder = 'Select a doctor', ...props }) {
  const { data, loading } = useFetch('/doctors/options', departmentId ? { departmentId } : undefined);
  const options = (data || []).map((d) => ({
    value: d.id,
    label: `${doctorName(d.firstName, d.lastName)} — ${d.specialization}${d.departmentName ? ` (${d.departmentName})` : ''}`,
  }));
  return <SelectField label={label} placeholder={loading ? 'Loading doctors...' : placeholder} options={options} {...props} />;
}

/** Departments drop-down. */
export function DepartmentSelect({ label = 'Department', placeholder = 'Select a department', activeOnly = true, ...props }) {
  const { data, loading } = useFetch('/departments', activeOnly ? { status: 'active' } : undefined);
  const options = (data || []).map((d) => ({ value: d.id, label: d.name }));
  return <SelectField label={label} placeholder={loading ? 'Loading...' : placeholder} options={options} {...props} />;
}
