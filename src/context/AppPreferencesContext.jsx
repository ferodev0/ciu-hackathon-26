import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { SUPPORTED_LANGS, TRANSLATIONS } from '../i18n/translations.js'

const LANG_STORAGE_KEY = 'campus-energy-guard:lang'
const THEME_STORAGE_KEY = 'campus-energy-guard:theme'

const PreferencesContext = createContext(null)

function readInitialLang() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY)
      if (saved && SUPPORTED_LANGS.includes(saved)) return saved
    }
  } catch {
    // ignore storage errors
  }
  return 'en'
}

function readInitialTheme() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
      if (saved === 'light' || saved === 'dark') return saved
    }
  } catch {
    // ignore storage errors
  }
  return 'dark'
}

export function AppPreferencesProvider({ children }) {
  const [lang, setLangState] = useState(readInitialLang)
  const [theme, setThemeState] = useState(readInitialTheme)

  useEffect(() => {
    try {
      window.localStorage?.setItem(LANG_STORAGE_KEY, lang)
    } catch {
      // ignore
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang
      const dict = TRANSLATIONS[lang] || TRANSLATIONS.en
      document.title = dict.appName
    }
  }, [lang])

  useEffect(() => {
    try {
      window.localStorage?.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // ignore
    }
    if (typeof document !== 'undefined') {
      const root = document.documentElement
      root.classList.toggle('dark', theme === 'dark')
      root.style.colorScheme = theme
    }
  }, [theme])

  const value = useMemo(() => {
    const t = TRANSLATIONS[lang] || TRANSLATIONS.en
    return {
      lang,
      setLang: (next) => {
        if (SUPPORTED_LANGS.includes(next)) setLangState(next)
      },
      toggleLang: () => setLangState((prev) => (prev === 'en' ? 'tr' : 'en')),
      t,
      theme,
      isDark: theme === 'dark',
      setTheme: (next) => {
        if (next === 'light' || next === 'dark') setThemeState(next)
      },
      toggleTheme: () => setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark')),
    }
  }, [lang, theme])

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext)
  if (!ctx) {
    throw new Error('usePreferences must be used within AppPreferencesProvider')
  }
  return ctx
}

export function useI18n() {
  const { lang, setLang, toggleLang, t } = usePreferences()
  return { lang, setLang, toggleLang, t }
}

export function useTheme() {
  const { theme, isDark, setTheme, toggleTheme } = usePreferences()
  return { theme, isDark, setTheme, toggleTheme }
}
