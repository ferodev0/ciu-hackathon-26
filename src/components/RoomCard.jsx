import { useI18n } from '../context/AppPreferencesContext.jsx'
import { getLocalizedBuildingName } from '../i18n/translations.js'
import { STAGES, StageBadge } from './ui.jsx'

const DEVICE_DOT = {
  on: 'bg-emerald-500 dark:bg-emerald-400',
  reduced: 'bg-orange-500 dark:bg-orange-400',
  cooling: 'bg-amber-500 dark:bg-amber-400',
  off: 'bg-slate-400 dark:bg-slate-600',
}

export default function RoomCard({ room }) {
  const { lang, t } = useI18n()
  const stageMeta = STAGES[room.stage] ?? STAGES.normal
  const fillPct =
    room.capacity > 0 ? Math.min(100, Math.round((room.people / room.capacity) * 100)) : 0
  const isUnexpectedPower = room.stage === 'off' && room.totalKw > 0.3
  const buildingLabel = getLocalizedBuildingName(room.building, room.buildingName, lang)
  const roomTypeLabel = t.roomTypes[room.type] ?? room.type
  const sourceLabel = t.occupancySources[room.source] ?? room.source

  return (
    <article
      className={`flex flex-col rounded-2xl border border-t-3 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-shadow hover:shadow-md dark:bg-slate-900 dark:shadow-sm dark:shadow-black/25 dark:hover:shadow-black/40 ${
        isUnexpectedPower
          ? 'border-red-300 border-t-red-500 ring-1 ring-red-200 dark:border-red-500/50 dark:border-t-red-500 dark:ring-red-500/20'
          : `border-slate-200/80 dark:border-slate-800 ${stageMeta.accentBorder}`
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-base font-bold text-slate-900 dark:text-slate-100">
            {room.name}
          </h3>
          <p className="truncate text-xs text-slate-500 capitalize dark:text-slate-400">
            {buildingLabel} · {roomTypeLabel}
          </p>
        </div>
        <StageBadge stage={room.stage} />
      </div>

      <div className="mt-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            <span className="text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {room.people}
            </span>
            <span className="ml-1 text-xs text-slate-500 dark:text-slate-400">
              / {room.capacity} {t.roomCard.peopleUnit}
            </span>
          </p>
          <span className="text-[11px] font-medium tabular-nums text-slate-500 dark:text-slate-400">
            {fillPct}%
          </span>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              fillPct >= 100 ? 'bg-slate-400' : stageMeta.bar
            }`}
            style={{ width: `${fillPct}%` }}
          />
        </div>
        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
          {t.roomCard.sourcePrefix} {sourceLabel}
        </p>
      </div>

      {isUnexpectedPower && (
        <p className="mt-2.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-red-800 dark:border-red-500/40 dark:bg-red-950/60 dark:text-red-200">
          {t.roomCard.unexpectedPower}
        </p>
      )}

      {room.mismatch && (
        <p className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/50 dark:text-amber-200">
          {t.roomCard.mismatchPrefix}
          {room.wifiPeople}
          {t.roomCard.mismatchSuffix}
        </p>
      )}

      <ul className="mt-3 flex-1 space-y-1.5 border-t border-slate-100 pt-2.5 text-xs text-slate-700 dark:border-slate-800 dark:text-slate-300">
        {room.devices.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1.5">
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${DEVICE_DOT[d.state] ?? 'bg-slate-400 dark:bg-slate-600'}`}
                aria-hidden="true"
              />
              <span className="truncate">{t.devices.types[d.type] ?? d.type}</span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                ({t.devices.states[d.state] ?? d.state})
              </span>
            </span>
            <span className="shrink-0 font-medium tabular-nums text-slate-800 dark:text-slate-200">
              {d.currentKw.toFixed(2)} kW
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-sm dark:border-slate-800">
        <span
          className={`font-bold tabular-nums ${
            isUnexpectedPower
              ? 'text-red-600 dark:text-red-400'
              : 'text-slate-900 dark:text-slate-100'
          }`}
        >
          {room.totalKw.toFixed(2)} kW
        </span>
        {room.stayUntil ? (
          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30">
            {t.roomCard.stayUntil} {room.stayUntil}
          </span>
        ) : room.minutesToNextStage != null ? (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 tabular-nums dark:bg-slate-800 dark:text-slate-300">
            {t.roomCard.nextStepIn} {room.minutesToNextStage} {t.common.min}
          </span>
        ) : null}
      </div>
    </article>
  )
}
