import { AlertTriangle, CheckCircle2, Info, Loader2, Package } from 'lucide-react';
import { humanize } from '../../utils/format';

export function Spinner({ className = 'h-5 w-5', label = 'Loading' }) {
  return (
    <span role="status" className="inline-flex items-center">
      <Loader2 className={`animate-spin text-primary-600 ${className}`} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export function PageLoader({ label = 'Loading...' }) {
  return (
    <div className="flex min-h-[200px] items-center justify-center gap-3 text-sm text-slate-500">
      <Spinner />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ title = 'Nothing here yet', message, action, icon: Icon = Package }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 rounded-full bg-slate-100 p-3">
        <Icon className="h-6 w-6 text-slate-400" aria-hidden="true" />
      </div>
      <p className="font-medium text-slate-700">{title}</p>
      {message ? <p className="mt-1 max-w-md text-sm text-slate-500">{message}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ error, onRetry, title = 'Could not load data' }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center" role="alert">
      <div className="mb-3 rounded-full bg-red-50 p-3">
        <AlertTriangle className="h-6 w-6 text-red-500" aria-hidden="true" />
      </div>
      <p className="font-medium text-slate-800">{error?.status === 403 ? 'Access denied' : title}</p>
      <p className="mt-1 max-w-md text-sm text-slate-500">{error?.message || 'An unexpected error occurred.'}</p>
      {onRetry && error?.status !== 403 ? (
        <button type="button" className="btn-secondary btn-sm mt-4" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  );
}

const ALERT_STYLES = {
  info: { icon: Info, className: 'border-sky-200 bg-sky-50 text-sky-800' },
  success: { icon: CheckCircle2, className: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
  warning: { icon: AlertTriangle, className: 'border-amber-200 bg-amber-50 text-amber-800' },
  error: { icon: AlertTriangle, className: 'border-red-200 bg-red-50 text-red-800' },
};

export function Alert({ variant = 'info', title, children, className = '' }) {
  const { icon: Icon, className: styles } = ALERT_STYLES[variant];
  return (
    <div className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${styles} ${className}`} role={variant === 'error' ? 'alert' : 'note'}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={title ? 'mt-0.5' : ''}>{children}</div> : null}
      </div>
    </div>
  );
}

const TONES = {
  gray: 'bg-slate-100 text-slate-700 ring-slate-200',
  blue: 'bg-sky-50 text-sky-700 ring-sky-200',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  yellow: 'bg-amber-50 text-amber-800 ring-amber-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
  purple: 'bg-violet-50 text-violet-700 ring-violet-200',
  teal: 'bg-primary-50 text-primary-700 ring-primary-200',
};

export function Badge({ tone = 'gray', children, className = '' }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${TONES[tone]} ${className}`}>{children}</span>;
}

const STATUS_TONES = {
  SCHEDULED: 'blue',
  CHECKED_IN: 'purple',
  COMPLETED: 'green',
  CANCELLED: 'gray',
  NO_SHOW: 'red',
  WAITING: 'yellow',
  IN_CONSULTATION: 'purple',
  REQUESTED: 'yellow',
  SAMPLE_COLLECTED: 'blue',
  IN_PROGRESS: 'purple',
  PENDING: 'yellow',
  PARTIALLY_DISPENSED: 'blue',
  DISPENSED: 'green',
  UNPAID: 'red',
  PARTIALLY_PAID: 'yellow',
  PAID: 'green',
  ADMITTED: 'purple',
  DISCHARGED: 'green',
  ACTIVE: 'green',
  INACTIVE: 'gray',
  ON_LEAVE: 'yellow',
  APPROVED: 'green',
  REJECTED: 'red',
  PRESENT: 'green',
  ABSENT: 'red',
  LATE: 'yellow',
  HALF_DAY: 'blue',
  URGENT: 'red',
  ROUTINE: 'gray',
};

export function StatusBadge({ status, label }) {
  if (!status) return <span className="text-slate-400">—</span>;
  return <Badge tone={STATUS_TONES[status] || 'gray'}>{label || humanize(status)}</Badge>;
}

export function ActiveBadge({ active }) {
  return <Badge tone={active ? 'green' : 'gray'}>{active ? 'Active' : 'Inactive'}</Badge>;
}
