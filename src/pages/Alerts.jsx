import { useState } from 'react'
import AlertItem from '../components/AlertItem.jsx'
import { listAlerts } from '../components/dataAdapter.js'
import { usePoll } from '../components/hooks.js'
import { InlineMessage, SimulatedBadge } from '../components/ui.jsx'
import { useI18n } from '../context/AppPreferencesContext.jsx'

export default function Alerts({ role }) {
  const { lang, t } = useI18n()
  const [version, setVersion] = useState(0) // bump to reload after an acknowledge
  const { data: alerts, error } = usePoll(() => listAlerts(lang), [version, lang], 3000)

  const list = alerts ?? []
  const openCount = list.filter((a) => a.status === 'open').length
  const ackCount = list.length - openCount

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 px-3.5 py-5 sm:px-4 sm:py-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t.alerts.title}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-red-600 tabular-nums dark:text-red-400">
              {openCount} {t.alerts.openCount}
            </span>
            {' · '}
            <span className="text-slate-500 tabular-nums dark:text-slate-400">
              {ackCount} {t.alerts.ackCount}
            </span>
          </p>
        </div>
        <SimulatedBadge>{t.alerts.simulatedBadge}</SimulatedBadge>
      </header>

      <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm leading-relaxed text-slate-600 shadow-2xs dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-300">
        {t.alerts.introPart1}{' '}
        <span className="font-semibold text-slate-900 dark:text-slate-100">
          {t.alerts.introModel1}
        </span>{' '}
        {t.alerts.introPart2}{' '}
        <span className="font-semibold text-slate-900 dark:text-slate-100">
          {t.alerts.introModel2}
        </span>{' '}
        {t.alerts.introPart3}
      </div>

      <InlineMessage kind="error">{error}</InlineMessage>

      {alerts && alerts.length === 0 && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center dark:border-emerald-500/30 dark:bg-emerald-950/40">
          <p className="text-base font-bold text-emerald-900 dark:text-emerald-200">
            {t.alerts.allNormalTitle}
          </p>
          <p className="mt-1 text-sm text-emerald-800 dark:text-emerald-300">
            {t.alerts.allNormalText}
          </p>
        </div>
      )}

      <div className="space-y-3.5">
        {list.map((a) => (
          <AlertItem key={a.id} alert={a} role={role} onChanged={() => setVersion((v) => v + 1)} />
        ))}
      </div>
    </main>
  )
}
