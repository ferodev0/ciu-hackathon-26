import { useState } from 'react'
import { SimulatedBadge } from '../components/ui.jsx'

// Landing page shown before the role gate. Layout style inspired by modern SaaS
// landing pages; all text, icons and mock screens here are original.
// Usage: <Landing onEnter={() => ...} />  (onEnter opens the app / role gate)

const FEATURES = [
  {
    title: 'Staged control',
    tag: 'OPERATORS',
    text: 'When a room empties, devices step down in stages: Warning, Reduced, then Off. No one is cut off without notice.',
    icon: (
      <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" strokeLinejoin="round" />
    ),
  },
  {
    title: 'Student finder',
    tag: 'STUDENTS',
    text: 'Tell us how long you have. We list reachable rooms with free seats and say why each one was picked.',
    icon: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" strokeLinecap="round" />
      </>
    ),
  },
  {
    title: 'Impact view',
    tag: 'STAFF',
    text: 'Compare a day with and without the system. Every figure is an estimate and the assumptions are listed.',
    icon: (
      <>
        <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" strokeLinecap="round" />
      </>
    ),
  },
]

const STEPS = [
  { n: '1', title: 'Sense', text: 'Simulated occupancy and Wi-Fi signals estimate who is in each room.' },
  { n: '2', title: 'Decide', text: 'Empty rooms move through Warning, Reduced and Off. A Stay button holds a room for people still working.' },
  { n: '3', title: 'Explain', text: 'Unusual energy use raises an alert with a plain-language reason for staff to acknowledge.' },
]

const FAQ = [
  {
    q: 'Is this connected to real buildings?',
    a: 'No. Campus Energy Guard is a hackathon prototype. The clock, rooms, occupancy, devices and alerts are all simulated, and every screen that shows them says so.',
  },
  {
    q: 'Where does the data live?',
    a: 'In your browser (localStorage). There is no server and no account. Sign-in only picks a simulated role: student or staff.',
  },
  {
    q: 'Are the savings numbers real?',
    a: 'They are estimates computed from listed assumptions, such as the emission factor and the AI server power. They are not measurements.',
  },
  {
    q: 'What does the AI part do?',
    a: 'It explains alerts in plain language. If a local model is running it is used, otherwise a built-in template writes the text. The source is shown next to each explanation.',
  },
  {
    q: 'What if someone is still in a room?',
    a: 'Anyone can press Stay for 15 to 120 minutes. The room keeps its devices on until that time passes.',
  },
]

const SAMPLE_ROOMS = [
  { name: 'Room A', people: 12, stage: 'Normal', cls: 'bg-emerald-100 text-emerald-800', dot: 'bg-emerald-500' },
  { name: 'Room B', people: 0, stage: 'Warning', cls: 'bg-amber-100 text-amber-800', dot: 'bg-amber-500' },
  { name: 'Room C', people: 0, stage: 'Reduced', cls: 'bg-orange-100 text-orange-800', dot: 'bg-orange-500' },
  { name: 'Room D', people: 0, stage: 'Off', cls: 'bg-slate-200 text-slate-700', dot: 'bg-slate-500' },
]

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
    <div className="rounded-xl border border-slate-200 bg-white">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left text-sm font-semibold text-slate-900"
      >
        {item.q}
        <span aria-hidden="true" className={`text-slate-400 transition-transform ${open ? 'rotate-45' : ''}`}>+</span>
      </button>
      {open && <p className="px-4 pb-4 text-sm leading-relaxed text-slate-600">{item.a}</p>}
    </div>
  )
}

function PreviewMock() {
  return (
    <div className="mx-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
      <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
        <span className="h-3 w-3 rounded-full bg-red-400" aria-hidden="true" />
        <span className="h-3 w-3 rounded-full bg-amber-400" aria-hidden="true" />
        <span className="h-3 w-3 rounded-full bg-emerald-400" aria-hidden="true" />
        <span className="mx-auto text-xs text-slate-500">Operator dashboard (preview)</span>
        <SimulatedBadge />
      </div>
      <div className="grid gap-3 p-4 sm:grid-cols-2">
        {SAMPLE_ROOMS.map((r) => (
          <div key={r.name} className="rounded-xl border border-slate-200 p-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">{r.name}</span>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${r.cls}`}>
                <span className={`h-2 w-2 rounded-full ${r.dot}`} aria-hidden="true" />
                {r.stage}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">{r.people} people (example)</p>
          </div>
        ))}
      </div>
      <p className="border-t border-slate-100 px-4 py-2 text-center text-[11px] text-slate-500">
        Illustration with made-up example rooms. Not live data.
      </p>
    </div>
  )
}

export default function Landing({ onEnter }) {
  const enter = () => {
    if (typeof onEnter === 'function') onEnter()
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50 via-white to-slate-50 text-slate-900">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <div className="flex items-center gap-2 font-bold tracking-tight">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-600 text-white">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
              <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
            </svg>
          </span>
          Campus Energy Guard
        </div>
        <button
          type="button"
          onClick={enter}
          className="rounded-full border border-slate-300 bg-white px-4 py-1.5 text-sm font-semibold hover:bg-slate-50"
        >
          Sign in
        </button>
      </header>

      <main>
        <section className="mx-auto max-w-4xl px-4 pb-12 pt-10 text-center sm:pt-16">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-3 py-1 text-[11px] font-bold tracking-[0.18em] text-emerald-800">
            <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
            CAMPUS ENERGY · SIMULATED PROTOTYPE
          </span>
          <h1 className="mt-6 font-serif text-4xl font-bold tracking-tight sm:text-6xl">
            Save energy on campus.
            <span className="block text-slate-500">Never lock a student out.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Empty rooms step down in stages, students find a free room in seconds, and staff see
            what the savings mean. Everything you will see here runs on simulated data.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={enter}
              className="rounded-full bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-600/25 hover:bg-emerald-700"
            >
              Open the prototype
            </button>
            <a
              href="#how-it-works"
              className="rounded-full border border-slate-300 bg-white px-6 py-3 text-sm font-semibold hover:bg-slate-50"
            >
              How it works →
            </a>
          </div>
        </section>

        <section className="px-4 pb-16">
          <PreviewMock />
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-16">
          <p className="text-center text-xs font-bold tracking-[0.18em] text-slate-500">CHOOSE YOUR VIEW</p>
          <h2 className="mt-2 text-center font-serif text-3xl font-bold">Three screens, one system</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {FEATURES.map((f) => (
              <article key={f.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
                  <Icon>{f.icon}</Icon>
                </span>
                <p className="mt-4 text-[11px] font-bold tracking-[0.18em] text-slate-500">{f.tag}</p>
                <h3 className="mt-1 text-lg font-semibold">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="how-it-works" className="bg-slate-900 px-4 py-16 text-white">
          <div className="mx-auto max-w-5xl">
            <p className="text-center text-xs font-bold tracking-[0.18em] text-emerald-300">HOW IT WORKS</p>
            <h2 className="mt-2 text-center font-serif text-3xl font-bold">Sense, decide, explain</h2>
            <ol className="mt-8 grid gap-4 md:grid-cols-3">
              {STEPS.map((s) => (
                <li key={s.n} className="rounded-2xl border border-white/10 bg-white/5 p-6">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-emerald-500 text-sm font-bold text-slate-900">
                    {s.n}
                  </span>
                  <h3 className="mt-3 text-lg font-semibold">{s.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-300">{s.text}</p>
                </li>
              ))}
            </ol>
            <p className="mt-6 text-center text-xs text-slate-400">
              Stage timing is configurable. Defaults: Warning after 10, Reduced after 15, Off after 20 empty minutes.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-4 py-16">
          <p className="text-center text-xs font-bold tracking-[0.18em] text-slate-500">GOT QUESTIONS?</p>
          <h2 className="mt-2 text-center font-serif text-3xl font-bold">Frequently asked questions</h2>
          <div className="mt-8 space-y-3">
            {FAQ.map((item) => (
              <Faq key={item.q} item={item} />
            ))}
          </div>
        </section>

        <section className="px-4 pb-16">
          <div className="mx-auto max-w-3xl rounded-2xl bg-emerald-600 px-6 py-10 text-center text-white">
            <h2 className="font-serif text-2xl font-bold sm:text-3xl">See it with a simulated campus</h2>
            <p className="mt-2 text-sm text-emerald-50">Pick a role, press play and watch rooms empty out.</p>
            <button
              type="button"
              onClick={enter}
              className="mt-5 rounded-full bg-white px-6 py-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
            >
              Open the prototype
            </button>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
        Campus Energy Guard · CIU Inter-University Hackathon 2026 · Simulated prototype, no real building data.
      </footer>
    </div>
  )
}
