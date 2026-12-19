import { useState } from 'react'
import { impact } from '../components/dataAdapter.js'
import { usePoll } from '../components/hooks.js'
import { Card, EstimateTag, InlineMessage, SimulatedBadge } from '../components/ui.jsx'

function CompareBar({ label, without, withSys, unit }) {
  const max = Math.max(without, withSys, 1)
  const withoutPct = Math.round((without / max) * 100)
  const withPct = Math.round((withSys / max) * 100)
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200">
        <span>
          {label}
          <EstimateTag />
        </span>
        <span className="tabular-nums text-slate-500 dark:text-slate-400">
          {without} → <strong className="text-emerald-700 dark:text-emerald-400">{withSys} {unit}</strong>
        </span>
      </div>
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span className="w-14 shrink-0 text-[11px] text-slate-500 dark:text-slate-400">Without</span>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div className="h-full rounded-full bg-slate-400 dark:bg-slate-500" style={{ width: `${withoutPct}%` }} />
          </div>
          <span className="w-16 shrink-0 text-right text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
            {without} {unit}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-14 shrink-0 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">With</span>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-emerald-50 dark:bg-emerald-950/70">
            <div className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500" style={{ width: `${withPct}%` }} />
          </div>
          <span className="w-16 shrink-0 text-right text-[11px] font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {withSys} {unit}
          </span>
        </div>
      </div>
    </div>
  )
}

function CopyLine({ title, text }) {
  const [status, setStatus] = useState('')
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setStatus('Copied')
      setTimeout(() => setStatus(''), 2000)
    } catch {
      setStatus('Select and copy manually')
    }
  }
  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/70 p-3.5">
      <div>
        <p className="text-[11px] font-bold tracking-wide text-slate-500 dark:text-slate-400 uppercase">{title}</p>
        <p className="mt-1.5 select-all text-sm leading-relaxed text-slate-800 dark:text-slate-200">{text}</p>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={copy}
          className="rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          Copy text
        </button>
        {status && (
          <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400" role="status">
            {status}
          </span>
        )}
      </div>
    </div>
  )
}

export default function Impact() {
  const { data, error } = usePoll(() => impact(), [], 5000)

  if (!data) {
    return (
      <main className="mx-auto w-full max-w-5xl space-y-4 px-3.5 py-5 sm:px-4 sm:py-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Impact</h1>
        <InlineMessage kind={error ? 'error' : 'info'}>{error || 'Loading estimates…'}</InlineMessage>
      </main>
    )
  }

  const { without, with: withSys, savings, summaryTexts: t } = data

  return (
    <main className="mx-auto w-full max-w-5xl space-y-5 px-3.5 py-5 sm:px-4 sm:py-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Impact: with vs without
          </h1>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400 capitalize">
            {data.scenario} scenario · ~{data.openHours} open hours per day
          </p>
        </div>
        <SimulatedBadge>SIMULATED · all numbers are estimates</SimulatedBadge>
      </header>

      {/* Hero savings KPI strip */}
      <div className="grid gap-3.5 sm:grid-cols-3">
        <div className="rounded-2xl dark:border dark:border-emerald-500/40 bg-emerald-600 p-4 text-white shadow-sm shadow-emerald-600/20 dark:shadow-emerald-950/40 sm:p-5">
          <p className="text-xs font-semibold text-emerald-100 uppercase">
            Electricity saved <span className="opacity-80">(est.)</span>
          </p>
          <p className="mt-1.5 text-3xl font-bold tabular-nums">
            {savings.kwhPerDay} <span className="text-base font-medium">kWh/day</span>
          </p>
          <p className="mt-1 text-xs text-emerald-100">{savings.percent}% reduction net of AI server</p>
        </div>

        <Card>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">
            CO2e avoided <EstimateTag />
          </p>
          <p className="mt-1.5 text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            ≈ {savings.co2eKgPerDay} <span className="text-base font-medium text-slate-500 dark:text-slate-400">kg/day</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Based on assumed grid emission factor</p>
        </Card>

        <Card>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">
            Student time saved <EstimateTag />
          </p>
          <p className="mt-1.5 text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {savings.studentMinutes} <span className="text-base font-medium text-slate-500 dark:text-slate-400">min</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Scenario A: {withSys.studentMinutes} min vs {without.studentMinutes} min searching
          </p>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Environmental comparison</h2>
          <CompareBar
            label="Electricity per day"
            without={without.kwhPerDay}
            withSys={withSys.kwhPerDay}
            unit="kWh"
          />
          <CompareBar
            label="CO2e per day"
            without={without.co2eKgPerDay}
            withSys={withSys.co2eKgPerDay}
            unit="kg"
          />
          <p className="border-t border-slate-100 dark:border-slate-800 pt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Net of the local AI server ({withSys.aiServerKwhPerDay} kWh/day). {data.aiServerNote}
          </p>
        </Card>

        <Card className="space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Student comparison (time to reach a seat)
          </h2>
          <CompareBar
            label="Scenario A (15-min break)"
            without={without.studentMinutes}
            withSys={withSys.studentMinutes}
            unit="min"
          />
          <div className="rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/70 p-3 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
            {t.scenarioB}
          </div>
          <p className="border-t border-slate-100 dark:border-slate-800 pt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Without: walking rooms in a fixed building order until one has a free seat. With:
            walking time to the top Student Finder result.
          </p>
        </Card>
      </div>

      <Card className="space-y-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Short texts for the Project Summary form
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Ready to copy directly into <code>Project_Summary.pdf</code>.
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <CopyLine title="Scenario A" text={t.scenarioA} />
          <CopyLine title="Scenario B" text={t.scenarioB} />
          <CopyLine title="Student benefit" text={t.studentBenefit} />
          <CopyLine title="Environmental benefit" text={t.environmentalBenefit} />
        </div>
      </Card>

      <Card>
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Assumptions &amp; limitation</h2>
        <ul className="mt-2.5 grid gap-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300 sm:grid-cols-2">
          <li className="rounded-lg bg-slate-50 dark:border dark:border-slate-800/80 dark:bg-slate-950/70 px-3 py-2 text-xs">
            <span className="font-semibold text-slate-900 dark:text-slate-100">Baseline:</span> Without the system,
            devices in open rooms stay on for the whole open window.
          </li>
          {data.assumptions.map((a) => (
            <li key={a.key} className="rounded-lg bg-slate-50 dark:border dark:border-slate-800/80 dark:bg-slate-950/70 px-3 py-2 text-xs">
              <span className="font-semibold text-slate-900 dark:text-slate-100">{a.label}:</span> {a.value}
            </li>
          ))}
          <li className="rounded-lg bg-amber-50/70 dark:border dark:border-amber-500/30 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-950 dark:text-amber-200 sm:col-span-2">
            <span className="font-semibold">Limitation:</span> Sensors, smart plugs and projector
            commands are simulated. Real rooms need device-specific control.
          </li>
        </ul>
      </Card>
    </main>
  )
}
