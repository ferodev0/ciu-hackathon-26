import { useState } from 'react'
import { listBuildings, nextBestRoom, searchRooms } from '../components/dataAdapter.js'
import { usePoll } from '../components/hooks.js'
import { Card, InlineMessage, PhoneColumn, SimulatedBadge } from '../components/ui.jsx'
import { useI18n } from '../context/AppPreferencesContext.jsx'
import { getLocalizedBuildingName } from '../i18n/translations.js'

const BUILDINGS = listBuildings()

export default function StudentFinder() {
  const { lang, t } = useI18n()
  const [minutes, setMinutes] = useState(15)
  const [text, setText] = useState('15')
  const [building, setBuilding] = useState(BUILDINGS[0].id)
  const [formInvalid, setFormInvalid] = useState(false)
  const [suggestion, setSuggestion] = useState(null) // { checked: true, room: object | null } | null
  const [suggestError, setSuggestError] = useState('')

  const { data: rooms, error } = usePoll(
    () => searchRooms(minutes, building, lang),
    [minutes, building, lang],
    2000,
  )
  const maxWalk = Math.floor(minutes / 2)

  const pick = (m) => {
    setMinutes(m)
    setText(String(m))
    setFormInvalid(false)
    setSuggestion(null)
    setSuggestError('')
  }
  const onType = (value) => {
    setText(value)
    setSuggestion(null)
    setSuggestError('')
    const n = Number(value)
    if (!/^\d+$/.test(value) || n < 1 || n > 60) {
      setFormInvalid(true)
      return
    }
    setFormInvalid(false)
    setMinutes(n)
  }

  const onSuggestNextBest = async () => {
    setSuggestError('')
    const res = await nextBestRoom(minutes, building, lang)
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
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t.finder.title}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t.finder.subtitle}</p>
        </div>
        <SimulatedBadge />
      </header>

      <Card className="space-y-3.5">
        <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{t.finder.howLong}</p>
        <div className="grid grid-cols-2 gap-2.5">
          {t.finder.presets.map((p) => {
            const active = minutes === p.minutes
            return (
              <button
                key={p.minutes}
                type="button"
                onClick={() => pick(p.minutes)}
                aria-pressed={active}
                className={`rounded-xl border px-3 py-2.5 text-left active:scale-[0.98] ${
                  active
                    ? 'border-emerald-500 bg-emerald-600 text-white shadow-sm shadow-emerald-600/20 dark:shadow-emerald-950/40'
                    : 'border-slate-200 bg-slate-50 text-slate-900 hover:border-emerald-400 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:border-emerald-500/50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="block text-sm font-bold">{p.label}</span>
                <span
                  className={`block text-[11px] ${
                    active ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {p.sub}
                </span>
              </button>
            )
          })}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            {t.finder.customMinutes}
            <input
              value={text}
              onChange={(e) => onType(e.target.value)}
              inputMode="numeric"
              maxLength={2}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </label>
          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
            {t.finder.inBuilding}
            <select
              value={building}
              onChange={(e) => {
                setBuilding(e.target.value)
                setSuggestion(null)
                setSuggestError('')
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              {BUILDINGS.map((b) => (
                <option
                  key={b.id}
                  value={b.id}
                  className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                >
                  {getLocalizedBuildingName(b.id, b.name, lang)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <InlineMessage kind="error">{formInvalid ? t.finder.invalidMinutes : ''}</InlineMessage>

        <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-300">
          {t.finder.rulePart1}{' '}
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            {maxWalk} {t.common.min}
          </span>
          {t.finder.rulePart2}
        </p>
      </Card>

      <InlineMessage kind="error">{error}</InlineMessage>

      {rooms && (
        <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
          {rooms.length} {rooms.length === 1 ? t.finder.reachableOne : t.finder.reachableMany}
        </p>
      )}

      {rooms && rooms.length === 0 && !error && (
        <div className="space-y-3">
          <Card className="border-amber-200 bg-amber-50/70 text-center dark:border-amber-500/40 dark:bg-amber-950/30">
            <p className="text-base font-bold text-slate-900 dark:text-slate-100">
              {t.finder.noRoomTitle}
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {t.finder.noRoomText(minutes, maxWalk)}
            </p>
            <button
              type="button"
              onClick={onSuggestNextBest}
              className="mt-3.5 inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-slate-800 active:scale-[0.98] sm:text-sm dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
            >
              {t.finder.suggestNextBest}
            </button>
          </Card>

          <InlineMessage kind="error">{suggestError}</InlineMessage>

          {suggestion?.checked && !suggestion.room && (
            <InlineMessage kind="info">{t.finder.noRoomsAnywhere}</InlineMessage>
          )}

          {suggestion?.room && (
            <Card className="border-amber-300 bg-white ring-1 ring-amber-200 dark:border-amber-500/50 dark:bg-slate-900 dark:ring-amber-500/25">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="mb-1.5 inline-block rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-amber-800 uppercase ring-1 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30">
                    {t.finder.nextBestBadge(suggestion.room.extraWalkMinutes)}
                  </span>
                  <p className="truncate text-lg font-bold text-slate-900 dark:text-slate-100">
                    {t.common.room} {suggestion.room.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {getLocalizedBuildingName(
                      suggestion.room.building,
                      suggestion.room.buildingName,
                      lang,
                    )}{' '}
                    · {t.common.floor} {suggestion.room.floor}
                  </p>
                </div>
                <div className="shrink-0 rounded-xl bg-amber-50 px-3 py-1.5 text-right ring-1 ring-amber-200 dark:bg-amber-500/15 dark:ring-amber-500/30">
                  <p className="text-base font-bold tabular-nums text-amber-800 dark:text-amber-300">
                    {suggestion.room.walkMinutes} {t.common.min}
                  </p>
                  <p className="text-[11px] font-medium tabular-nums text-amber-700 dark:text-amber-200">
                    {t.finder.seatsFree(suggestion.room.freeSeats)}
                  </p>
                </div>
              </div>
              <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-300">
                {suggestion.room.note}
              </p>
              {suggestion.room.recommendedBreakMinutes > minutes && (
                <button
                  type="button"
                  onClick={() => pick(suggestion.room.recommendedBreakMinutes)}
                  className="mt-3 w-full rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-500/25"
                >
                  {t.finder.switchBreakTo(suggestion.room.recommendedBreakMinutes)}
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
                    ? 'border-emerald-300 bg-gradient-to-br from-white to-emerald-50/60 ring-1 ring-emerald-200 dark:border-emerald-500/50 dark:from-slate-900 dark:to-emerald-950/40 dark:ring-emerald-500/25'
                    : ''
                }
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {isBest && (
                      <span className="mb-1.5 inline-block rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-white uppercase">
                        {t.finder.bestMatch}
                      </span>
                    )}
                    <p className="truncate text-lg font-bold text-slate-900 dark:text-slate-100">
                      {t.common.room} {r.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {getLocalizedBuildingName(r.building, r.buildingName, lang)} ·{' '}
                      {t.common.floor} {r.floor}
                    </p>
                  </div>
                  <div className="shrink-0 rounded-xl bg-emerald-50 px-3 py-1.5 text-right ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:ring-emerald-500/30">
                    <p className="text-base font-bold tabular-nums text-emerald-800 dark:text-emerald-300">
                      {r.walkMinutes} {t.common.min}
                    </p>
                    <p className="text-[11px] font-medium tabular-nums text-emerald-700 dark:text-emerald-200">
                      {t.finder.seatsFree(r.freeSeats)}
                    </p>
                  </div>
                </div>
                <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-300">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {t.finder.whyLabel}
                  </span>{' '}
                  {r.reason}
                </p>
              </Card>
            </li>
          )
        })}
      </ul>
    </PhoneColumn>
  )
}
