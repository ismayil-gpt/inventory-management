// Small shared presentational helpers used across pages.

export function Spinner({ className = '' }) {
  return (
    <svg className={`animate-spin ${className}`} width="20" height="20" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}

/** Consistent loading / error / empty states for data screens. */
export function DataState({ loading, error, empty, emptyText = 'No records found.', children }) {
  if (loading)
    return (
      <div className="flex items-center justify-center gap-3 py-16 text-slate-500">
        <Spinner /> Loading…
      </div>
    );
  if (error)
    return (
      <div className="m-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
        {error}
      </div>
    );
  if (empty)
    return (
      <div className="py-16 text-center text-sm text-slate-400">
        <div className="mb-2 text-3xl">📭</div>
        {emptyText}
      </div>
    );
  return children;
}

const BADGE_STYLES = {
  // Purchase order statuses
  Draft: 'bg-slate-100 text-slate-600',
  Sent: 'bg-blue-100 text-blue-700',
  'Partially Received': 'bg-amber-100 text-amber-700',
  Received: 'bg-green-100 text-green-700',
  Closed: 'bg-slate-200 text-slate-600',
  // Sales order statuses
  Confirmed: 'bg-blue-100 text-blue-700',
  Fulfilled: 'bg-green-100 text-green-700',
  Cancelled: 'bg-red-100 text-red-700',
  // Generic
  high: 'bg-red-100 text-red-700',
  medium: 'bg-amber-100 text-amber-700',
  low: 'bg-green-100 text-green-700',
  admin: 'bg-purple-100 text-purple-700',
  manager: 'bg-blue-100 text-blue-700',
  staff: 'bg-slate-100 text-slate-600',
};

export function Badge({ children, tone }) {
  const style = BADGE_STYLES[tone ?? children] || 'bg-slate-100 text-slate-600';
  return <span className={`badge ${style}`}>{children}</span>;
}

export function Modal({ open, onClose, title, children, footer, wide }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4">
      <div className={`card my-8 w-full ${wide ? 'max-w-3xl' : 'max-w-lg'}`}>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <h3 className="text-lg font-semibold text-slate-800">{title}</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600" aria-label="Close">
            ✕
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export const fmtMoney = (n) =>
  (n ?? 0).toLocaleString('en-US', { style: 'currency', currency: 'AED', maximumFractionDigits: 0 });
export const fmtNum = (n) => (n ?? 0).toLocaleString('en-US');
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
