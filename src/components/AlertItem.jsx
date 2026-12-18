import { useEffect, useState } from 'react'
import { ack, explain } from './dataAdapter.js'
import { InlineMessage } from './ui.jsx'

const SOURCE_LABEL = { 'local-model': 'Local AI (Ollama)', template: 'Template' }

export default function AlertItem({ alert, role, onChanged }) {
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
        if (alive) setLoadError('Explanation failed.')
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
        setMsg(res.error)
      }
    } catch {
      setMsg('Could not acknowledge this alert.')
    }
  }

  const notifiedText =
    typeof alert.notified === 'string'
      ? alert.notified
      : alert.notified
        ? 'Facilities notified (simulated)'
        : 'Not notified'
  const scorePct = typeof alert.score === 'number' ? Math.round(alert.score * 100) : null
  const scoreText = typeof alert.score === 'number' ? alert.score.toFixed(2) : 'n/a'
  const factors = Array.isArray(alert.topFeatures) ? alert.topFeatures : []
  const open = alert.status === 'open'

  return (
    <article
      className={`rounded-2xl border border-l-4 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-5 ${
        open ? 'border-slate-200/80 border-l-red-500' : 'border-slate-200/70 border-l-slate-300 opacity-85'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Room {alert.roomName}{' '}
            <span className="text-sm font-normal text-slate-500 tabular-nums">· {alert.time}</span>
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Isolation Forest score{' '}
            <span className="font-semibold text-slate-700 tabular-nums">
              {scoreText}
              {scorePct != null ? ` (${scorePct}% confidence)` : ''}
            </span>
          </p>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
            open
              ? 'bg-red-50 text-red-800 ring-red-200'
              : 'bg-slate-100 text-slate-600 ring-slate-200'
          }`}
        >
          {open ? 'Open' : 'Acknowledged'}
        </span>
      </div>

      {factors.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {factors.map((f) => (
            <span
              key={f}
              className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
            >
              {f}
            </span>
          ))}
        </div>
      )}

      <div
        className={`mt-3 rounded-xl border p-3.5 ${
          open ? 'border-slate-200 bg-slate-50/80' : 'border-slate-100 bg-slate-50/50'
        }`}
      >
        {explanation ? (
          <>
            <p className="text-sm leading-relaxed text-slate-800">{explanation.text}</p>
            <div className="mt-2 flex items-center gap-2">
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  explanation.source === 'local-model'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {SOURCE_LABEL[explanation.source] ?? explanation.source}
              </span>
            </div>
          </>
        ) : loadError ? (
          <p className="text-sm text-slate-600">No explanation available right now.</p>
        ) : (
          <p className="text-sm text-slate-500">Writing a plain-English explanation…</p>
        )}
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
          {notifiedText}
        </p>
        {open && (
          <button
            type="button"
            onClick={onAck}
            disabled={role !== 'staff'}
            className="rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm"
          >
            Acknowledge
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
