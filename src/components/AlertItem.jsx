import { useEffect, useState } from 'react'
import { ack, explain } from './dataAdapter.js'
import { InlineMessage } from './ui.jsx'
import { useLang } from './i18n.js'

export default function AlertItem({ alert, role, onChanged }) {
  const { t, d } = useLang()
  const [explanation, setExplanation] = useState(null) // { text, source }
  const [loadError, setLoadError] = useState('')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    let alive = true
    setExplanation(null)
    setLoadError('')
    explain(alert.id)
      .then((res) => {
        if (!alive) return
        if (res.ok) setExplanation(res.data)
        else setLoadError(res.error)
      })
      .catch(() => {
        if (alive) setLoadError('failed')
      })
    return () => {
      alive = false
    }
  }, [alert.id])

  const onAck = async () => {
    try {
      const res = await ack(alert.id, role)
      if (res.ok) {
        setMsg('')
        onChanged()
      } else {
        setMsg(d(res.error))
      }
    } catch {
      setMsg(t('alert.ackFail'))
    }
  }

  const notifiedText = d(
    typeof alert.notified === 'string'
      ? alert.notified
      : alert.notified
        ? 'Facilities notified (simulated)'
        : 'Not notified',
  )
  const scorePct = typeof alert.score === 'number' ? Math.round(alert.score * 100) : null
  const scoreText = typeof alert.score === 'number' ? alert.score.toFixed(2) : t('alert.na')
  const factors = Array.isArray(alert.topFeatures) ? alert.topFeatures : []
  const open = alert.status === 'open'

  return (
    <article
      className={`rounded-2xl border border-l-4 bg-white dark:bg-slate-900 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:shadow-sm dark:shadow-black/25 sm:p-5 ${
        open ? 'border-slate-200/80 dark:border-slate-800 border-l-red-500' : 'border-slate-200/70 border-l-slate-300 dark:border-slate-800/80 dark:border-l-slate-600 opacity-85'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            {t('common.room', { n: alert.roomName })}{' '}
            <span className="text-sm font-normal text-slate-500 dark:text-slate-400 tabular-nums">· {alert.time}</span>
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {t('alert.score')}{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
              {scoreText}
              {scorePct != null ? ` (${t('alert.conf', { p: scorePct })})` : ''}
            </span>
          </p>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
            open
              ? 'bg-red-50 text-red-800 ring-red-200 dark:bg-red-500/15 dark:text-red-300 dark:ring-red-500/30'
              : 'bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700'
          }`}
        >
          {open ? t('alert.statusOpen') : t('alert.statusAck')}
        </span>
      </div>

      {factors.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {factors.map((f) => (
            <span
              key={f}
              className="rounded-lg bg-slate-100 dark:border dark:border-slate-700/80 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:text-slate-200"
            >
              {d(f)}
            </span>
          ))}
        </div>
      )}

      <div
        className={`mt-3 rounded-xl border p-3.5 ${
          open ? 'border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-950/70' : 'border-slate-100 bg-slate-50/50 dark:border-slate-800/70 dark:bg-slate-950/40'
        }`}
      >
        {explanation ? (
          <>
            <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">{d(explanation.text)}</p>
            <div className="mt-2 flex items-center gap-2">
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold dark:ring-1 dark:ring-inset ${
                  explanation.source === 'local-model'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30'
                    : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700'
                }`}
              >
                {explanation.source === 'local-model' ? t('alert.srcLocal') : explanation.source === 'template' ? t('alert.srcTemplate') : explanation.source}
              </span>
            </div>
          </>
        ) : loadError ? (
          <p className="text-sm text-slate-600 dark:text-slate-300">{t('alert.noExp')}</p>
        ) : (
          <p className="text-sm text-slate-500 dark:text-slate-400">{t('alert.writing')}</p>
        )}
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" aria-hidden="true" />
          {notifiedText}
        </p>
        {open && (
          <button
            type="button"
            onClick={onAck}
            disabled={role !== 'staff'}
            className="rounded-xl bg-slate-900 dark:bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:text-slate-950 dark:hover:bg-white active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm"
          >
            {t('alert.ackBtn')}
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
