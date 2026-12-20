import { STAGES, StageBadge } from './ui.jsx'
import { useLang } from './i18n.js'

const DEVICE_DOT = {
  on: 'bg-emerald-500 dark:bg-emerald-400',
  reduced: 'bg-orange-400',
  cooling: 'bg-amber-400',
  off: 'bg-slate-300 dark:bg-slate-600',
}

export default function RoomCard({ room }) {
  const { t, d } = useLang()
  const stageMeta = STAGES[room.stage] ?? STAGES.normal
  const fillPct = room.capacity > 0 ? Math.min(100, Math.round((room.people / room.capacity) * 100)) : 0
  const isUnexpectedPower = room.stage === 'off' && room.totalKw > 0.3

  return (
    <article
      className={`flex flex-col rounded-2xl border border-t-3 bg-white dark:bg-slate-900 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-sm dark:shadow-black/25 transition-shadow hover:shadow-md dark:hover:shadow-black/40 ${
        isUnexpectedPower
          ? 'border-red-300 dark:border-red-500/50 border-t-red-500 ring-1 ring-red-100 dark:ring-red-500/20'
          : `border-slate-200/80 dark:border-slate-800 ${stageMeta.accentBorder}`
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">{room.name}</h3>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400 capitalize">
            {d(room.buildingName)} · {d(room.type)}
          </p>
        </div>
        <StageBadge stage={room.stage} />
      </div>

      <div className="mt-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm text-slate-700 dark:text-slate-300">
            <span className="text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">{room.people}</span>
            <span className="ml-1 text-xs text-slate-500 dark:text-slate-400">/ {room.capacity} {t('room.people')}</span>
          </p>
          <span className="text-[11px] font-medium tabular-nums text-slate-500 dark:text-slate-400">{fillPct}%</span>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              fillPct >= 100 ? 'bg-slate-600 dark:bg-slate-400' : stageMeta.bar
            }`}
            style={{ width: `${fillPct}%` }}
          />
        </div>
        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{t('room.source', { s: d(room.source) })}</p>
      </div>

      {isUnexpectedPower && (
        <p className="mt-2.5 rounded-lg border border-red-200 bg-red-50 dark:border-red-500/40 dark:bg-red-950/60 px-2.5 py-1.5 text-[11px] font-semibold text-red-800 dark:text-red-200">
          {t('room.unexpected')}
        </p>
      )}

      {room.mismatch && (
        <p className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-950/50 px-2.5 py-1.5 text-[11px] font-medium text-amber-900 dark:text-amber-200">
          {t('room.mismatch', { n: room.wifiPeople })}
        </p>
      )}

      <ul className="mt-3 flex-1 space-y-1.5 border-t border-slate-100 dark:border-slate-800 pt-2.5 text-xs text-slate-600 dark:text-slate-300">
        {room.devices.map((dev) => (
          <li key={dev.id} className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1.5">
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${DEVICE_DOT[dev.state] ?? 'bg-slate-300 dark:bg-slate-600'}`}
                aria-hidden="true"
              />
              <span className="truncate">{t(`dev.${dev.type}`)}</span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">({t(`devstate.${dev.state}`)})</span>
            </span>
            <span className="shrink-0 font-medium tabular-nums text-slate-700 dark:text-slate-200">
              {dev.currentKw.toFixed(2)} kW
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-2.5 text-sm">
        <span className={`font-bold tabular-nums ${isUnexpectedPower ? 'text-red-700 dark:text-red-400' : 'text-slate-900 dark:text-slate-100'}`}>
          {room.totalKw.toFixed(2)} kW
        </span>
        {room.stayUntil ? (
          <span className="rounded-full bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 ring-1 ring-emerald-200 dark:ring-emerald-500/30">
            {t('room.stayUntil', { t: room.stayUntil })}
          </span>
        ) : room.minutesToNextStage != null ? (
          <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 tabular-nums">
            {t('room.next', { n: room.minutesToNextStage })}
          </span>
        ) : null}
      </div>
    </article>
  )
}
