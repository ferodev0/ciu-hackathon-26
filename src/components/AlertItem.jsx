import { useEffect, useState } from 'react'
import { ack, explain } from './dataAdapter.js'
import { InlineMessage } from './ui.jsx'

const SOURCE_LABEL = { 'local-model': 'Local model', template: 'Template' }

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
    typeof alert.notified === 'string' ? alert.notified : alert.notified ? 'Facilities notified (simulated)' : 'Not notified'
  const scoreText = typeof alert.score === 'number' ? alert.score.toFixed(2) : 'n/a'
  const factors = Array.isArray(alert.topFeatures) ? alert.topFeatures.join(', ') : 'n/a'

  const open = alert.status === 'open'

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold text-slate-900">
          Room {alert.roomName} <span className="text-sm font-normal text-slate-500">· {alert.time}</span>
        </h3>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${open ? 'bg-red-100 text-red-800' : 'bg-slate-200 text-slate-600'}`}
        >
          {open ? 'Open' : 'Acknowledged'}
        </span>
      </div>

      <p className="mt-1 text-xs text-slate-500">
        Anomaly score {scoreText} (higher is more unusual) · main factors: {factors}
      </p>

      <div className="mt-3 rounded-lg bg-slate-50 p-3">
        {explanation ? (
          <>
            <p className="text-sm text-slate-800">{explanation.text}</p>
            <p className="mt-1 text-xs text-slate-500">Explanation source: {SOURCE_LABEL[explanation.source] ?? explanation.source}</p>
          </>
        ) : loadError ? (
          <p className="text-sm text-slate-600">No explanation available right now.</p>
        ) : (
          <p className="text-sm text-slate-500">Writing a plain-English explanation...</p>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-slate-600">{notifiedText}</p>
        {open && (
          <button
            type="button"
            onClick={onAck}
            disabled={role !== 'staff'}
            className="rounded-lg bg-slate-800 px-3 py-1.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            Acknowledge
          </button>
        )}
      </div>
      <div className="mt-2">
        <InlineMessage kind="error">{msg}</InlineMessage>
      </div>
    </article>
  )
}
