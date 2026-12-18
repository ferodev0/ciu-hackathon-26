import { useState } from 'react'
import { useSimulation } from '../components/hooks.js'
import Alerts from './Alerts.jsx'
import Impact from './Impact.jsx'
import OperatorDashboard from './OperatorDashboard.jsx'
import RoleGate from './RoleGate.jsx'
import RoomPanel from './RoomPanel.jsx'
import StudentFinder from './StudentFinder.jsx'

// Tabs are plain React state (no router). Add Alerts and Impact here when they exist.
const TABS = [
  { id: 'dashboard', label: 'Dashboard', roles: ['staff'] },
  { id: 'alerts', label: 'Alerts', roles: ['staff'] },
  { id: 'impact', label: 'Impact', roles: ['staff'] },
  { id: 'room', label: 'Room panel', roles: ['student', 'staff'] },
  { id: 'finder', label: 'Student finder', roles: ['student', 'staff'] },
]

export default function AppShell() {
  const [role, setRole] = useState(null)
  const [tab, setTab] = useState(null)
  const { clock, control } = useSimulation()

  if (!role) {
    return (
      <RoleGate
        onChoose={(r) => {
          setRole(r)
          setTab(r === 'staff' ? 'dashboard' : 'finder')
        }}
      />
    )
  }

  const tabs = TABS.filter((t) => t.roles.includes(role))

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <nav className="sticky top-0 z-10 flex items-center gap-1 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2">
        <span className="mr-2 hidden shrink-0 text-sm font-bold text-emerald-700 sm:block">Campus Energy Guard</span>
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            aria-current={tab === t.id ? 'page' : undefined}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold ${tab === t.id ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
          >
            {t.label}
          </button>
        ))}
        <span className="ml-auto shrink-0 pl-2 text-xs text-slate-500">
          {role} · {clock.time}
        </span>
        <button
          type="button"
          onClick={() => {
            setRole(null)
            setTab(null)
          }}
          className="shrink-0 rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
        >
          Switch role
        </button>
      </nav>

      {tab === 'dashboard' && <OperatorDashboard clock={clock} control={control} />}
      {tab === 'alerts' && <Alerts role={role} />}
      {tab === 'impact' && <Impact />}
      {tab === 'room' &&<RoomPanel role={role} />}
      {tab === 'finder' && <StudentFinder />}
    </div>
  )
}
