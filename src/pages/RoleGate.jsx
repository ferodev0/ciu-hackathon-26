import { BrandMark, SimulatedBadge } from '../components/ui.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'

export default function RoleGate({ onChoose, onHome }) {
  return (
    <div className="relative min-h-screen w-full bg-slate-50 text-slate-900 dark:bg-slate-950 bg-[radial-gradient(1200px_500px_at_50%_-120px,rgba(16,185,129,0.14),transparent_65%)] dark:text-slate-100">
      <ThemeToggle className="absolute top-3 right-3" />
      <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col justify-center gap-6 px-4 py-10 pb-24">
        <header className="space-y-3 text-center">
          <button
            type="button"
            onClick={() => onHome?.()}
            title="Back to landing page"
            className="group mx-auto flex flex-col items-center gap-3 rounded-2xl px-3 py-1 hover:opacity-90"
          >
            <BrandMark className="h-12 w-12 rounded-2xl shadow-md shadow-emerald-600/20 dark:shadow-emerald-950/50 transition-transform group-hover:scale-105" />
            <div>
              <p className="text-xs font-semibold tracking-wider text-emerald-700 dark:text-emerald-400 uppercase">
                Sustainable Campus 2030 · Track 02
              </p>
              <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-4xl">
                Campus Energy Guard
              </h1>
            </div>
          </button>
          <p className="mx-auto max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
            Cut electricity waste in study spaces with staged smart-plug control and local AI
            alerts — without ever sacrificing comfort or access.
          </p>
        </header>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.06)] dark:border-slate-800 dark:bg-slate-900 dark:shadow-xl dark:shadow-black/40 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Choose how to enter</p>
            <SimulatedBadge>SIMULATED SIGN-IN</SimulatedBadge>
          </div>

          <div className="mt-4 space-y-3">
            <button
              type="button"
              onClick={() => onChoose('student')}
              className="group flex w-full items-center gap-3.5 rounded-xl bg-emerald-600 px-4 py-3.5 text-left text-white shadow-sm shadow-emerald-600/20 dark:shadow-emerald-950/40 hover:bg-emerald-700 dark:hover:bg-emerald-500 active:scale-[0.99]"
            >
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/15" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                  <path d="M6 12v5c3 3 9 3 12 0v-5" />
                </svg>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-bold">I am a student</span>
                <span className="block text-xs text-emerald-100">
                  Find an open, comfortable study room or extend your Stay
                </span>
              </span>
              <span className="text-lg text-emerald-100 group-hover:translate-x-0.5" aria-hidden="true">
                →
              </span>
            </button>

            <button
              type="button"
              onClick={() => onChoose('staff')}
              className="group flex w-full items-center gap-3.5 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3.5 text-left text-slate-900 hover:border-emerald-300 hover:bg-emerald-50/40 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:border-emerald-500/50 dark:hover:bg-slate-800 active:scale-[0.99]"
            >
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-slate-700 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="7" height="9" rx="1" />
                  <rect x="14" y="3" width="7" height="5" rx="1" />
                  <rect x="14" y="12" width="7" height="9" rx="1" />
                  <rect x="3" y="16" width="7" height="5" rx="1" />
                </svg>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-bold">I am facilities staff</span>
                <span className="block text-xs text-slate-600 dark:text-slate-300">
                  Monitor all 8 rooms, review AI alerts, and compare impact
                </span>
              </span>
              <span className="text-lg text-slate-400 group-hover:translate-x-0.5 group-hover:text-emerald-700 dark:group-hover:text-emerald-400" aria-hidden="true">
                →
              </span>
            </button>
          </div>

          <p className="mt-4 border-t border-slate-100 pt-3.5 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:text-slate-400">
            Demo sign-in with no password and no personal data. A real campus deployment would use
            university single sign-on.
          </p>
        </section>

        <ul className="grid grid-cols-3 gap-2 text-center text-[11px] font-medium text-slate-600 dark:text-slate-400">
          <li className="rounded-xl border border-slate-200/70 bg-white/70 px-2 py-2.5 dark:border-slate-800 dark:bg-slate-900/80">
            <span className="block font-bold text-slate-900 dark:text-slate-100">Warn → Eco → Off</span>
            Never cuts abruptly
          </li>
          <li className="rounded-xl border border-slate-200/70 bg-white/70 px-2 py-2.5 dark:border-slate-800 dark:bg-slate-900/80">
            <span className="block font-bold text-slate-900 dark:text-slate-100">Local AI</span>
            Runs on campus PC
          </li>
          <li className="rounded-xl border border-slate-200/70 bg-white/70 px-2 py-2.5 dark:border-slate-800 dark:bg-slate-900/80">
            <span className="block font-bold text-slate-900 dark:text-slate-100">Privacy-first</span>
            Anonymous counts
          </li>
        </ul>
      </main>
    </div>
  )
}
