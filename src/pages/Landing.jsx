import { useEffect, useRef, useState } from 'react'
import { PreferenceToggles } from '../components/PreferenceToggles.jsx'
import { SimulatedBadge } from '../components/ui.jsx'
import { usePreferences } from '../context/AppPreferencesContext.jsx'

// Landing page shown before the role gate. Layout style inspired by modern SaaS
// landing pages; all text, icons and mock screens here are original.
// Usage: <Landing onEnter={() => ...} />  (onEnter opens the app / role gate)

const FEATURE_ICONS = [
  <path key="bolt" d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" strokeLinejoin="round" />,
  <>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" strokeLinecap="round" />
  </>,
  <path key="bars" d="M4 20V10M10 20V4M16 20v-7M22 20H2" strokeLinecap="round" />,
]

const SAMPLE_STAGES = [
  {
    key: 'normal',
    cls: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30',
    dot: 'bg-emerald-500 dark:bg-emerald-400',
  },
  {
    key: 'warning',
    cls: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30',
    dot: 'bg-amber-500 dark:bg-amber-400',
  },
  {
    key: 'reduced',
    cls: 'bg-orange-50 text-orange-800 ring-1 ring-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:ring-orange-500/30',
    dot: 'bg-orange-500 dark:bg-orange-400',
  },
  {
    key: 'off',
    cls: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:ring-slate-700',
    dot: 'bg-slate-400 dark:bg-slate-500',
  },
]

const ANIMATION_CSS = `
@keyframes ceg-float { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-14px) } }
@keyframes ceg-pulse { 0%,100% { opacity: .55 } 50% { opacity: 1 } }
.ceg-float { animation: ceg-float 7s ease-in-out infinite; }
.ceg-float-slow { animation: ceg-float 10s ease-in-out infinite reverse; }
.ceg-pulse { animation: ceg-pulse 2s ease-in-out infinite; }
.ceg-reveal { opacity: 0; transform: translateY(24px); transition: opacity .7s ease, transform .7s ease; }
.ceg-reveal.ceg-in { opacity: 1; transform: none; }
.ceg-tilt { transition: transform .25s ease-out; transform-style: preserve-3d; }
@media (prefers-reduced-motion: reduce) {
  .ceg-float, .ceg-float-slow, .ceg-pulse { animation: none; }
  .ceg-reveal { opacity: 1; transform: none; transition: none; }
  .ceg-tilt { transition: none; }
}
`

// Fades a block in once it scrolls into view.
function Reveal({ children, className = '' }) {
  const ref = useRef(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return undefined
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true)
          io.disconnect()
        }
      },
      { threshold: 0.15 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const show = seen || typeof IntersectionObserver === 'undefined'
  return (
    <div ref={ref} className={`ceg-reveal ${show ? 'ceg-in' : ''} ${className}`}>
      {children}
    </div>
  )
}

function Icon({ children }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      {children}
    </svg>
  )
}

function Faq({ item }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left text-sm font-semibold text-slate-900 dark:text-slate-100"
      >
        {item.q}
        <span aria-hidden="true" className={`text-slate-400 transition-transform ${open ? 'rotate-45' : ''}`}>+</span>
      </button>
      {open && <p className="px-4 pb-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{item.a}</p>}
    </div>
  )
}

const BUILDING_STAGE_KEYS = ['normal', 'warning', 'reduced', 'off']

// Builds the polygon list for a 4-floor isometric building. Pure geometry, no data.
function buildingFloors() {
  const H = 50, cx = 200, A = 100, B = 50, base = 330
  const pts = (arr) => arr.map((p) => p.join(',')).join(' ')
  return [0, 1, 2, 3].map((i) => {
    const yt = base - (i + 1) * H
    const windows = []
    for (let side = 0; side < 2; side++) {
      for (let w = 0; w < 3; w++) {
        const x1 = (side === 0 ? cx - A : cx) + w * 33 + 8
        const x2 = x1 + 20
        const yAt = (x) => yt + (side === 0 ? (x - (cx - A)) * 0.5 : B - (x - cx) * 0.5) + 12
        windows.push(pts([[x1, yAt(x1)], [x2, yAt(x2)], [x2, yAt(x2) + 22], [x1, yAt(x1) + 22]]))
      }
    }
    return {
      left: pts([[cx - A, yt], [cx, yt + B], [cx, yt + B + H], [cx - A, yt + H]]),
      right: pts([[cx, yt + B], [cx + A, yt], [cx + A, yt + H], [cx, yt + B + H]]),
      top: pts([[cx, yt - B], [cx + A, yt], [cx, yt + B], [cx - A, yt]]),
      windows,
    }
  })
}
const FLOORS = buildingFloors()

// Isometric building: floors dim and switch off from the top down, then it loops.
function IsoBuilding() {
  const { isDark, t } = usePreferences()
  const reduce =
    typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [tick, setTick] = useState(reduce ? 7 : 0)

  useEffect(() => {
    if (reduce) return undefined
    const id = setInterval(() => setTick((v) => (v + 1) % 16), 900)
    return () => clearInterval(id)
  }, [reduce])

  const windowColors = isDark
    ? ['#10b981', '#f59e0b', '#fb923c', '#0f172a']
    : ['#10b981', '#f59e0b', '#fb923c', '#cbd5e1']

  const leftWall = isDark ? '#1e293b' : '#e2e8f0'
  const rightWall = isDark ? '#0f172a' : '#cbd5e1'
  const topWall = isDark ? '#334155' : '#f1f5f9'
  const wallStroke = isDark ? '#334155' : '#94a3b8'
  const topStroke = isDark ? '#475569' : '#cbd5e1'
  const offWindowStroke = isDark ? '#1e293b' : '#94a3b8'

  return (
    <figure className="mx-auto w-full max-w-sm">
      <svg viewBox="0 0 400 380" role="img" aria-label={t.landing.isoAriaLabel} className="w-full">
        <ellipse cx="200" cy="372" rx="140" ry="14" fill="#000000" opacity={isDark ? '0.45' : '0.12'} />
        {FLOORS.map((f, i) => {
          const stage = Math.max(0, Math.min(3, tick - (3 - i) * 2))
          return (
            <g key={i}>
              <polygon points={f.left} fill={leftWall} stroke={wallStroke} strokeWidth="0.7" />
              <polygon points={f.right} fill={rightWall} stroke={wallStroke} strokeWidth="0.7" />
              <polygon points={f.top} fill={topWall} stroke={topStroke} strokeWidth="0.7" />
              {f.windows.map((w, j) => (
                <polygon
                  key={j}
                  points={w}
                  fill={windowColors[stage]}
                  stroke={stage === 3 ? offWindowStroke : 'none'}
                  strokeWidth={stage === 3 ? '0.6' : '0'}
                  opacity={stage === 1 && (tick + j) % 2 ? 0.55 : 1}
                  style={{ transition: 'fill .5s' }}
                />
              ))}
            </g>
          )
        })}
      </svg>
      <figcaption className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
        {BUILDING_STAGE_KEYS.map((key, i) => (
          <span key={key} className="inline-flex items-center gap-1.5">
            <span
              className={`h-2.5 w-2.5 rounded-sm ${i === 3 ? 'border border-slate-400 dark:border-slate-600' : ''}`}
              style={{ background: windowColors[i] }}
              aria-hidden="true"
            />
            {t.stages[key]}
          </span>
        ))}
      </figcaption>
    </figure>
  )
}

function PreviewMock() {
  const { t } = usePreferences()
  const [tick, setTick] = useState(0)
  const [tilt, setTilt] = useState({ x: 8, y: -8 })

  // Loops the example rooms through the four stages every 2 seconds.
  useEffect(() => {
    const id = setInterval(() => setTick((v) => v + 1), 2000)
    return () => clearInterval(id)
  }, [])

  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    const px = (e.clientX - r.left) / r.width - 0.5
    const py = (e.clientY - r.top) / r.height - 0.5
    setTilt({ x: 8 - py * 10, y: -8 + px * 14 })
  }

  return (
    <div
      className="mx-auto w-full max-w-3xl"
      style={{ perspective: '1200px' }}
      onMouseMove={onMove}
      onMouseLeave={() => setTilt({ x: 8, y: -8 })}
    >
      <div
        className="ceg-tilt overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/10 dark:border-slate-800 dark:bg-slate-900 dark:shadow-2xl dark:shadow-black/50"
        style={{ transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}
      >
        <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950/80">
          <span className="h-3 w-3 rounded-full bg-red-400/90" aria-hidden="true" />
          <span className="h-3 w-3 rounded-full bg-amber-400/90" aria-hidden="true" />
          <span className="h-3 w-3 rounded-full bg-emerald-400/90" aria-hidden="true" />
          <span className="mx-auto text-xs text-slate-500 dark:text-slate-400">
            {t.landing.previewHeader}
          </span>
          <SimulatedBadge />
        </div>
        <div className="grid gap-3 p-4 sm:grid-cols-2">
          {t.landing.previewRooms.map((name, offset) => {
            const s = SAMPLE_STAGES[(tick + offset) % SAMPLE_STAGES.length]
            const occupied = s.key === 'normal'
            return (
              <div
                key={offset}
                className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/60"
                style={{ transform: 'translateZ(24px)' }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {name}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors duration-500 ${s.cls}`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${s.dot} ${s.key === 'warning' ? 'ceg-pulse' : ''}`}
                      aria-hidden="true"
                    />
                    {t.stages[s.key]}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {occupied ? t.landing.previewOccupied : t.landing.previewEmpty}
                </p>
              </div>
            )
          })}
        </div>
        <p className="border-t border-slate-200 px-4 py-2 text-center text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
          {t.landing.previewFooter}
        </p>
      </div>
    </div>
  )
}

export default function Landing({ onEnter }) {
  const { t } = usePreferences()
  const enter = () => {
    if (typeof onEnter === 'function') onEnter()
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#f4f7f6] bg-[radial-gradient(1200px_520px_at_50%_-120px,rgba(16,185,129,0.12),transparent_65%)] text-slate-900 dark:bg-slate-950 dark:bg-[radial-gradient(1200px_520px_at_50%_-120px,rgba(16,185,129,0.16),transparent_65%)] dark:text-slate-100">
      <style>{ANIMATION_CSS}</style>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[640px] overflow-hidden" aria-hidden="true">
        <div className="ceg-float absolute -left-24 top-24 h-72 w-72 rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="ceg-float-slow absolute -right-20 top-40 h-80 w-80 rounded-full bg-sky-500/10 blur-3xl" />
      </div>
      <header className="relative mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-4">
        <div className="flex items-center gap-2 font-bold tracking-tight text-slate-900 dark:text-slate-100">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-emerald-600 text-white shadow-sm dark:shadow-emerald-950/50">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
              <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
            </svg>
          </span>
          <span className="truncate">{t.brandTitle}</span>
        </div>
        <div className="flex items-center gap-2">
          <PreferenceToggles />
          <button
            type="button"
            onClick={enter}
            className="shrink-0 rounded-full border border-slate-300 bg-white px-4 py-1.5 text-sm font-semibold text-slate-800 hover:border-emerald-500/60 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
          >
            {t.landing.signIn}
          </button>
        </div>
      </header>

      <main className="relative">
        <section className="mx-auto max-w-4xl px-4 pb-12 pt-10 text-center sm:pt-16">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold tracking-[0.18em] text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-500 dark:bg-emerald-400" aria-hidden="true" />
            {t.landing.heroEyebrow}
          </span>
          <h1 className="mt-6 font-serif text-4xl font-bold tracking-tight text-slate-950 sm:text-6xl dark:text-slate-50">
            {t.landing.heroTitleLine1}
            <span className="block text-slate-500 dark:text-slate-400">{t.landing.heroTitleLine2}</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
            {t.landing.heroSubtitle}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={enter}
              className="rounded-full bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-600/20 hover:bg-emerald-500 dark:shadow-emerald-950/50"
            >
              {t.landing.openPrototype}
            </button>
            <a
              href="#how-it-works"
              className="rounded-full border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800"
            >
              {t.landing.howItWorksCta}
            </a>
          </div>
        </section>

        <section className="px-4 pb-16">
          <PreviewMock />
        </section>

        <Reveal>
          <section className="mx-auto grid max-w-5xl items-center gap-8 px-4 pb-16 md:grid-cols-2">
            <div>
              <p className="text-xs font-bold tracking-[0.18em] text-emerald-700 dark:text-emerald-400">
                {t.landing.watchEyebrow}
              </p>
              <h2 className="mt-2 font-serif text-3xl font-bold text-slate-950 dark:text-slate-50">
                {t.landing.watchTitle}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
                {t.landing.watchText}
              </p>
              <p className="mt-3 inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <SimulatedBadge />
                {t.landing.watchNote}
              </p>
            </div>
            <IsoBuilding />
          </section>
        </Reveal>

        <Reveal>
          <section className="mx-auto max-w-6xl px-4 pb-16">
            <p className="text-center text-xs font-bold tracking-[0.18em] text-emerald-700 dark:text-emerald-400">
              {t.landing.viewsEyebrow}
            </p>
            <h2 className="mt-2 text-center font-serif text-3xl font-bold text-slate-950 dark:text-slate-50">
              {t.landing.viewsTitle}
            </h2>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {t.landing.features.map((f, idx) => (
                <article
                  key={f.tag}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition duration-300 hover:-translate-y-1.5 hover:border-emerald-400 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-500/40 dark:hover:shadow-xl dark:hover:shadow-black/40"
                >
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:ring-emerald-500/25">
                    <Icon>{FEATURE_ICONS[idx]}</Icon>
                  </span>
                  <p className="mt-4 text-[11px] font-bold tracking-[0.18em] text-slate-500 dark:text-slate-400">
                    {f.tag}
                  </p>
                  <h3 className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {f.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {f.text}
                  </p>
                </article>
              ))}
            </div>
          </section>
        </Reveal>

        <Reveal>
          <section
            id="how-it-works"
            className="border-y border-slate-200 bg-white/80 px-4 py-16 text-slate-900 dark:border-slate-800/80 dark:bg-slate-900/70 dark:text-white"
          >
            <div className="mx-auto max-w-5xl">
              <p className="text-center text-xs font-bold tracking-[0.18em] text-emerald-700 dark:text-emerald-400">
                {t.landing.howEyebrow}
              </p>
              <h2 className="mt-2 text-center font-serif text-3xl font-bold">
                {t.landing.howTitle}
              </h2>
              <ol className="mt-8 grid gap-4 md:grid-cols-3">
                {t.landing.steps.map((s) => (
                  <li
                    key={s.n}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-emerald-600 text-sm font-bold text-white dark:bg-emerald-500 dark:text-slate-950">
                      {s.n}
                    </span>
                    <h3 className="mt-3 text-lg font-semibold text-slate-900 dark:text-slate-100">
                      {s.title}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {s.text}
                    </p>
                  </li>
                ))}
              </ol>
              <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
                {t.landing.howFootnote}
              </p>
            </div>
          </section>
        </Reveal>

        <Reveal>
          <section className="mx-auto max-w-3xl px-4 py-16">
            <p className="text-center text-xs font-bold tracking-[0.18em] text-emerald-700 dark:text-emerald-400">
              {t.landing.faqEyebrow}
            </p>
            <h2 className="mt-2 text-center font-serif text-3xl font-bold text-slate-950 dark:text-slate-50">
              {t.landing.faqTitle}
            </h2>
            <div className="mt-8 space-y-3">
              {t.landing.faq.map((item) => (
                <Faq key={item.q} item={item} />
              ))}
            </div>
          </section>
        </Reveal>

        <Reveal>
          <section className="px-4 pb-16">
            <div className="mx-auto max-w-3xl rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-600 to-emerald-800 px-6 py-10 text-center text-white shadow-xl shadow-emerald-950/20 dark:shadow-black/40">
              <h2 className="font-serif text-2xl font-bold sm:text-3xl">{t.landing.ctaTitle}</h2>
              <p className="mt-2 text-sm text-emerald-50">{t.landing.ctaSubtitle}</p>
              <button
                type="button"
                onClick={enter}
                className="mt-5 rounded-full bg-white px-6 py-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 dark:bg-slate-950 dark:text-emerald-300 dark:hover:bg-slate-900"
              >
                {t.landing.openPrototype}
              </button>
            </div>
          </section>
        </Reveal>
      </main>

      <footer className="border-t border-slate-200 px-4 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        {t.landing.footer}
      </footer>
    </div>
  )
}
