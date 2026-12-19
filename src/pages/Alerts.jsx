import { useState } from 'react'
import AlertItem from '../components/AlertItem.jsx'
import { listAlerts } from '../components/dataAdapter.js'
import { usePoll } from '../components/hooks.js'
import { InlineMessage, SimulatedBadge } from '../components/ui.jsx'
import { useLang } from '../components/i18n.js'

export default function Alerts({ role }) {
  const { t, d } = useLang()
  const [version, setVersion] = useState(0) // bump to reload after an acknowledge
  const { data: alerts, error } = usePoll(listAlerts, [version], 3000)

  const list = alerts ?? []
  const openCount = list.filter((a) => a.status === 'open').length
  const ackCount = list.length - openCount

  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 px-3.5 py-5 sm:px-4 sm:py-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">{t('alerts.title')}</h1>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            <span className="font-semibold text-red-700 dark:text-red-400 tabular-nums">{t('alerts.open', { n: openCount })}</span>
            {' · '}
            <span className="text-slate-500 dark:text-slate-400 tabular-nums">{t('alerts.ack', { n: ackCount })}</span>
          </p>
        </div>
        <SimulatedBadge>{t('alerts.badge')}</SimulatedBadge>
      </header>

      <div className="rounded-xl border border-slate-200/80 bg-white/80 dark:border-slate-800 dark:bg-slate-900/90 px-4 py-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        {t('alerts.i1')}
        <span className="font-semibold text-slate-800 dark:text-slate-100">{t('alerts.if')}</span>
        {t('alerts.i2')}
        <span className="font-semibold text-slate-800 dark:text-slate-100">{t('alerts.lm')}</span>
        {t('alerts.i3')}
      </div>

      <InlineMessage kind="error">{d(error)}</InlineMessage>

      {alerts && alerts.length === 0 && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/30 dark:bg-emerald-950/40 p-6 text-center">
          <p className="text-base font-bold text-emerald-900 dark:text-emerald-200">{t('alerts.allOk')}</p>
          <p className="mt-1 text-sm text-emerald-800 dark:text-emerald-300">{t('alerts.allOkSub')}</p>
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
