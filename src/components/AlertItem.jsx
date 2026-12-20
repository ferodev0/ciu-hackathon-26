import { useEffect, useState } from 'react'
import { useI18n } from '../context/AppPreferencesContext.jsx'
import { ack, explain } from './dataAdapter.js'
import { InlineMessage } from './ui.jsx'

export default function AlertItem({ alert, role, onChanged }) {
  const { lang, t } = useI18n()
  const [explanation, setExplanation] = useState(null) // { text, source }
  const [loadError, setLoadError] = useState('')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    let alive = true
    setExplanation(null)
    setLoadError('')
    explain(alert.id, lang)
      .then((res) => {
        if (!alive) return
        if (res.ok) setExplanation(res.data)
        else setLoadError(res.error)
      })
      .catch(() => {
        if (alive) setLoadError(t.alerts.explanationFailed)
      })
    return () => {
      alive = false
    }
  }, [alert.id, lang, t.alerts.explanationFailed])

  const onAck = async () => {
    try {
      const res = await ack(alert.id, role)
      if (res.ok) {
        setMsg('')
        onChanged()
      } else {
        setMsg(res.error)
      }
    } catch {
      setMsg(t.alerts.ackFailed)
    }
  }

  const sourceLabel = {
    'local-model': t.common.sourceLocalAi,
    template: t.common.sourceTemplate,
  }
  const notifiedText = alert.notified ? t.common.notifiedSimulated : t.common.notNotified
  const scorePct = typeof alert.score === 'number' ? Math.round(alert.score * 100) : null
  const scoreText = typeof alert.score === 'number' ? alert.score.toFixed(2) : t.common.nA
  const factors = Array.isArray(alert.topFeatures) ? alert.topFeatures : []
  const open = alert.status === 'open'

  return (
    <article
      className={`rounded-2xl border border-l-4 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-5 dark:bg-slate-900 dark:shadow-sm dark:shadow-black/25 ${
        open
          ? 'border-slate-200/80 border-l-red-500 dark:border-slate-800 dark:border-l-red-500'
          : 'border-slate-200/70 border-l-slate-400 opacity-85 dark:border-slate-800/80 dark:border-l-slate-600'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            {t.common.room} {alert.roomName}{' '}
            <span className="text-sm font-normal text-slate-500 tabular-nums dark:text-slate-400">
              · {alert.time}
            </span>
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {t.alerts.scoreLabel}{' '}
            <span className="font-semibold text-slate-800 tabular-nums dark:text-slate-200">
              {scoreText}
              {scorePct != null
                ? lang === 'tr'
                  ? ` (%${scorePct} ${t.alerts.confidenceSuffix})`
                  : ` (${scorePct}% ${t.alerts.confidenceSuffix})`
                : ''}
            </span>
          </p>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
            open
              ? 'bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/15 dark:text-red-300 dark:ring-red-500/30'
              : 'bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700'
          }`}
        >
          {open ? t.common.open : t.common.acknowledged}
        </span>
      </div>

      {factors.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {factors.map((f) => (
            <span
              key={f}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-200"
            >
              {f}
            </span>
          ))}
        </div>
      )}

      <div
        className={`mt-3 rounded-xl border p-3.5 ${
          open
            ? 'border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-950/70'
            : 'border-slate-200/70 bg-slate-50/40 dark:border-slate-800/70 dark:bg-slate-950/40'
        }`}
      >
        {explanation ? (
          <>
            <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">
              {explanation.text}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
                  explanation.source === 'local-model'
                    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30'
                    : 'bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700'
                }`}
              >
                {sourceLabel[explanation.source] ?? explanation.source}
              </span>
            </div>
          </>
        ) : loadError ? (
          <p className="text-sm text-slate-600 dark:text-slate-300">{t.alerts.noExplanation}</p>
        ) : (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t.alerts.writingExplanation}
          </p>
        )}
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          <span
            className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400"
            aria-hidden="true"
          />
          {notifiedText}
        </p>
        {open && (
          <button
            type="button"
            onClick={onAck}
            disabled={role !== 'staff'}
            className="rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
          >
            {t.alerts.acknowledge}
          </button>
        )}
      </div>

      {msg && (
        <div className="mt-2.5">
          <InlineMessage kind="error">{msg}</InlineMessage>
        </div>
      )}
    </article>
  )
}
