import { useState } from 'react'
import AlertItem from '../components/AlertItem.jsx'
import { listAlerts } from '../components/dataAdapter.js'
import { usePoll } from '../components/hooks.js'
import { InlineMessage, SimulatedBadge } from '../components/ui.jsx'

export default function Alerts({ role }) {
  const [version, setVersion] = useState(0) // bump to reload after an acknowledge
  const { data: alerts, error } = usePoll(listAlerts, [version], 3000)

  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-slate-900">Alerts</h1>
        <SimulatedBadge>SIMULATED · fake readings, notifications shown only here</SimulatedBadge>
      </header>
      <p className="text-sm text-slate-600">
        An Isolation Forest flags unusual power use. A small local language model, or a template when it is not running, explains each alert in plain English.
      </p>

      <InlineMessage kind="error">{error}</InlineMessage>

      {alerts && alerts.length === 0 && <InlineMessage>No unusual power use found right now.</InlineMessage>}

      <div className="space-y-3">
        {(alerts ?? []).map((a) => (
          <AlertItem key={a.id} alert={a} role={role} onChanged={() => setVersion((v) => v + 1)} />
        ))}
      </div>
    </main>
  )
}
