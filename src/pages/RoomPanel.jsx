import { useState } from 'react'
import { STAY_OPTIONS, listRooms, stay } from '../components/dataAdapter.js'
import { usePoll } from '../components/hooks.js'
import {
  Card,
  InlineMessage,
  PhoneColumn,
  STAGES,
  SimulatedBadge,
  StageBadge,
} from '../components/ui.jsx'
import { useI18n } from '../context/AppPreferencesContext.jsx'
import { getLocalizedBuildingName } from '../i18n/translations.js'

const STEP_ORDER = ['normal', 'warning', 'reduced', 'off']

export default function RoomPanel({ role }) {
  const { lang, t } = useI18n()
  const [picked, setRoomId] = useState('')
  const [notice, setNotice] = useState(null) // { kind, minutes?, until?, text? }
  const { data: rooms, error } = usePoll(listRooms, [], 1000)
  const roomId = picked || rooms?.[0]?.id || ''
  const room = rooms?.find((r) => r.id === roomId)

  const onStay = async (minutes) => {
    const res = await stay(roomId, minutes, role)
    setNotice(
      res.ok
        ? {
            kind: 'success',
            minutes,
            until: res.data.until,
          }
        : { kind: 'error', text: res.error },
    )
  }

  const urgent = room && (room.stage === 'warning' || room.stage === 'reduced')
  const stageMeta = room ? (STAGES[room.stage] ?? STAGES.normal) : STAGES.normal
  const activeStepIndex = room ? STEP_ORDER.indexOf(room.stage) : 0
  const noticeText =
    notice?.kind === 'success'
      ? t.roomPanel.stayConfirmed(notice.minutes, notice.until)
      : notice?.text

  return (
    <PhoneColumn>
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t.roomPanel.title}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.roomPanel.subtitle}</p>
        </div>
        <SimulatedBadge />
      </header>

      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
        {t.roomPanel.selectRoom}
        <select
          value={roomId}
          onChange={(e) => {
            setRoomId(e.target.value)
            setNotice(null)
          }}
          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 shadow-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          {(rooms ?? []).map((r) => (
            <option
              key={r.id}
              value={r.id}
              className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
            >
              {r.name} — {getLocalizedBuildingName(r.building, r.buildingName, lang)}
            </option>
          ))}
        </select>
      </label>

      <InlineMessage kind="error">{error}</InlineMessage>

      {room && (
        <>
          <Card
            className={`border-t-4 ${stageMeta.accentBorder} ${
              urgent ? 'ring-2 ring-amber-400/70' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {t.common.room} {room.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {getLocalizedBuildingName(room.building, room.buildingName, lang)} ·{' '}
                  {t.common.floor} {room.floor}
                </p>
              </div>
              <StageBadge stage={room.stage} />
            </div>

            {/* 4-stage visual stepper */}
            <ol
              className="mt-4 grid grid-cols-4 gap-1.5"
              aria-label={t.roomPanel.controlStagesAria}
            >
              {STEP_ORDER.map((step, idx) => {
                const isActive = idx === activeStepIndex
                const isPast = idx < activeStepIndex
                const meta = STAGES[step]
                return (
                  <li key={step} className="space-y-1">
                    <div
                      className={`h-1.5 rounded-full ${
                        isActive || isPast ? meta.bar : 'bg-slate-200 dark:bg-slate-800'
                      }`}
                    />
                    <span
                      className={`block text-center text-[10px] font-semibold ${
                        isActive
                          ? 'text-slate-900 dark:text-slate-100'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {t.stages[step]}
                    </span>
                  </li>
                )
              })}
            </ol>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm dark:border-slate-800 dark:bg-slate-950/70">
              <span className="font-medium text-slate-600 dark:text-slate-300">
                <span className="font-bold tabular-nums text-slate-900 dark:text-slate-100">
                  {room.people}
                </span>{' '}
                {room.people === 1 ? t.roomPanel.personInside : t.roomPanel.peopleInside}
              </span>
              <span className="text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                {room.totalKw.toFixed(2)} kW
              </span>
            </div>

            {room.stayUntil && (
              <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-semibold text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-950/60 dark:text-emerald-200">
                {t.roomPanel.stayActiveUntil}{' '}
                <span className="tabular-nums">{room.stayUntil}</span>
              </div>
            )}

            {room.minutesToNextStage != null && !room.stayUntil && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100">
                <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                  {t.roomPanel.countdownLabel}
                </p>
                <p className="mt-0.5 text-3xl font-bold tabular-nums">
                  {room.minutesToNextStage}{' '}
                  <span className="text-base font-medium text-slate-500 dark:text-slate-400">
                    {t.common.min}
                  </span>
                </p>
              </div>
            )}

            <p className="mt-3.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {t.roomPanel.stageMessages[room.stage]}
            </p>
          </Card>

          <Card className="space-y-3">
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {t.roomPanel.stillUsingTitle}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.roomPanel.stillUsingSub}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {STAY_OPTIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onStay(m)}
                  className="rounded-xl bg-emerald-600 px-3 py-3.5 text-base font-bold text-white shadow-xs shadow-emerald-600/20 hover:bg-emerald-500 active:scale-[0.98] dark:shadow-emerald-950/40"
                >
                  + {m} {t.common.min}
                </button>
              ))}
            </div>
            <InlineMessage kind={notice?.kind}>{noticeText}</InlineMessage>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {t.roomPanel.footerNote}
            </p>
          </Card>
        </>
      )}
    </PhoneColumn>
  )
}
