import { useState } from 'react'
import { STAY_OPTIONS, listRooms, stay } from '../components/dataAdapter.js'
import { usePoll } from '../components/hooks.js'
import { Card, InlineMessage, PhoneColumn, SimulatedBadge, StageBadge } from '../components/ui.jsx'

const MESSAGES = {
  normal: 'Everything is on. Lights, air conditioning and projector stay as they are.',
  warning: 'This room looks empty. Press Stay if you are still using it, or devices will be reduced soon.',
  reduced: 'Devices are reduced to save energy. Press Stay to restore them before they switch off.',
  off: 'Devices are switched off. Pressing Stay will keep the room available.',
}

export default function RoomPanel({ role }) {
  const [picked, setRoomId] = useState('')
  const [notice, setNotice] = useState(null)
  const { data: rooms, error } = usePoll(listRooms, [], 1000)
  const roomId = picked || rooms?.[0]?.id || ''
  const room = rooms?.find((r) => r.id === roomId)

  const onStay = async (minutes) => {
    const res = await stay(roomId, minutes, role)
    setNotice(res.ok ? { kind: 'success', text: `Staying ${minutes} minutes. Automatic control is paused until ${res.data.until}.` } : { kind: 'error', text: res.error })
  }

  const urgent = room && (room.stage === 'warning' || room.stage === 'reduced')

  return (
    <PhoneColumn>
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-900">Room panel</h1>
        <SimulatedBadge />
      </header>

      <label className="block text-xs text-slate-600">
        This room
        <select
          value={roomId}
          onChange={(e) => {
            setRoomId(e.target.value)
            setNotice(null)
          }}
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900"
        >
          {(rooms ?? []).map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} ({r.buildingName})
            </option>
          ))}
        </select>
      </label>

      <InlineMessage kind="error">{error}</InlineMessage>

      {room && (
        <>
          <Card className={urgent ? 'ring-2 ring-amber-400' : ''}>
            <div className="flex items-center justify-between">
              <p className="text-lg font-bold text-slate-900">Room {room.name}</p>
              <StageBadge stage={room.stage} />
            </div>
            <p className="mt-2 text-sm text-slate-600">
              {room.people} {room.people === 1 ? 'person' : 'people'} inside (from {room.source})
            </p>
            {room.stayUntil && <p className="mt-1 text-sm font-semibold text-emerald-700">Stay active until {room.stayUntil}</p>}
            {room.minutesToNextStage != null && !room.stayUntil && (
              <p className="mt-3 text-3xl font-bold tabular-nums text-slate-900">
                {room.minutesToNextStage} min
                <span className="ml-2 text-sm font-medium text-slate-500">until the next step</span>
              </p>
            )}
            <p className="mt-3 text-sm text-slate-700">{MESSAGES[room.stage]}</p>
          </Card>

          <Card className="space-y-3">
            <p className="text-sm font-medium text-slate-700">Still using this room? Stay for:</p>
            <div className="grid grid-cols-2 gap-2">
              {STAY_OPTIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onStay(m)}
                  className="rounded-lg bg-emerald-600 px-3 py-3 text-base font-semibold text-white active:bg-emerald-700"
                >
                  {m} min
                </button>
              ))}
            </div>
            <InlineMessage kind={notice?.kind}>{notice?.text}</InlineMessage>
            <p className="text-xs text-slate-500">Devices are never cut instantly: warn, then reduce, then off. You can always extend.</p>
          </Card>
        </>
      )}
    </PhoneColumn>
  )
}
