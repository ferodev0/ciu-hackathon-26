import { useState } from 'react'
import { useSimulation } from '../components/hooks.js'
import { BrandMark } from '../components/ui.jsx'
import Alerts from './Alerts.jsx'
import Impact from './Impact.jsx'
import OperatorDashboard from './OperatorDashboard.jsx'
import RoleGate from './RoleGate.jsx'
import RoomPanel from './RoomPanel.jsx'
import StudentFinder from './StudentFinder.jsx'

const TABS = [
  { id: 'dashboard', label: 'Dashboard', roles: ['staff'] },
  { id: 'alerts', label: 'Alerts', roles: ['staff'] },
  { id: 'impact', label: 'Impact', roles: ['staff'] },
  { id: 'room', label: 'Room panel', roles: ['student', 'staff'] },
  { id: 'finder', label: 'Student finder', roles: ['student', 'staff'] },
]

export default function AppShell({ onRoleChange } = {}) {
  const [role, setRole] = useState(null)
  const [tab, setTab] = useState(null)
  const { clock, control } = useSimulation()

  if (!role) {
    return (
      <RoleGate
        onChoose={(r) => {
          setRole(r)
          setTab(r === 'staff' ? 'dashboard' : 'finder')
          onRoleChange?.(r)
        }}
      />
    )
  }

  const tabs = TABS.filter((t) => t.roles.includes(role))

  return (
    <div className="min-h-screen pb-20 text-slate-900">
      <nav className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-2.5 sm:px-4">
          <div className="mr-1 flex shrink-0 items-center gap-2">
            <BrandMark />
            <span className="hidden text-sm font-bold tracking-tight text-slate-900 md:inline">
              Campus Energy Guard
            </span>
          </div>

          <div className="no-scrollbar flex flex-1 items-center gap-1 overflow-x-auto rounded-xl bg-slate-100/90 p-1">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                aria-current={tab === t.id ? 'page' : undefined}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold sm:text-sm ${
                  tab === t.id
                    ? 'bg-white text-emerald-700 shadow-2xs ring-1 ring-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="ml-1 flex shrink-0 items-center gap-1.5">
            <span className="hidden items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 tabular-nums sm:inline-flex">
              <span
                className={`h-1.5 w-1.5 rounded-full ${clock.running ? 'bg-emerald-500' : 'bg-slate-400'}`}
                aria-hidden="true"
              />
              {clock.time}
            </span>
            <span className="hidden rounded-full bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 capitalize ring-1 ring-emerald-200/70 lg:inline-block">
              {role}
            </span>
            <button
              type="button"
              onClick={() => {
                setRole(null)
                setTab(null)
                onRoleChange?.(null)
              }}
              className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Switch role
            </button>
          </div>
        </div>
      </nav>

      {tab === 'dashboard' && <OperatorDashboard clock={clock} control={control} />}
      {tab === 'alerts' && <Alerts role={role} />}
      {tab === 'impact' && <Impact />}
      {tab === 'room' && <RoomPanel role={role} />}
      {tab === 'finder' && <StudentFinder />}
    </div>
  )
}
