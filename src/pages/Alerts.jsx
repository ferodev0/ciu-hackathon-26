import { useState } from 'react'
import AlertItem from '../components/AlertItem.jsx'
import { listAlerts } from '../components/dataAdapter.js'
import { usePoll } from '../components/hooks.js'
import { InlineMessage, SimulatedBadge } from '../components/ui.jsx'

export default function Alerts({ role }) {
  const [version, setVersion] = useState(0) // bump to reload after an acknowledge
  const { data: alerts, error } = usePoll(listAlerts, [version], 3000)

  const list = alerts ?? []
  const openCount = list.filter((a) => a.status === 'open').length
  const ackCount = list.length - openCount

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 px-3.5 py-5 sm:px-4 sm:py-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Alerts</h1>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            <span className="font-semibold text-red-700 dark:text-red-400 tabular-nums">{openCount} open</span>
            {' · '}
            <span className="text-slate-500 dark:text-slate-400 tabular-nums">{ackCount} acknowledged</span>
          </p>
        </div>
        <SimulatedBadge>SIMULATED · notifications shown only here</SimulatedBadge>
      </header>

      <div className="rounded-xl border border-slate-200/80 bg-white/80 dark:border-slate-800 dark:bg-slate-900/90 px-4 py-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        An <span className="font-semibold text-slate-800 dark:text-slate-100">Isolation Forest</span> flags unusual
        power use or sensor disagreements. A{' '}
        <span className="font-semibold text-slate-800 dark:text-slate-100">small local language model</span> (or a
        template when offline) explains each alert in plain English.
      </div>

      <InlineMessage kind="error">{error}</InlineMessage>

      {alerts && alerts.length === 0 && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/30 dark:bg-emerald-950/40 p-6 text-center">
          <p className="text-base font-bold text-emerald-900 dark:text-emerald-200">All rooms look normal</p>
          <p className="mt-1 text-sm text-emerald-800 dark:text-emerald-300">No unusual power use detected right now.</p>
        </div>
      )}

      <div className="space-y-3.5">
        {list.map((a) => (
          <AlertItem key={a.id} alert={a} role={role} onChanged={() => setVersion((v) => v + 1)} />
        ))}
      </div>
    </main>
  )
}
