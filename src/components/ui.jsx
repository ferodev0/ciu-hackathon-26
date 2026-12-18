export const STAGES = {
  normal: { label: 'Normal', cls: 'bg-emerald-100 text-emerald-800 ring-emerald-300', dot: 'bg-emerald-500' },
  warning: { label: 'Warning', cls: 'bg-amber-100 text-amber-800 ring-amber-300', dot: 'bg-amber-500' },
  reduced: { label: 'Reduced', cls: 'bg-orange-100 text-orange-800 ring-orange-300', dot: 'bg-orange-500' },
  off: { label: 'Off', cls: 'bg-slate-200 text-slate-700 ring-slate-300', dot: 'bg-slate-500' },
}

export function StageBadge({ stage }) {
  const s = STAGES[stage] ?? STAGES.normal
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${s.cls}`}>
      <span className={`h-2 w-2 rounded-full ${s.dot}`} aria-hidden="true" />
      {s.label}
    </span>
  )
}

export function SimulatedBadge({ children = 'SIMULATED' }) {
  return (
    <span className="inline-flex items-center rounded border border-dashed border-slate-400 bg-white px-2 py-0.5 text-[11px] font-bold tracking-wide text-slate-600">
      {children}
    </span>
  )
}

export function EstimateTag() {
  return <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-500">estimate</span>
}

// In-page message (replaces alert/confirm). kind: info | error | success
export function InlineMessage({ kind = 'info', children }) {
  const cls = {
    info: 'border-slate-300 bg-slate-50 text-slate-700',
    error: 'border-red-300 bg-red-50 text-red-800',
    success: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  }[kind]
  if (!children) return null
  return (
    <p role={kind === 'error' ? 'alert' : 'status'} className={`rounded-lg border px-3 py-2 text-sm ${cls}`}>
      {children}
    </p>
  )
}

export function Card({ children, className = '' }) {
  return <section className={`rounded-xl border border-slate-200 bg-white p-4 shadow-sm ${className}`}>{children}</section>
}

// Phone-width centered column for phone screens
export function PhoneColumn({ children }) {
  return <div className="mx-auto w-full max-w-[430px] space-y-4 px-3 py-4">{children}</div>
}
