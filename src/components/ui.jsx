import { useI18n } from '../context/AppPreferencesContext.jsx'

export const STAGES = {
  normal: {
    label: 'Normal',
    cls: 'bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30',
    dot: 'bg-emerald-500 dark:bg-emerald-400',
    bar: 'bg-emerald-500',
    accentBorder: 'border-t-emerald-500',
  },
  warning: {
    label: 'Warning',
    cls: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30',
    dot: 'bg-amber-500 dark:bg-amber-400',
    bar: 'bg-amber-500',
    accentBorder: 'border-t-amber-500',
  },
  reduced: {
    label: 'Reduced',
    cls: 'bg-orange-50 text-orange-800 ring-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:ring-orange-500/30',
    dot: 'bg-orange-500 dark:bg-orange-400',
    bar: 'bg-orange-500',
    accentBorder: 'border-t-orange-500',
  },
  off: {
    label: 'Off',
    cls: 'bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
    dot: 'bg-slate-400',
    bar: 'bg-slate-400 dark:bg-slate-500',
    accentBorder: 'border-t-slate-400 dark:border-t-slate-600',
  },
}

export function BrandMark({ className = 'h-7 w-7' }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-xs dark:shadow-emerald-950/40 ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="h-4 w-4"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M13 2L4.5 13H12l-1 9 8.5-11H12l1-9z" />
      </svg>
    </span>
  )
}

export function StageBadge({ stage }) {
  const { t } = useI18n()
  const s = STAGES[stage] ?? STAGES.normal
  const label = t.stages[stage] ?? s.label
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${s.cls}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden="true" />
      {label}
    </span>
  )
}

export function SimulatedBadge({ children }) {
  const { t } = useI18n()
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-slate-300 bg-white/90 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-slate-600 shadow-2xs dark:border-slate-600 dark:bg-slate-900/90 dark:text-slate-200">
      <span className="h-1.5 w-1.5 rounded-full bg-amber-400" aria-hidden="true" />
      {children ?? t.common.simulated}
    </span>
  )
}

export function EstimateTag() {
  const { t } = useI18n()
  return (
    <span className="ml-1.5 inline-block rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-slate-600 uppercase dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
      {t.common.estimate}
    </span>
  )
}

// In-page message (replaces alert/confirm). kind: info | error | success
export function InlineMessage({ kind = 'info', children }) {
  const cls = {
    info: 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200',
    error:
      'border-red-200 bg-red-50 text-red-800 dark:border-red-500/40 dark:bg-red-950/60 dark:text-red-200',
    success:
      'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/60 dark:text-emerald-200',
  }[kind]
  if (!children) return null
  return (
    <p
      role={kind === 'error' ? 'alert' : 'status'}
      className={`rounded-xl border px-3.5 py-2.5 text-sm leading-snug ${cls}`}
    >
      {children}
    </p>
  )
}

export function Card({ children, className = '' }) {
  return (
    <section
      className={`rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-5 dark:border-slate-800 dark:bg-slate-900 dark:shadow-sm dark:shadow-black/25 ${className}`}
    >
      {children}
    </section>
  )
}

// Phone-width centered column for phone screens
export function PhoneColumn({ children }) {
  return <div className="mx-auto w-full max-w-[440px] space-y-4 px-3.5 py-5 sm:px-4">{children}</div>
}
