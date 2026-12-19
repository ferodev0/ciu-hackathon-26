import { useState } from 'react'
import RoomCard from '../components/RoomCard.jsx'
import { listRooms, resetSim } from '../components/dataAdapter.js'
import { usePoll } from '../components/hooks.js'
import { Card, InlineMessage, STAGES, SimulatedBadge } from '../components/ui.jsx'

export default function OperatorDashboard({ clock, control }) {
  const [msg, setMsg] = useState('')
  const { data: rooms, error } = usePoll(listRooms, [], 1000)

  const run = async (opts) => {
    const res = await control(opts)
    setMsg(res.ok ? '' : res.error)
  }

  const onReset = async () => {
    const res = await resetSim()
    setMsg(res.ok ? '' : res.error)
  }

  const roomList = rooms ?? []
  const totalKw = roomList.reduce((s, r) => s + r.totalKw, 0)
  const totalPeople = roomList.reduce((s, r) => s + r.people, 0)
  const totalCapacity = roomList.reduce((s, r) => s + r.capacity, 0)
  const counts = roomList.reduce((acc, r) => ({ ...acc, [r.stage]: (acc[r.stage] ?? 0) + 1 }), {})
  const dayLabel = clock.dayType === 'exam-week' ? 'Exam-week schedule' : 'Normal-day schedule'

  return (
    <main className="mx-auto w-full max-w-6xl space-y-5 px-3.5 py-5 sm:px-4 sm:py-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Operator dashboard</h1>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            {roomList.length || 8} study spaces · {dayLabel}
          </p>
        </div>
        <SimulatedBadge>SIMULATED CAMPUS · no real device is controlled</SimulatedBadge>
      </header>

      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-3.5">
            <div className="rounded-xl bg-slate-900 dark:border dark:border-slate-700 dark:bg-slate-950 px-4 py-2.5 text-white dark:text-slate-100 shadow-xs">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-slate-300 dark:text-slate-400 uppercase">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${clock.running ? 'bg-emerald-400' : 'bg-slate-500'}`}
                  aria-hidden="true"
                />
                {clock.running ? 'Running' : 'Paused'}
              </div>
              <p className="text-2xl leading-tight font-bold tabular-nums sm:text-3xl">
                {clock.time}
              </p>
            </div>

            <button
              type="button"
              onClick={() => run({ running: !clock.running })}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-bold shadow-xs active:scale-[0.98] ${
                clock.running
                  ? 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700'
                  : 'bg-emerald-600 text-white shadow-emerald-600/20 hover:bg-emerald-700 dark:shadow-emerald-950/40 dark:hover:bg-emerald-500'
              }`}
            >
              {clock.running ? (
                <>
                  <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                    <rect x="6" y="4" width="4" height="16" rx="1" />
                    <rect x="14" y="4" width="4" height="16" rx="1" />
                  </svg>
                  Pause
                </>
              ) : (
                <>
                  <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                  Play
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onReset}
              title="Reset simulation clock and rooms back to 20:00"
              className="rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 px-3 py-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 active:scale-[0.98]"
            >
              Reset
            </button>
          </div>

          <div className="flex flex-col gap-1" role="group" aria-label="Simulation speed">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Speed (sim min / sec)</span>
            <div className="inline-flex rounded-xl bg-slate-100 dark:border dark:border-slate-800 dark:bg-slate-950 p-1">
              {clock.allowedSpeeds.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => run({ speed: s })}
                  aria-pressed={clock.speed === s}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums sm:px-3 sm:text-sm ${
                    clock.speed === s
                      ? 'bg-white text-emerald-700 shadow-2xs dark:bg-slate-800 dark:text-emerald-400 dark:shadow-xs ring-1 ring-slate-200 dark:ring-slate-700'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-5 border-t border-slate-100 dark:border-slate-800 pt-3 sm:border-t-0 sm:pt-0">
            <div className="text-left sm:text-right">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Occupancy now</p>
              <p className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100 sm:text-2xl">
                {totalPeople}
                <span className="ml-1 text-xs font-normal text-slate-400">/ {totalCapacity}</span>
              </p>
            </div>
            <div className="h-8 w-px bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
            <div className="text-left sm:text-right">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total power now</p>
              <p className="text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400 sm:text-2xl">
                {totalKw.toFixed(2)}
                <span className="ml-1 text-xs font-semibold text-emerald-600 dark:text-emerald-300">kW</span>
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
          {['normal', 'warning', 'reduced', 'off'].map((stageKey) => {
            const st = STAGES[stageKey]
            return (
              <span
                key={stageKey}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${st.cls}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} aria-hidden="true" />
                <span className="tabular-nums">{counts[stageKey] ?? 0}</span> {st.label}
              </span>
            )
          })}
        </div>
      </Card>

      <InlineMessage kind="error">{msg || error}</InlineMessage>

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {roomList.map((r) => (
          <RoomCard key={r.id} room={r} />
        ))}
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        Assumptions: warn after 10 min empty, reduce after 15 min, switch off after 20 min. A
        scheduled class or an active Stay blocks automatic control.
      </p>
    </main>
  )
}
