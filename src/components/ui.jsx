export const STAGES = {
  normal: {
    label: 'Normal',
    cls: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30',
    dot: 'bg-emerald-400',
    bar: 'bg-emerald-500',
    accentBorder: 'border-t-emerald-500',
  },
  warning: {
    label: 'Warning',
    cls: 'bg-amber-500/15 text-amber-300 ring-amber-500/30',
    dot: 'bg-amber-400',
    bar: 'bg-amber-500',
    accentBorder: 'border-t-amber-500',
  },
  reduced: {
    label: 'Reduced',
    cls: 'bg-orange-500/15 text-orange-300 ring-orange-500/30',
    dot: 'bg-orange-400',
    bar: 'bg-orange-500',
    accentBorder: 'border-t-orange-500',
  },
  off: {
    label: 'Off',
    cls: 'bg-slate-800 text-slate-300 ring-slate-700',
    dot: 'bg-slate-400',
    bar: 'bg-slate-500',
    accentBorder: 'border-t-slate-600',
  },
}

export function BrandMark({ className = 'h-7 w-7' }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-xs shadow-emerald-950/40 ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M13 2L4.5 13H12l-1 9 8.5-11H12l1-9z" />
      </svg>
    </span>
  )
}

export function StageBadge({ stage }) {
  const s = STAGES[stage] ?? STAGES.normal
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${s.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden="true" />
      {s.label}
    </span>
  )
}

export function SimulatedBadge({ children = 'SIMULATED' }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-slate-600 bg-slate-900/90 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-slate-200 shadow-2xs">
      <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" />
      {children}
    </span>
  )
}

export function EstimateTag() {
  return (
    <span className="ml-1.5 inline-block rounded-md border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-slate-300 uppercase">
      estimate
    </span>
  )
}

// In-page message (replaces alert/confirm). kind: info | error | success
export function InlineMessage({ kind = 'info', children }) {
  const cls = {
    info: 'border-slate-700 bg-slate-900 text-slate-200',
    error: 'border-red-500/40 bg-red-950/60 text-red-200',
    success: 'border-emerald-500/40 bg-emerald-950/60 text-emerald-200',
  }[kind]
  if (!children) return null
  return (
    <p role={kind === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-3.5 py-2.5 text-sm leading-snug ${cls}`}>
      {children}
    </p>
  )
}

export function Card({ children, className = '' }) {
  return (
    <section
      className={`rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-sm shadow-black/25 sm:p-5 ${className}`}
    >
      {children}
    </section>
  )
}

// Phone-width centered column for phone screens
export function PhoneColumn({ children }) {
  return <div className="mx-auto w-full max-w-[440px] space-y-4 px-3.5 py-5 sm:px-4">{children}</div>
}
