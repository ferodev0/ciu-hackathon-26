import { useSyncExternalStore } from 'react'

// Tiny hash router (no dependency): the address is the single source of truth, so refresh,
// the browser back/forward buttons and pasted links all work.
//   #/                 landing page
//   #/start            role chooser
//   #/staff/<tab>      staff screens: dashboard, alerts, impact, room, finder
//   #/student/<tab>    student screens: room, finder
export const ROLE_TABS = {
  staff: ['dashboard', 'alerts', 'impact', 'room', 'finder'],
  student: ['finder', 'room'],
}

export function parseHash(hash) {
  // In-page anchors on the landing page (#how-it-works) are not routes: leave them alone.
  if (hash && !String(hash).startsWith('#/')) return { view: 'landing' }
  const parts = String(hash || '').replace(/^#\/?/, '').split('/').filter(Boolean)
  if (parts.length === 0) return { view: 'landing' }
  if (parts[0] === 'start') return { view: 'gate' }
  const [role, tab] = parts
  if (ROLE_TABS[role]) {
    const valid = tab && ROLE_TABS[role].includes(tab)
    return { view: 'app', role, tab: valid ? tab : ROLE_TABS[role][0], fixed: !valid }
  }
  return { view: 'landing', fixed: true }
}

export function hrefFor(route) {
  if (route.view === 'gate') return '#/start'
  if (route.view === 'app') return `#/${route.role}/${route.tab}`
  return '#/'
}

export function navigate(route, { replace = false } = {}) {
  const href = hrefFor(route)
  if (replace) history.replaceState(null, '', href)
  else if (location.hash !== href) history.pushState(null, '', href)
  window.dispatchEvent(new HashChangeEvent('hashchange'))
  window.scrollTo(0, 0)
}

function subscribe(cb) {
  window.addEventListener('hashchange', cb)
  window.addEventListener('popstate', cb)
  return () => {
    window.removeEventListener('hashchange', cb)
    window.removeEventListener('popstate', cb)
  }
}

export function useHash() {
  return useSyncExternalStore(subscribe, () => location.hash, () => '')
}
