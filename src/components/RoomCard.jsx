import { STAGES, StageBadge } from './ui.jsx'

const DEVICE_LABEL = { light: 'Lights', ac: 'Air conditioning', projector: 'Projector' }

const DEVICE_DOT = {
  on: 'bg-emerald-500',
  reduced: 'bg-orange-400',
  cooling: 'bg-amber-400',
  off: 'bg-slate-300',
}

export default function RoomCard({ room }) {
  const stageMeta = STAGES[room.stage] ?? STAGES.normal
  const fillPct = room.capacity > 0 ? Math.min(100, Math.round((room.people / room.capacity) * 100)) : 0
  const isUnexpectedPower = room.stage === 'off' && room.totalKw > 0.3

  return (
    <article
      className={`flex flex-col rounded-2xl border border-t-3 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-shadow hover:shadow-md ${
        isUnexpectedPower
          ? 'border-red-300 border-t-red-500 ring-1 ring-red-100'
          : `border-slate-200/80 ${stageMeta.accentBorder}`
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-base font-bold text-slate-900">{room.name}</h3>
          <p className="truncate text-xs text-slate-500 capitalize">
            {room.buildingName} · {room.type}
          </p>
        </div>
        <StageBadge stage={room.stage} />
      </div>

      <div className="mt-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm text-slate-700">
            <span className="text-2xl font-bold tabular-nums text-slate-900">{room.people}</span>
            <span className="ml-1 text-xs text-slate-500">/ {room.capacity} people</span>
          </p>
          <span className="text-[11px] font-medium tabular-nums text-slate-400">{fillPct}%</span>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              fillPct >= 100 ? 'bg-slate-600' : stageMeta.bar
            }`}
            style={{ width: `${fillPct}%` }}
          />
        </div>
        <p className="mt-1 text-[11px] text-slate-400">Source: {room.source}</p>
      </div>

      {isUnexpectedPower && (
        <p className="mt-2.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-red-800">
          Power still high while off — check Alerts
        </p>
      )}

      {room.mismatch && (
        <p className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-900">
          Door &amp; Wi-Fi disagree (Wi-Fi suggests ~{room.wifiPeople})
        </p>
      )}

      <ul className="mt-3 flex-1 space-y-1.5 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
        {room.devices.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1.5">
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${DEVICE_DOT[d.state] ?? 'bg-slate-300'}`}
                aria-hidden="true"
              />
              <span className="truncate">{DEVICE_LABEL[d.type] ?? d.type}</span>
              <span className="text-[11px] text-slate-400">({d.state})</span>
            </span>
            <span className="shrink-0 font-medium tabular-nums text-slate-700">
              {d.currentKw.toFixed(2)} kW
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-sm">
        <span className={`font-bold tabular-nums ${isUnexpectedPower ? 'text-red-700' : 'text-slate-900'}`}>
          {room.totalKw.toFixed(2)} kW
        </span>
        {room.stayUntil ? (
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
            Stay until {room.stayUntil}
          </span>
        ) : room.minutesToNextStage != null ? (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums">
            Next step in {room.minutesToNextStage} min
          </span>
        ) : null}
      </div>
    </article>
  )
}
