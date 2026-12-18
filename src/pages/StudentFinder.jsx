import { useState } from 'react'
import { listBuildings, searchRooms } from '../components/dataAdapter.js'

const BUILDINGS = listBuildings()
import { usePoll } from '../components/hooks.js'
import { Card, InlineMessage, PhoneColumn, SimulatedBadge } from '../components/ui.jsx'

const PRESETS = [
  { minutes: 15, label: 'A: 15-minute break' },
  { minutes: 5, label: 'B: 5-minute break' },
]

export default function StudentFinder() {
  const [minutes, setMinutes] = useState(15)
  const [text, setText] = useState('15')
  const [building, setBuilding] = useState(BUILDINGS[0].id)
  const [formError, setFormError] = useState('')

  const { data: rooms, error } = usePoll(() => searchRooms(minutes, building), [minutes, building], 2000)
  const maxWalk = Math.floor(minutes / 2)

  const pick = (m) => {
    setMinutes(m)
    setText(String(m))
    setFormError('')
  }
  const onType = (value) => {
    setText(value)
    const n = Number(value)
    if (!/^\d+$/.test(value) || n < 1 || n > 60) {
      setFormError('Enter a whole number of minutes from 1 to 60.')
      return
    }
    setFormError('')
    setMinutes(n)
  }

  return (
    <PhoneColumn>
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-900">Find a study room</h1>
        <SimulatedBadge />
      </header>

      <Card className="space-y-3">
        <p className="text-sm font-medium text-slate-700">How long is your break?</p>
        <div className="grid grid-cols-2 gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.minutes}
              type="button"
              onClick={() => pick(p.minutes)}
              aria-pressed={minutes === p.minutes}
              className={`rounded-lg border px-3 py-2 text-sm font-semibold ${
                minutes === p.minutes ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300 bg-white text-slate-700'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex items-end gap-3">
          <label className="flex-1 text-xs text-slate-600">
            Custom minutes
            <input
              value={text}
              onChange={(e) => onType(e.target.value)}
              inputMode="numeric"
              maxLength={2}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base text-slate-900"
            />
          </label>
          <label className="flex-1 text-xs text-slate-600">
            I am in building
            <select
              value={building}
              onChange={(e) => setBuilding(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900"
            >
              {BUILDINGS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <InlineMessage kind="error">{formError}</InlineMessage>
        <p className="text-xs text-slate-500">
          Assumption: one-way walk must be at most half your break, so up to {maxWalk} min. Rooms must be open, comfortable and have a free seat.
        </p>
      </Card>

      <InlineMessage kind="error">{error}</InlineMessage>

      {rooms && rooms.length === 0 && !error && (
        <Card>
          <p className="font-semibold text-slate-800">No room reachable</p>
          <p className="mt-1 text-sm text-slate-600">
            With a {minutes}-minute break you can walk at most {maxWalk} min each way, and no open, comfortable room with a free seat is that close.
            Try a longer break or a different starting building.
          </p>
        </Card>
      )}

      <ul className="space-y-3">
        {(rooms ?? []).map((r, i) => (
          <li key={r.roomId}>
            <Card>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-lg font-bold text-slate-900">
                    {i === 0 && <span className="mr-2 rounded bg-emerald-100 px-1.5 py-0.5 text-xs font-bold text-emerald-800">Best</span>}
                    Room {r.name}
                  </p>
                  <p className="text-sm text-slate-600">{r.buildingName}, floor {r.floor}</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-emerald-700">{r.walkMinutes} min</p>
                  <p className="text-xs text-slate-500">{r.freeSeats} free seats</p>
                </div>
              </div>
              <p className="mt-2 text-sm text-slate-700">Why: {r.reason}</p>
            </Card>
          </li>
        ))}
      </ul>
    </PhoneColumn>
  )
}
