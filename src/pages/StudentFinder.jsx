import { useState } from 'react'
import { listBuildings, nextBestRoom, searchRooms } from '../components/dataAdapter.js'
import { usePoll } from '../components/hooks.js'
import { Card, InlineMessage, PhoneColumn, SimulatedBadge } from '../components/ui.jsx'

const BUILDINGS = listBuildings()

const PRESETS = [
  { minutes: 15, label: 'A · 15 min', sub: 'Up to 7 min walk' },
  { minutes: 5, label: 'B · 5 min', sub: 'Up to 2 min walk' },
]

export default function StudentFinder() {
  const [minutes, setMinutes] = useState(15)
  const [text, setText] = useState('15')
  const [building, setBuilding] = useState(BUILDINGS[0].id)
  const [formError, setFormError] = useState('')
  const [suggestion, setSuggestion] = useState(null) // { checked: true, room: object | null } | null
  const [suggestError, setSuggestError] = useState('')

  const { data: rooms, error } = usePoll(() => searchRooms(minutes, building), [minutes, building], 2000)
  const maxWalk = Math.floor(minutes / 2)

  const pick = (m) => {
    setMinutes(m)
    setText(String(m))
    setFormError('')
    setSuggestion(null)
    setSuggestError('')
  }
  const onType = (value) => {
    setText(value)
    setSuggestion(null)
    setSuggestError('')
    const n = Number(value)
    if (!/^\d+$/.test(value) || n < 1 || n > 60) {
      setFormError('Enter a whole number of minutes from 1 to 60.')
      return
    }
    setFormError('')
    setMinutes(n)
  }

  const onSuggestNextBest = async () => {
    setSuggestError('')
    const res = await nextBestRoom(minutes, building)
    if (res.ok) {
      setSuggestion({ checked: true, room: res.data })
    } else {
      setSuggestError(res.error)
    }
  }

  return (
    <PhoneColumn>
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">Find a study room</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">Comfortable, open, with a free seat</p>
        </div>
        <SimulatedBadge />
      </header>

      <Card className="space-y-3.5">
        <p className="text-sm font-bold text-slate-900 dark:text-slate-100">How long is your break?</p>
        <div className="grid grid-cols-2 gap-2.5">
          {PRESETS.map((p) => {
            const active = minutes === p.minutes
            return (
              <button
                key={p.minutes}
                type="button"
                onClick={() => pick(p.minutes)}
                aria-pressed={active}
                className={`rounded-xl border px-3 py-2.5 text-left active:scale-[0.98] ${
                  active
                    ? 'border-emerald-600 dark:border-emerald-500 bg-emerald-600 text-white shadow-sm shadow-emerald-600/20 dark:shadow-emerald-950/40'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-emerald-300 hover:bg-emerald-50/40 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:border-emerald-500/50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="block text-sm font-bold">{p.label}</span>
                <span className={`block text-[11px] ${active ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'}`}>
                  {p.sub}
                </span>
              </button>
            )
          })}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Custom minutes
            <input
              value={text}
              onChange={(e) => onType(e.target.value)}
              inputMode="numeric"
              maxLength={2}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950 px-3 py-2 text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100"
            />
          </label>
          <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
            I am in building
            <select
              value={building}
              onChange={(e) => {
                setBuilding(e.target.value)
                setSuggestion(null)
                setSuggestError('')
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950 px-3 py-2 text-sm font-medium text-slate-900 dark:text-slate-100"
            >
              {BUILDINGS.map((b) => (
                <option key={b.id} value={b.id} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <InlineMessage kind="error">{formError}</InlineMessage>

        <p className="rounded-lg bg-slate-50 dark:border dark:border-slate-800 dark:bg-slate-950/70 px-3 py-2 text-xs leading-relaxed text-slate-500 dark:text-slate-300">
          Rule: one-way walk is at most half your break (up to{' '}
          <span className="font-semibold text-slate-700 dark:text-slate-100">{maxWalk} min</span>). Occupied rooms rank
          first so students share lit spaces.
        </p>
      </Card>

      <InlineMessage kind="error">{error}</InlineMessage>

      {rooms && (
        <p className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 uppercase">
          {rooms.length} reachable {rooms.length === 1 ? 'room' : 'rooms'}
        </p>
      )}

      {rooms && rooms.length === 0 && !error && (
        <div className="space-y-3">
          <Card className="border-amber-200 bg-amber-50/50 dark:border-amber-500/40 dark:bg-amber-950/30 text-center">
            <p className="text-base font-bold text-slate-900 dark:text-slate-100">No room reachable</p>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              With a {minutes}-minute break you can walk at most {maxWalk} min each way, and no
              open, comfortable room with a free seat is that close.
            </p>
            <button
              type="button"
              onClick={onSuggestNextBest}
              className="mt-3.5 inline-flex items-center justify-center rounded-xl bg-slate-900 dark:bg-slate-100 px-4 py-2.5 text-xs font-bold text-white dark:text-slate-950 shadow-xs hover:bg-slate-800 dark:hover:bg-white active:scale-[0.98] sm:text-sm"
            >
              Suggest next best room
            </button>
          </Card>

          <InlineMessage kind="error">{suggestError}</InlineMessage>

          {suggestion?.checked && !suggestion.room && (
            <InlineMessage kind="info">
              No open study rooms with free seats are available anywhere on campus right now.
            </InlineMessage>
          )}

          {suggestion?.room && (
            <Card className="border-amber-300 bg-white dark:border-amber-500/50 dark:bg-slate-900 ring-1 ring-amber-200/80 dark:ring-amber-500/25">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="mb-1.5 inline-block rounded-full bg-amber-100 dark:bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-amber-900 uppercase dark:text-amber-300 dark:uppercase dark:ring-1 dark:ring-amber-500/30">
                    Next best · +{suggestion.room.extraWalkMinutes} min over limit
                  </span>
                  <p className="truncate text-lg font-bold text-slate-900 dark:text-slate-100">
                    Room {suggestion.room.name}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {suggestion.room.buildingName} · Floor {suggestion.room.floor}
                  </p>
                </div>
                <div className="shrink-0 rounded-xl bg-amber-50 dark:bg-amber-500/15 px-3 py-1.5 text-right ring-1 ring-amber-200 dark:ring-amber-500/30">
                  <p className="text-base font-bold tabular-nums text-amber-900 dark:text-amber-300">
                    {suggestion.room.walkMinutes} min
                  </p>
                  <p className="text-[11px] font-medium tabular-nums text-amber-800 dark:text-amber-200">
                    {suggestion.room.freeSeats}{' '}
                    {suggestion.room.freeSeats === 1 ? 'seat' : 'seats'} free
                  </p>
                </div>
              </div>
              <p className="mt-3 rounded-lg bg-slate-50 dark:border dark:border-slate-800 dark:bg-slate-950/70 px-3 py-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                {suggestion.room.note}
              </p>
              {suggestion.room.recommendedBreakMinutes > minutes && (
                <button
                  type="button"
                  onClick={() => pick(suggestion.room.recommendedBreakMinutes)}
                  className="mt-3 w-full rounded-xl border border-emerald-300 bg-emerald-50 dark:border-emerald-500/40 dark:bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-100 dark:text-emerald-200 dark:hover:bg-emerald-500/25"
                >
                  Switch break to {suggestion.room.recommendedBreakMinutes} min
                </button>
              )}
            </Card>
          )}
        </div>
      )}

      <ul className="space-y-3">
        {(rooms ?? []).map((r, i) => {
          const isBest = i === 0
          return (
            <li key={r.roomId}>
              <Card
                className={
                  isBest
                    ? 'border-emerald-300 dark:border-emerald-500/50 bg-gradient-to-br from-white to-emerald-50/40 dark:from-slate-900 dark:to-emerald-950/40 ring-1 ring-emerald-200/70 dark:ring-emerald-500/25'
                    : ''
                }
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {isBest && (
                      <span className="mb-1.5 inline-block rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase">
                        Best match
                      </span>
                    )}
                    <p className="truncate text-lg font-bold text-slate-900 dark:text-slate-100">Room {r.name}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {r.buildingName} · Floor {r.floor}
                    </p>
                  </div>
                  <div className="shrink-0 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 px-3 py-1.5 text-right ring-1 ring-emerald-200/70 dark:ring-emerald-500/30">
                    <p className="text-base font-bold tabular-nums text-emerald-800 dark:text-emerald-300">
                      {r.walkMinutes} min
                    </p>
                    <p className="text-[11px] font-medium tabular-nums text-emerald-700 dark:text-emerald-200">
                      {r.freeSeats} {r.freeSeats === 1 ? 'seat' : 'seats'} free
                    </p>
                  </div>
                </div>
                <p className="mt-3 rounded-lg bg-slate-50 dark:border dark:border-slate-800 dark:bg-slate-950/70 px-3 py-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">Why:</span> {r.reason}
                </p>
              </Card>
            </li>
          )
        })}
      </ul>
    </PhoneColumn>
  )
}
