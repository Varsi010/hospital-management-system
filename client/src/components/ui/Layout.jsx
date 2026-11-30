import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export function PageHeader({ title, subtitle, actions, back }) {
  const navigate = useNavigate();
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        {back ? (
          <button type="button" onClick={() => (typeof back === 'string' ? navigate(back) : navigate(-1))} className="mb-2 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800 print:hidden">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back
          </button>
        ) : null}
        <h1 className="truncate text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle ? <div className="mt-1 text-sm text-slate-500">{subtitle}</div> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2 print:hidden">{actions}</div> : null}
    </div>
  );
}

export function Card({ title, actions, children, className = '', bodyClassName = 'p-5' }) {
  return (
    <section className={`card ${className}`}>
      {title || actions ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
          {title ? <h2 className="text-sm font-semibold text-slate-800">{title}</h2> : <span />}
          {actions ? <div className="flex flex-wrap items-center gap-2 print:hidden">{actions}</div> : null}
        </div>
      ) : null}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

/** tabs: [{ key, label, count? }] */
export function Tabs({ tabs, active, onChange, className = '' }) {
  return (
    <div className={`mb-4 overflow-x-auto border-b border-slate-200 print:hidden ${className}`}>
      <div className="flex min-w-max gap-1" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={active === t.key}
            onClick={() => onChange(t.key)}
            className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
              active === t.key ? 'border-primary-600 text-primary-700' : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'
            }`}
          >
            {t.label}
            {t.count !== undefined ? <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 text-xs text-slate-600">{t.count}</span> : null}
          </button>
        ))}
      </div>
    </div>
  );
}

const TONE_STYLES = {
  teal: 'bg-primary-50 text-primary-700',
  blue: 'bg-sky-50 text-sky-700',
  green: 'bg-emerald-50 text-emerald-700',
  yellow: 'bg-amber-50 text-amber-700',
  red: 'bg-red-50 text-red-700',
  purple: 'bg-violet-50 text-violet-700',
};

export function StatCard({ label, value, hint, icon: Icon, tone = 'teal', to }) {
  const body = (
    <div className="flex items-start gap-4">
      {Icon ? (
        <div className={`rounded-xl p-2.5 ${TONE_STYLES[tone]}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      ) : null}
      <div className="min-w-0">
        <p className="text-sm text-slate-500">{label}</p>
        <p className="mt-0.5 truncate text-2xl font-semibold text-slate-900">{value}</p>
        {hint ? <p className="mt-0.5 text-xs text-slate-500">{hint}</p> : null}
      </div>
    </div>
  );
  return to ? (
    <Link to={to} className="card block p-4 transition hover:border-primary-300 hover:shadow focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
      {body}
    </Link>
  ) : (
    <div className="card p-4">{body}</div>
  );
}

/** items: [[label, value], ...] rendered as a responsive definition list. */
export function DetailList({ items, cols = 2 }) {
  const colClass = cols === 3 ? 'sm:grid-cols-2 lg:grid-cols-3' : cols === 1 ? '' : 'sm:grid-cols-2';
  return (
    <dl className={`grid grid-cols-1 gap-x-6 gap-y-4 ${colClass}`}>
      {items
        .filter(Boolean)
        .map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
            <dd className="mt-0.5 break-words text-sm text-slate-800">{value === null || value === undefined || value === '' ? '—' : value}</dd>
          </div>
        ))}
    </dl>
  );
}
