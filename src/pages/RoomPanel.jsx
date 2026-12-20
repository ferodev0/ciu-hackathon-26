import { useState } from 'react'
import { STAY_OPTIONS, listRooms, stay } from '../components/dataAdapter.js'
import { usePoll } from '../components/hooks.js'
import { Card, InlineMessage, PhoneColumn, STAGES, SimulatedBadge, StageBadge } from '../components/ui.jsx'
import { useLang } from '../components/i18n.js'

const STEP_ORDER = ['normal', 'warning', 'reduced', 'off']

export default function RoomPanel({ role }) {
  const { t, d } = useLang()
  const [picked, setRoomId] = useState('')
  const [notice, setNotice] = useState(null)
  const { data: rooms, error } = usePoll(listRooms, [], 1000)
  const roomId = picked || rooms?.[0]?.id || ''
  const room = rooms?.find((r) => r.id === roomId)

  const onStay = async (minutes) => {
    const res = await stay(roomId, minutes, role)
    setNotice(
      res.ok
        ? {
            kind: 'success',
            text: t('rp.staying', { m: minutes, u: res.data.until }),
          }
        : { kind: 'error', text: d(res.error) },
    )
  }

  const insideParts = t(room?.people === 1 ? 'rp.insideOne' : 'rp.insideMany').split('{n}')
  const urgent = room && (room.stage === 'warning' || room.stage === 'reduced')
  const stageMeta = room ? (STAGES[room.stage] ?? STAGES.normal) : STAGES.normal
  const activeStepIndex = room ? STEP_ORDER.indexOf(room.stage) : 0

  return (
    <PhoneColumn>
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">{t('tab.room')}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t('rp.sub')}</p>
        </div>
        <SimulatedBadge />
      </header>

      <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
        {t('rp.select')}
        <select
          value={roomId}
          onChange={(e) => {
            setRoomId(e.target.value)
            setNotice(null)
          }}
          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900 px-3.5 py-2.5 text-sm font-medium text-slate-900 shadow-2xs dark:text-slate-100 dark:shadow-xs"
        >
          {(rooms ?? []).map((r) => (
            <option key={r.id} value={r.id} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
              {r.name} — {d(r.buildingName)}
            </option>
          ))}
        </select>
      </label>

      <InlineMessage kind="error">{d(error)}</InlineMessage>

      {room && (
        <>
          <Card
            className={`border-t-4 ${stageMeta.accentBorder} ${
              urgent ? 'ring-2 ring-amber-300/80 dark:ring-amber-400/70' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-lg font-bold text-slate-900 dark:text-slate-100">{t('common.room', { n: room.name })}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {d(room.buildingName)} · {t('common.floor', { n: room.floor })}
                </p>
              </div>
              <StageBadge stage={room.stage} />
            </div>

            {/* 4-stage visual stepper */}
            <ol className="mt-4 grid grid-cols-4 gap-1.5" aria-label={t('rp.stages')}>
              {STEP_ORDER.map((step, idx) => {
                const isActive = idx === activeStepIndex
                const isPast = idx < activeStepIndex
                const meta = STAGES[step]
                return (
                  <li key={step} className="space-y-1">
                    <div
                      className={`h-1.5 rounded-full ${
                        isActive || isPast ? meta.bar : 'bg-slate-100 dark:bg-slate-800'
                      }`}
                    />
                    <span
                      className={`block text-center text-[11px] font-semibold ${
                        isActive ? 'text-slate-900 dark:text-slate-100' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {t(`stage.${meta.label}`)}
                    </span>
                  </li>
                )
              })}
            </ol>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 dark:border dark:border-slate-800 dark:bg-slate-950/70 px-3.5 py-2.5 text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {insideParts[0]}
                <span className="font-bold tabular-nums text-slate-900 dark:text-slate-100">{room.people}</span>
                {insideParts[1]}
              </span>
              <span className="text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                {room.totalKw.toFixed(2)} kW
              </span>
            </div>

            {room.stayUntil && (
              <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 dark:border-emerald-500/40 dark:bg-emerald-950/60 px-3.5 py-2.5 text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                {t('rp.stayActive', { t: room.stayUntil })}
              </div>
            )}

            {room.minutesToNextStage != null && !room.stayUntil && (
              <div className="mt-4 rounded-xl bg-slate-900 dark:border dark:border-slate-700 dark:bg-slate-950 px-4 py-3 text-white dark:text-slate-100">
                <p className="text-[11px] font-semibold tracking-wide text-slate-300 dark:text-slate-400 uppercase">
                  {t('rp.countdown')}
                </p>
                <p className="mt-0.5 text-3xl font-bold tabular-nums">
                  {room.minutesToNextStage} <span className="text-base font-medium text-slate-300 dark:text-slate-400">{t('common.min')}</span>
                </p>
              </div>
            )}

            <p className="mt-3.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{t(`rp.msg.${room.stage}`)}</p>
          </Card>

          <Card className="space-y-3">
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{t('rp.still')}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('rp.tap')}</p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {STAY_OPTIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onStay(m)}
                  className="rounded-xl bg-emerald-600 px-3 py-3.5 text-base font-bold text-white shadow-xs shadow-emerald-600/20 hover:bg-emerald-700 dark:shadow-emerald-950/40 dark:hover:bg-emerald-500 active:scale-[0.98]"
                >
                  + {m} {t('common.min')}
                </button>
              ))}
            </div>
            <InlineMessage kind={notice?.kind}>{notice?.text}</InlineMessage>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {t('rp.never')}
            </p>
          </Card>
        </>
      )}
    </PhoneColumn>
  )
}
