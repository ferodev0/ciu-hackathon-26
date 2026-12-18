import { useEffect, useRef, useState } from 'react'
import { getClock, setSim, tick } from './dataAdapter.js'

// Re-runs `load` every `ms` and returns the latest { data, error }.
export function usePoll(load, deps = [], ms = 1000) {
  const [state, setState] = useState({ data: null, error: null })
  const ref = useRef(load)
  ref.current = load
  useEffect(() => {
    let alive = true
    const run = async () => {
      const res = await ref.current()
      if (alive) setState(res.ok ? { data: res.data, error: null } : { data: null, error: res.error })
    }
    run()
    const id = setInterval(run, ms)
    const onStateChange = () => {
      run()
    }
    window.addEventListener('ceg:state-change', onStateChange)
    return () => {
      alive = false
      clearInterval(id)
      window.removeEventListener('ceg:state-change', onStateChange)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ms, ...deps])
  return state
}

// Mount ONCE (in AppShell). Advances the simulation clock every real second
// while running, and exposes controls.
export function useSimulation() {
  const [clock, setClock] = useState(getClock())
  useEffect(() => {
    const id = setInterval(async () => {
      const c = getClock()
      if (c.running) await tick(c.speed)
      setClock(getClock())
    }, 1000)
    const onStateChange = () => setClock(getClock())
    window.addEventListener('ceg:state-change', onStateChange)
    return () => {
      clearInterval(id)
      window.removeEventListener('ceg:state-change', onStateChange)
    }
  }, [])
  const control = async (opts) => {
    const res = await setSim(opts)
    setClock(getClock())
    return res
  }
  return { clock, control }
}
