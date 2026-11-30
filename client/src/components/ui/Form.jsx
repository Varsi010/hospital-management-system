import { AlertTriangle } from 'lucide-react';

/** Label + control + hint/error wrapper with accessible wiring. */
export function Field({ label, htmlFor, error, hint, required, className = '', children }) {
  return (
    <div className={className}>
      {label ? (
        <label htmlFor={htmlFor} className="label">
          {label}
          {required ? <span className="text-red-600" aria-hidden="true"> *</span> : null}
        </label>
      ) : null}
      {children}
      {hint && !error ? (
        <p id={`${htmlFor}-hint`} className="mt-1 text-xs text-slate-500">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${htmlFor}-error`} className="mt-1 text-xs font-medium text-red-600" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function describedBy(id, error, hint) {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}

export function TextField({ label, name, id, error, hint, required, className = '', inputClassName = '', ...props }) {
  const fieldId = id || `field-${name}`;
  return (
    <Field label={label} htmlFor={fieldId} error={error} hint={hint} required={required} className={className}>
      <input
        id={fieldId}
        name={name}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, error, hint)}
        className={`input ${error ? 'input-error' : ''} ${inputClassName}`}
        {...props}
      />
    </Field>
  );
}

/** options: [{ value, label }] */
export function SelectField({ label, name, id, error, hint, required, options = [], placeholder, className = '', ...props }) {
  const fieldId = id || `field-${name}`;
  return (
    <Field label={label} htmlFor={fieldId} error={error} hint={hint} required={required} className={className}>
      <select
        id={fieldId}
        name={name}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, error, hint)}
        className={`input ${error ? 'input-error' : ''}`}
        {...props}
      >
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((o) => (
          <option key={String(o.value)} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function TextAreaField({ label, name, id, error, hint, required, rows = 3, className = '', ...props }) {
  const fieldId = id || `field-${name}`;
  return (
    <Field label={label} htmlFor={fieldId} error={error} hint={hint} required={required} className={className}>
      <textarea
        id={fieldId}
        name={name}
        rows={rows}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(fieldId, error, hint)}
        className={`input ${error ? 'input-error' : ''}`}
        {...props}
      />
    </Field>
  );
}

export function CheckboxField({ label, name, id, hint, className = '', ...props }) {
  const fieldId = id || `field-${name}`;
  return (
    <div className={`flex items-start gap-2 ${className}`}>
      <input id={fieldId} name={name} type="checkbox" className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500" {...props} />
      <label htmlFor={fieldId} className="text-sm text-slate-700">
        {label}
        {hint ? <span className="block text-xs text-slate-500">{hint}</span> : null}
      </label>
    </div>
  );
}

/** Summary error shown at the top of a form. */
export function FormError({ message }) {
  if (!message) return null;
  return (
    <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

export function FormGrid({ children, cols = 2, className = '' }) {
  const colClass = cols === 3 ? 'sm:grid-cols-2 lg:grid-cols-3' : cols === 1 ? '' : 'sm:grid-cols-2';
  return <div className={`grid grid-cols-1 gap-4 ${colClass} ${className}`}>{children}</div>;
}

export function FormActions({ children, className = '' }) {
  return <div className={`mt-6 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4 ${className}`}>{children}</div>;
}
