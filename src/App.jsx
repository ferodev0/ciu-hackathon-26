import { useState } from 'react'
import AppShell from './pages/AppShell.jsx'
import {
  clearSimulatedCrisis,
  explainAnomaly,
  getActiveSimulatedCrisis,
  triggerSimulatedCrisis,
} from './services/dataService.js'

const SOURCE_LABEL = {
  'local-model': 'Local AI (Ollama)',
  template: 'Template fallback',
}

function confidenceLabel(score) {
  const pct = Math.round(score * 100)
  if (score >= 0.8) return { text: `High confidence (${pct}%)`, pct }
  if (score >= 0.65) return { text: `Medium confidence (${pct}%)`, pct }
  return { text: `Low confidence (${pct}%)`, pct }
}

function SimulatedCrisisWidget() {
  const [crisis, setCrisis] = useState(() => {
    const active = getActiveSimulatedCrisis()
    return active ? { ...active } : null
  })
  const [expanded, setExpanded] = useState(false)
  const [loadingExplain, setLoadingExplain] = useState(false)
  const [explanation, setExplanation] = useState(null)
  const [error, setError] = useState('')

  const runCrisis = async () => {
    setError('')
    try {
      const result = triggerSimulatedCrisis()
      const next = { ...result.crisis, anomaly: result.anomaly }
      setCrisis(next)
      setExpanded(true)
      setExplanation(null)

      if (result.anomaly) {
        setLoadingExplain(true)
        const exp = await explainAnomaly(result.anomaly.id)
        setExplanation(exp)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not trigger simulated crisis.')
    } finally {
      setLoadingExplain(false)
    }
  }

  const onClear = () => {
    clearSimulatedCrisis()
    setCrisis(null)
    setExplanation(null)
    setExpanded(false)
    setError('')
  }

  const anomaly = crisis?.anomaly
  const shownText = explanation?.text || anomaly?.explanation || ''
  const shownSource = explanation?.source || anomaly?.explanationSource || 'template'
  const confidence = anomaly ? confidenceLabel(anomaly.score) : null
  const before = crisis?.before
  const after = crisis?.after
  const powerDelta = before && after ? Number((after.totalKw - before.totalKw).toFixed(2)) : 0
  const isMismatch = crisis?.key === 'sensor-mismatch'

  return (
    <div className="fixed right-3 bottom-3 z-30 flex max-w-[calc(100vw-1.5rem)] flex-col items-end gap-2">
      {crisis && expanded && (
        <section
          role="alert"
          aria-live="assertive"
          className="w-[26rem] max-w-full rounded-2xl border border-red-300 bg-white p-4 shadow-2xl ring-1 ring-red-100 sm:p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-red-800 uppercase">
                <span className="h-1.5 w-1.5 rounded-full bg-red-600" aria-hidden="true" />
                Simulated alert · AI detected
              </span>
              <h2 className="mt-2 text-base font-bold leading-snug text-slate-900">
                {crisis.headline || crisis.label}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Room <span className="font-semibold text-slate-800">{crisis.roomName}</span> ·{' '}
                {crisis.buildingName} · {crisis.triggeredAt}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              aria-label="Minimize alert"
              className="rounded-lg px-2 py-1 text-base leading-none font-semibold text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              ×
            </button>
          </div>

          {before && after && (
            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                Live simulated reading change
              </p>
              <dl className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                <div>
                  <dt className="text-slate-500">Power draw</dt>
                  <dd className="mt-0.5 font-bold tabular-nums text-slate-900">
                    {before.totalKw.toFixed(2)} → {after.totalKw.toFixed(2)} kW
                    {powerDelta > 0 && (
                      <span className="ml-1 font-semibold text-red-700">
                        (+{powerDelta.toFixed(2)})
                      </span>
                    )}
                  </dd>
                </div>
                {isMismatch ? (
                  <div>
                    <dt className="text-slate-500">Sensor counts</dt>
                    <dd className="mt-0.5 font-bold tabular-nums text-amber-800">
                      Door: {after.doorCount} · Wi-Fi: ~{Math.round(after.wifiEstimatedPeople)}
                    </dd>
                  </div>
                ) : (
                  <div>
                    <dt className="text-slate-500">Occupancy</dt>
                    <dd className="mt-0.5 font-bold tabular-nums text-slate-900">
                      {after.doorCount} people · empty {after.emptyMinutes} min
                    </dd>
                  </div>
                )}
              </dl>
              {crisis.affectedDevices?.length > 0 && (
                <p className="mt-2 border-t border-slate-200 pt-2 text-xs text-slate-600">
                  <span className="font-semibold text-slate-700">Stuck on:</span>{' '}
                  {crisis.affectedDevices
                    .map((d) => `${d.name} (${d.currentKw.toFixed(2)} kW)`)
                    .join(', ')}
                </p>
              )}
            </div>
          )}

          {anomaly ? (
            <div className="mt-3 space-y-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-700">AI explanation</p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      shownSource === 'local-model'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {loadingExplain ? 'Thinking…' : SOURCE_LABEL[shownSource] || shownSource}
                  </span>
                </div>
                <div className="mt-1.5 rounded-xl border border-red-200 bg-red-50/60 p-3">
                  {loadingExplain ? (
                    <p className="text-sm text-slate-600">
                      Writing a plain-English summary with the local AI model…
                    </p>
                  ) : (
                    <p className="text-sm leading-relaxed text-slate-800">{shownText}</p>
                  )}
                </div>
              </div>

              {crisis.recommendedAction && (
                <p className="text-xs leading-relaxed text-slate-700">
                  <span className="font-semibold text-slate-900">What to do:</span>{' '}
                  {crisis.recommendedAction}
                </p>
              )}

              {confidence && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-600">
                    <span className="font-medium">
                      {confidence.text}{' '}
                      <span className="text-slate-400">(Isolation Forest)</span>
                    </span>
                    <span className="font-medium text-emerald-700">
                      Facilities notified (simulated)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-red-500 transition-all"
                      style={{ width: `${Math.min(100, Math.max(0, confidence.pct))}%` }}
                    />
                  </div>
                </div>
              )}

              <p className="text-[11px] text-slate-500">
                This room is now updated on the <span className="font-medium">Operator dashboard</span>{' '}
                and logged in <span className="font-medium">Alerts</span>.
              </p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-600">
              No anomaly was flagged for this room right now.
            </p>
          )}

          {error && <p className="mt-2 text-xs font-medium text-red-700">{error}</p>}

          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              onClick={runCrisis}
              disabled={loadingExplain}
              className="flex-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
            >
              Try another crisis
            </button>
            <button
              type="button"
              onClick={onClear}
              className="flex-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Resolve &amp; reset
            </button>
          </div>
        </section>
      )}

      <div className="flex items-center gap-2">
        {crisis && !expanded && (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="rounded-full border border-red-300 bg-red-600 px-4 py-2 text-xs font-bold text-white shadow-lg hover:bg-red-700"
          >
            Alert active: {crisis.roomName} · View
          </button>
        )}
        {!crisis && (
          <button
            type="button"
            onClick={runCrisis}
            title="Trigger a simulated energy or sensor crisis for the AI to detect and explain"
            className="rounded-full border border-amber-400 bg-amber-500 px-4 py-2 text-xs font-bold text-white shadow-lg hover:bg-amber-600"
          >
            Simulate crisis (demo)
          </button>
        )}
      </div>
    </div>
  )
}

export default function App() {
  return (
    <>
      <AppShell />
      <SimulatedCrisisWidget />
    </>
  )
}
