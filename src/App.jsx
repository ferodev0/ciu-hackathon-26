import { useState } from 'react'
import AppShell from './pages/AppShell.jsx'
import Landing from './pages/Landing.jsx'
import {
  askAssistant,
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
          className="w-[26rem] max-w-full rounded-2xl border border-red-300 bg-white dark:border-red-500/40 dark:bg-slate-900 p-4 dark:text-slate-100 shadow-2xl dark:shadow-black/60 ring-1 ring-red-100 dark:ring-red-500/20 sm:p-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 dark:bg-red-500/15 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-red-800 uppercase dark:text-red-300 dark:uppercase dark:ring-1 dark:ring-red-500/30">
                <span className="h-1.5 w-1.5 rounded-full bg-red-600 dark:bg-red-400" aria-hidden="true" />
                Simulated alert · AI detected
              </span>
              <h2 className="mt-2 text-base font-bold leading-snug text-slate-900 dark:text-slate-50">
                {crisis.headline || crisis.label}
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Room <span className="font-semibold text-slate-800 dark:text-slate-200">{crisis.roomName}</span> ·{' '}
                {crisis.buildingName} · {crisis.triggeredAt}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              aria-label="Minimize alert"
              className="rounded-lg px-2 py-1 text-base leading-none font-semibold text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              ×
            </button>
          </div>

          {before && after && (
            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/70 p-3">
              <p className="text-[11px] font-semibold tracking-wide text-slate-500 dark:text-slate-400 uppercase">
                Live simulated reading change
              </p>
              <dl className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Power draw</dt>
                  <dd className="mt-0.5 font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {before.totalKw.toFixed(2)} → {after.totalKw.toFixed(2)} kW
                    {powerDelta > 0 && (
                      <span className="ml-1 font-semibold text-red-700 dark:text-red-400">
                        (+{powerDelta.toFixed(2)})
                      </span>
                    )}
                  </dd>
                </div>
                {isMismatch ? (
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Sensor counts</dt>
                    <dd className="mt-0.5 font-bold tabular-nums text-amber-800 dark:text-amber-300">
                      Door: {after.doorCount} · Wi-Fi: ~{Math.round(after.wifiEstimatedPeople)}
                    </dd>
                  </div>
                ) : (
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Occupancy</dt>
                    <dd className="mt-0.5 font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      {after.doorCount} people · empty {after.emptyMinutes} min
                    </dd>
                  </div>
                )}
              </dl>
              {crisis.affectedDevices?.length > 0 && (
                <p className="mt-2 border-t border-slate-200 dark:border-slate-800 pt-2 text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-semibold text-slate-700 dark:text-slate-100">Stuck on:</span>{' '}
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
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">AI explanation</p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      shownSource === 'local-model'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-1 dark:ring-emerald-500/30'
                        : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:ring-1 dark:ring-slate-700'
                    }`}
                  >
                    {loadingExplain ? 'Thinking…' : SOURCE_LABEL[shownSource] || shownSource}
                  </span>
                </div>
                <div className="mt-1.5 rounded-xl border border-red-200 bg-red-50/60 dark:border-red-500/25 dark:bg-red-950/30 p-3">
                  {loadingExplain ? (
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      Writing a plain-English summary with the local AI model…
                    </p>
                  ) : (
                    <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-100">{shownText}</p>
                  )}
                </div>
              </div>

              {crisis.recommendedAction && (
                <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">What to do:</span>{' '}
                  {crisis.recommendedAction}
                </p>
              )}

              {confidence && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                    <span className="font-medium">
                      {confidence.text}{' '}
                      <span className="text-slate-400">(Isolation Forest)</span>
                    </span>
                    <span className="font-medium text-emerald-700 dark:text-emerald-400">
                      Facilities notified (simulated)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-red-500 transition-all"
                      style={{ width: `${Math.min(100, Math.max(0, confidence.pct))}%` }}
                    />
                  </div>
                </div>
              )}

              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                This room is now updated on the <span className="font-medium dark:font-medium dark:text-slate-200">Operator dashboard</span>{' '}
                and logged in <span className="font-medium dark:font-medium dark:text-slate-200">Alerts</span>.
              </p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
              No anomaly was flagged for this room right now.
            </p>
          )}

          {error && <p className="mt-2 text-xs font-medium text-red-700 dark:text-red-400">{error}</p>}

          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              onClick={runCrisis}
              disabled={loadingExplain}
              className="flex-1 rounded-lg border border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 dark:text-amber-200 dark:hover:bg-amber-500/25 disabled:opacity-50"
            >
              Try another crisis
            </button>
            <button
              type="button"
              onClick={onClear}
              className="flex-1 rounded-lg bg-slate-900 dark:bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-emerald-500"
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
            className="inline-flex items-center gap-2 rounded-full border border-red-300 bg-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-red-600/25 hover:bg-red-700 active:scale-[0.98]"
          >
            <span className="h-2 w-2 rounded-full bg-white" aria-hidden="true" />
            Alert active: {crisis.roomName} · View
          </button>
        )}
        {!crisis && (
          <button
            type="button"
            onClick={runCrisis}
            title="Trigger a simulated energy or sensor crisis for the AI to detect and explain"
            className="inline-flex items-center gap-2 rounded-full border border-amber-300 bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-slate-900/20 hover:bg-slate-800 active:scale-[0.98]"
          >
            <svg viewBox="0 0 24 24" fill="none" className="h-3.5 w-3.5 text-amber-400" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            Simulate crisis (demo)
          </button>
        )}
      </div>
    </div>
  )
}

const QUICK_PROMPTS = {
  guest: [
    'How does staged shutoff work?',
    'How is student privacy protected?',
    'Best study room for a 15-min break?',
    'How much energy can the campus save?',
  ],
  student: [
    'Best study room for a 15-min break?',
    'Any room for a 5-min break from North Hall?',
    'Any room for a 5-min break from East Annex?',
    'How does the Stay button work?',
  ],
  staff: [
    'Which rooms have open alerts right now?',
    'How much power is the campus using?',
    'What is the status of Olive 201?',
    'Best study room for a 15-min break?',
  ],
}

function AskCampusAIWidget({ role }) {
  const promptGroup = role === 'staff' ? 'staff' : role === 'student' ? 'student' : 'guest'
  const effectiveRole = role === 'staff' ? 'staff' : 'student'
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [reply, setReply] = useState(null) // { question, text, source, items }

  const submitQuestion = async (rawQuestion) => {
    const q = rawQuestion.trim()
    if (q.length < 2) {
      setError('Please enter a short question (at least 2 characters).')
      return
    }
    setError('')
    setLoading(true)
    setInput(q)
    try {
      const res = await askAssistant({ question: q, role: effectiveRole })
      setReply({ question: q, ...res })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not answer your question.')
    } finally {
      setLoading(false)
    }
  }

  const onFormSubmit = (e) => {
    e.preventDefault()
    if (!loading) submitQuestion(input)
  }

  const prompts = QUICK_PROMPTS[promptGroup]

  return (
    <div className="fixed bottom-3 left-3 z-30 flex max-w-[calc(100vw-1.5rem)] flex-col items-start gap-2">
      {open && (
        <section
          aria-label="Ask Campus AI assistant"
          className="w-[24rem] max-w-full rounded-2xl border border-emerald-200 bg-white dark:border-emerald-500/35 dark:bg-slate-900 p-4 dark:text-slate-100 shadow-2xl dark:shadow-black/60 ring-1 ring-emerald-100 dark:ring-emerald-500/15"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-50">Ask Campus AI</h2>
                <span className="rounded-full bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:text-emerald-300 ring-1 ring-emerald-200 dark:ring-emerald-500/30">
                  Local · Private
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                {promptGroup === 'staff'
                  ? 'Ask about alerts, power usage, rooms, or savings.'
                  : promptGroup === 'student'
                    ? 'Ask for the best study room, room status, or Stay rules.'
                    : 'Ask how Campus Energy Guard works before choosing a role.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
              className="rounded-lg px-2 py-1 text-base leading-none font-semibold text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              ×
            </button>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {prompts.map((p) => (
              <button
                key={p}
                type="button"
                disabled={loading}
                onClick={() => submitQuestion(p)}
                className="rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950/70 px-2.5 py-1 text-left text-[11px] font-medium text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-900 dark:text-slate-200 dark:hover:border-emerald-500/50 dark:hover:bg-emerald-500/10 dark:hover:text-emerald-200 disabled:opacity-50"
              >
                {p}
              </button>
            ))}
          </div>

          <form onSubmit={onFormSubmit} className="mt-3 flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={200}
              placeholder={
                promptGroup === 'staff'
                  ? 'e.g. Which room uses the most power?'
                  : promptGroup === 'student'
                    ? 'e.g. Best room for a 15-min break?'
                    : 'e.g. How does staged shutoff work?'
              }
              className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 sm:text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="shrink-0 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 dark:hover:bg-emerald-500 disabled:opacity-50 sm:text-sm"
            >
              {loading ? '…' : 'Ask'}
            </button>
          </form>

          {error && <p className="mt-2 text-xs font-medium text-red-700 dark:text-red-400">{error}</p>}

          {loading && (
            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/70 p-3 text-xs text-slate-600 dark:text-slate-300">
              Checking live simulated data and phrasing with local AI…
            </div>
          )}

          {!loading && reply && (
            <div className="mt-3 space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/50 dark:border-emerald-500/30 dark:bg-emerald-950/30 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  “{reply.question}”
                </span>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    reply.source === 'local-model'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-1 dark:ring-emerald-500/30'
                      : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:ring-1 dark:ring-slate-700'
                  }`}
                >
                  {SOURCE_LABEL[reply.source] || reply.source}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-100">{reply.text}</p>
              {reply.items?.length > 0 && (
                <ul className="space-y-1.5 border-t border-emerald-200/70 dark:border-emerald-500/20 pt-2">
                  {reply.items.map((item) => (
                    <li
                      key={`${item.title}-${item.badge}`}
                      className="flex items-center justify-between gap-2 rounded-lg bg-white dark:bg-slate-950/80 px-2.5 py-1.5 text-xs ring-1 ring-slate-200/70 dark:ring-slate-800"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-slate-900 dark:text-slate-100">{item.title}</p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{item.subtitle}</p>
                      </div>
                      <span className="shrink-0 rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-slate-700 dark:text-emerald-300">
                        {item.badge}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <p className="mt-2.5 text-[10px] leading-snug text-slate-400">
            Facts &amp; rankings come from the live simulation engine; the local model only explains
            them.
          </p>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-2 rounded-full border border-emerald-400/60 bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-emerald-600/25 hover:bg-emerald-700 active:scale-[0.98]"
      >
        <svg viewBox="0 0 24 24" fill="none" className="h-3.5 w-3.5" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
        {open ? 'Hide AI' : 'Ask AI'}
      </button>
    </div>
  )
}

export default function App() {
  const [started, setStarted] = useState(false)
  const [role, setRole] = useState(null)

  if (!started) {
    return <Landing onEnter={() => setStarted(true)} />
  }

  return (
    <>
      <AppShell
        onRoleChange={setRole}
        onHome={() => {
          setStarted(false)
          setRole(null)
        }}
      />
      <AskCampusAIWidget key={role || 'guest'} role={role} />
      <SimulatedCrisisWidget />
    </>
  )
}
