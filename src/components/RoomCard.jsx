import { StageBadge } from './ui.jsx'

const DEVICE_LABEL = { light: 'Lights', ac: 'Air conditioning', projector: 'Projector' }

export default function RoomCard({ room }) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900">Room {room.name}</h3>
          <p className="text-xs text-slate-500">
            Building {room.building} · {room.type}
          </p>
        </div>
        <StageBadge stage={room.stage} />
      </div>

      <p className="mt-3 text-sm text-slate-700">
        <span className="text-2xl font-bold tabular-nums text-slate-900">{room.people}</span> / {room.capacity} people
        <span className="ml-1 text-xs text-slate-500">(source: {room.source})</span>
      </p>
      {room.mismatch && (
        <p className="mt-1 rounded bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800">
          Door counter and Wi-Fi count disagree (Wi-Fi suggests about {room.wifiPeople})
        </p>
      )}

      <ul className="mt-3 space-y-1 text-xs text-slate-600">
        {room.devices.map((d) => (
          <li key={d.type} className="flex justify-between">
            <span>
              {DEVICE_LABEL[d.type] ?? d.type} <span className="text-slate-400">({d.state})</span>
            </span>
            <span className="tabular-nums">{d.currentKw.toFixed(2)} kW</span>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-sm">
        <span className="font-semibold text-slate-800">{room.totalKw.toFixed(2)} kW</span>
        {room.stayUntil ? (
          <span className="text-xs font-medium text-emerald-700">Stay until {room.stayUntil}</span>
        ) : room.minutesToNextStage != null ? (
          <span className="text-xs text-slate-500">next step in {room.minutesToNextStage} min</span>
        ) : null}
      </div>
    </article>
  )
}
