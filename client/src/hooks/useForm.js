import { useCallback, useState } from 'react';

/** Converts API validation details ([{ field, message }]) into { field: message }. */
export function fieldErrorsFrom(err) {
  const out = {};
  if (err && Array.isArray(err.details)) {
    err.details.forEach((d) => {
      if (d && d.field && !out[d.field]) out[d.field] = d.message;
    });
  }
  return out;
}

/**
 * Minimal form state manager:
 *   const form = useForm({ name: '' });
 *   <TextField label="Name" {...form.bind('name')} />
 *   <form onSubmit={form.submit(async (values) => api.post(...))}>
 * Server validation errors are mapped onto the matching fields automatically.
 */
export function useForm(initialValues) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const setField = useCallback((name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((e) => (e[name] ? { ...e, [name]: undefined } : e));
  }, []);

  const bind = (name) => ({
    name,
    id: `field-${name}`,
    value: values[name] ?? '',
    error: errors[name],
    onChange: (e) => setField(name, e.target.type === 'checkbox' ? e.target.checked : e.target.value),
  });

  const bindCheckbox = (name) => ({
    name,
    id: `field-${name}`,
    checked: Boolean(values[name]),
    onChange: (e) => setField(name, e.target.checked),
  });

  /**
   * Returns a submit handler. `options.validate(values)` can return client-side
   * errors; `options.onError(err)` may return true to take over error display.
   */
  const submit = (handler, options = {}) => async (event) => {
    if (event && event.preventDefault) event.preventDefault();
    setFormError(null);
    if (options.validate) {
      const clientErrors = options.validate(values) || {};
      if (Object.keys(clientErrors).length) {
        setErrors(clientErrors);
        setFormError('Please correct the highlighted fields.');
        return;
      }
    }
    setErrors({});
    setSubmitting(true);
    try {
      await handler(values);
    } catch (err) {
      if (options.onError && options.onError(err)) return;
      const fieldErrors = fieldErrorsFrom(err);
      setErrors(fieldErrors);
      setFormError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const reset = (next = initialValues) => {
    setValues(next);
    setErrors({});
    setFormError(null);
  };

  return { values, setValues, setField, errors, setErrors, formError, setFormError, submitting, bind, bindCheckbox, submit, reset };
}
