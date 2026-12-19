import { useLang } from './i18n.js'

// Small TR/EN button. Shows the language you would switch to.
export default function LangToggle({ className = '' }) {
  const { lang, toggle, t } = useLang()
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={t('lang.switch')}
      title={t('lang.switch')}
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 ${className}`}
    >
      {lang === 'tr' ? 'EN' : 'TR'}
    </button>
  )
}
