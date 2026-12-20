import { usePreferences } from '../context/AppPreferencesContext.jsx'

export function PreferenceToggles({ compact = false }) {
  const { lang, setLang, isDark, toggleTheme, t } = usePreferences()

  return (
    <div className="inline-flex shrink-0 items-center gap-1.5">
      <div
        role="group"
        aria-label={t.common.languageLabel}
        className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/90 p-0.5 dark:border-slate-700/80 dark:bg-slate-900"
      >
        <button
          type="button"
          onClick={() => setLang('en')}
          aria-pressed={lang === 'en'}
          className={`rounded-md px-2 py-1 text-[11px] font-bold tracking-wide transition-colors ${
            lang === 'en'
              ? 'bg-white text-emerald-700 shadow-2xs ring-1 ring-slate-200/80 dark:bg-slate-800 dark:text-emerald-400 dark:ring-slate-700'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          EN
        </button>
        <button
          type="button"
          onClick={() => setLang('tr')}
          aria-pressed={lang === 'tr'}
          className={`rounded-md px-2 py-1 text-[11px] font-bold tracking-wide transition-colors ${
            lang === 'tr'
              ? 'bg-white text-emerald-700 shadow-2xs ring-1 ring-slate-200/80 dark:bg-slate-800 dark:text-emerald-400 dark:ring-slate-700'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          TR
        </button>
      </div>

      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDark ? t.common.switchToLight : t.common.switchToDark}
        title={isDark ? t.common.switchToLight : t.common.switchToDark}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        {isDark ? (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-4 w-4 text-amber-400"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
          </svg>
        ) : (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-4 w-4 text-slate-700"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
          </svg>
        )}
        {!compact && (
          <span className="hidden sm:inline">
            {isDark ? t.common.themeLight : t.common.themeDark}
          </span>
        )}
      </button>
    </div>
  )
}
