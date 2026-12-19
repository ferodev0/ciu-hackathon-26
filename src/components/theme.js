import { useSyncExternalStore } from 'react'

// Light/dark theme. Default follows the system setting; the button stores an explicit choice.
const KEY = 'ceg-theme'
const listeners = new Set()

const media = () =>
  typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null

function stored() {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : null
  } catch {
    return null
  }
}

function current() {
  return stored() ?? (media()?.matches ? 'dark' : 'light')
}

function apply() {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('dark', current() === 'dark')
}

export function setTheme(theme) {
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    // storage unavailable: the choice only lasts for this page load
  }
  apply()
  listeners.forEach((l) => l())
}

function subscribe(cb) {
  listeners.add(cb)
  const mq = media()
  const onSystemChange = () => {
    if (!stored()) {
      apply()
      cb()
    }
  }
  mq?.addEventListener?.('change', onSystemChange)
  return () => {
    listeners.delete(cb)
    mq?.removeEventListener?.('change', onSystemChange)
  }
}

apply()

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, current, () => 'dark')
  return { theme, setTheme, toggle: () => setTheme(theme === 'dark' ? 'light' : 'dark') }
}
