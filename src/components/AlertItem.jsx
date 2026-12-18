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
      className={`rounded-2xl border border-l-4 bg-slate-900 p-4 shadow-sm shadow-black/25 sm:p-5 ${
        open ? 'border-slate-800 border-l-red-500' : 'border-slate-800/80 border-l-slate-600 opacity-85'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-100">
            Room {alert.roomName}{' '}
            <span className="text-sm font-normal text-slate-400 tabular-nums">· {alert.time}</span>
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Isolation Forest score{' '}
            <span className="font-semibold text-slate-200 tabular-nums">
              {scoreText}
              {scorePct != null ? ` (${scorePct}% confidence)` : ''}
            </span>
          </p>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
            open
              ? 'bg-red-500/15 text-red-300 ring-red-500/30'
              : 'bg-slate-800 text-slate-300 ring-slate-700'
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
              className="rounded-lg border border-slate-700/80 bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-200"
            >
              {f}
            </span>
          ))}
        </div>
      )}

      <div
        className={`mt-3 rounded-xl border p-3.5 ${
          open ? 'border-slate-800 bg-slate-950/70' : 'border-slate-800/70 bg-slate-950/40'
        }`}
      >
        {explanation ? (
          <>
            <p className="text-sm leading-relaxed text-slate-200">{explanation.text}</p>
            <div className="mt-2 flex items-center gap-2">
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
                  explanation.source === 'local-model'
                    ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30'
                    : 'bg-slate-800 text-slate-200 ring-slate-700'
                }`}
              >
                {SOURCE_LABEL[explanation.source] ?? explanation.source}
              </span>
            </div>
          </>
        ) : loadError ? (
          <p className="text-sm text-slate-300">No explanation available right now.</p>
        ) : (
          <p className="text-sm text-slate-400">Writing a plain-English explanation…</p>
        )}
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
          {notifiedText}
        </p>
        {open && (
          <button
            type="button"
            onClick={onAck}
            disabled={role !== 'staff'}
            className="rounded-xl bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-white active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm"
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
