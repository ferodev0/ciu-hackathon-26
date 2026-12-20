import { PreferenceToggles } from '../components/PreferenceToggles.jsx'
import { BrandMark, SimulatedBadge } from '../components/ui.jsx'
import { useI18n } from '../context/AppPreferencesContext.jsx'

export default function RoleGate({ onChoose, onHome }) {
  const { t } = useI18n()

  return (
    <div className="relative min-h-screen w-full bg-[#f4f7f6] bg-[radial-gradient(1200px_500px_at_50%_-120px,rgba(16,185,129,0.10),transparent_65%)] text-slate-900 dark:bg-slate-950 dark:bg-[radial-gradient(1200px_500px_at_50%_-120px,rgba(16,185,129,0.14),transparent_65%)] dark:text-slate-100">
      <div className="mx-auto flex max-w-6xl justify-end px-4 pt-4">
        <PreferenceToggles />
      </div>
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-lg flex-col justify-center gap-6 px-4 py-6 pb-24">
        <header className="space-y-3 text-center">
          <button
            type="button"
            onClick={() => onHome?.()}
            title={t.common.backToLanding}
            className="group mx-auto flex flex-col items-center gap-3 rounded-2xl px-3 py-1 hover:opacity-90"
          >
            <BrandMark className="h-12 w-12 rounded-2xl shadow-md shadow-emerald-600/20 transition-transform group-hover:scale-105 dark:shadow-emerald-950/50" />
            <div>
              <p className="text-xs font-semibold tracking-wider text-emerald-700 uppercase dark:text-emerald-400">
                {t.roleGate.track}
              </p>
              <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-slate-100">
                {t.brandTitle}
              </h1>
            </div>
          </button>
          <p className="mx-auto max-w-md text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
            {t.roleGate.subtitle}
          </p>
        </header>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-lg shadow-slate-900/5 sm:p-6 dark:border-slate-800 dark:bg-slate-900 dark:shadow-xl dark:shadow-black/40">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t.roleGate.chooseTitle}
            </p>
            <SimulatedBadge>{t.roleGate.simulatedSignIn}</SimulatedBadge>
          </div>

          <div className="mt-4 space-y-3">
            <button
              type="button"
              onClick={() => onChoose('student')}
              className="group flex w-full items-center gap-3.5 rounded-xl bg-emerald-600 px-4 py-3.5 text-left text-white shadow-sm shadow-emerald-600/20 hover:bg-emerald-500 active:scale-[0.99] dark:shadow-emerald-950/40"
            >
              <span
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/15"
                aria-hidden="true"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  className="h-5 w-5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                  <path d="M6 12v5c3 3 9 3 12 0v-5" />
                </svg>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-bold">{t.roleGate.studentTitle}</span>
                <span className="block text-xs text-emerald-100">{t.roleGate.studentDesc}</span>
              </span>
              <span className="text-lg text-emerald-100 group-hover:translate-x-0.5" aria-hidden="true">
                →
              </span>
            </button>

            <button
              type="button"
              onClick={() => onChoose('staff')}
              className="group flex w-full items-center gap-3.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-left text-slate-900 hover:border-emerald-400 hover:bg-slate-100/80 active:scale-[0.99] dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:border-emerald-500/50 dark:hover:bg-slate-800"
            >
              <span
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-slate-700 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700"
                aria-hidden="true"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  className="h-5 w-5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="3" y="3" width="7" height="9" rx="1" />
                  <rect x="14" y="3" width="7" height="5" rx="1" />
                  <rect x="14" y="12" width="7" height="9" rx="1" />
                  <rect x="3" y="16" width="7" height="5" rx="1" />
                </svg>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-base font-bold">{t.roleGate.staffTitle}</span>
                <span className="block text-xs text-slate-600 dark:text-slate-300">
                  {t.roleGate.staffDesc}
                </span>
              </span>
              <span
                className="text-lg text-slate-400 group-hover:translate-x-0.5 group-hover:text-emerald-600 dark:group-hover:text-emerald-400"
                aria-hidden="true"
              >
                →
              </span>
            </button>
          </div>

          <p className="mt-4 border-t border-slate-100 pt-3.5 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:text-slate-400">
            {t.roleGate.demoNote}
          </p>
        </section>

        <ul className="grid grid-cols-3 gap-2 text-center text-[11px] font-medium text-slate-500 dark:text-slate-400">
          {t.roleGate.pillars.map((p) => (
            <li
              key={p.title}
              className="rounded-xl border border-slate-200/80 bg-white/80 px-2 py-2.5 dark:border-slate-800 dark:bg-slate-900/80"
            >
              <span className="block font-bold text-slate-900 dark:text-slate-100">{p.title}</span>
              {p.desc}
            </li>
          ))}
        </ul>
      </main>
    </div>
  )
}
