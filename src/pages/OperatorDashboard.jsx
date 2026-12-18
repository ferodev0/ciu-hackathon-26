import { useState } from 'react'
import RoomCard from '../components/RoomCard.jsx'
import { SPEED_OPTIONS, listRooms } from '../components/dataAdapter.js'
import { usePoll } from '../components/hooks.js'
import { Card, InlineMessage, SimulatedBadge } from '../components/ui.jsx'

export default function OperatorDashboard({ clock, control }) {
  const [msg, setMsg] = useState('')
  const { data: rooms, error } = usePoll(listRooms, [], 1000)

  const run = async (opts) => {
    const res = await control(opts)
    setMsg(res.ok ? '' : res.error)
  }

  const totalKw = (rooms ?? []).reduce((s, r) => s + r.totalKw, 0)
  const counts = (rooms ?? []).reduce((acc, r) => ({ ...acc, [r.stage]: (acc[r.stage] ?? 0) + 1 }), {})

  return (
    <main className="mx-auto w-full max-w-6xl space-y-4 px-4 py-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-slate-900">Operator dashboard</h1>
        <SimulatedBadge>SIMULATED CAMPUS · fake data, no real device is controlled</SimulatedBadge>
      </header>

      <Card className="flex flex-wrap items-center gap-4">
        <div>
          <p className="text-xs text-slate-500">Simulation clock</p>
          <p className="text-3xl font-bold tabular-nums text-slate-900">{clock.time}</p>
        </div>
        <button
          type="button"
          onClick={() => run({ running: !clock.running })}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white"
        >
          {clock.running ? 'Pause' : 'Play'}
        </button>
        <div className="flex items-center gap-1" role="group" aria-label="Simulation speed">
          <span className="mr-1 text-xs text-slate-500">Speed (sim min per second)</span>
          {SPEED_OPTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => run({ speed: s })}
              aria-pressed={clock.speed === s}
              className={`rounded-lg border px-2.5 py-1.5 text-sm font-semibold ${
                clock.speed === s ? 'border-emerald-600 bg-emerald-50 text-emerald-800' : 'border-slate-300 text-slate-600'
              }`}
            >
              {s}x
            </button>
          ))}
        </div>
        <div className="ml-auto text-right">
          <p className="text-xs text-slate-500">Total power now</p>
          <p className="text-2xl font-bold tabular-nums text-slate-900">{totalKw.toFixed(2)} kW</p>
        </div>
      </Card>

      <InlineMessage kind="error">{msg || error}</InlineMessage>

      <p className="text-sm text-slate-600">
        {['normal', 'warning', 'reduced', 'off'].map((s) => `${counts[s] ?? 0} ${s}`).join(' · ')}
      </p>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(rooms ?? []).map((r) => (
          <RoomCard key={r.id} room={r} />
        ))}
      </div>

      <p className="text-xs text-slate-500">
        Assumptions: warn after 10 min empty, reduce after 15, off after 20. A scheduled class or a Stay blocks automatic control.
      </p>
    </main>
  )
}
