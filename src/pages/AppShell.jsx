import { useState } from 'react'
import { PreferenceToggles } from '../components/PreferenceToggles.jsx'
import { useSimulation } from '../components/hooks.js'
import { BrandMark } from '../components/ui.jsx'
import { useI18n } from '../context/AppPreferencesContext.jsx'
import Alerts from './Alerts.jsx'
import Impact from './Impact.jsx'
import OperatorDashboard from './OperatorDashboard.jsx'
import RoleGate from './RoleGate.jsx'
import RoomPanel from './RoomPanel.jsx'
import StudentFinder from './StudentFinder.jsx'

const TABS = [
  { id: 'dashboard', roles: ['staff'] },
  { id: 'alerts', roles: ['staff'] },
  { id: 'impact', roles: ['staff'] },
  { id: 'room', roles: ['student', 'staff'] },
  { id: 'finder', roles: ['student', 'staff'] },
]

export default function AppShell({ onRoleChange, onHome } = {}) {
  const { t } = useI18n()
  const [role, setRole] = useState(null)
  const [tab, setTab] = useState(null)
  const { clock, control } = useSimulation()

  if (!role) {
    return (
      <RoleGate
        onHome={onHome}
        onChoose={(r) => {
          setRole(r)
          setTab(r === 'staff' ? 'dashboard' : 'finder')
          onRoleChange?.(r)
        }}
      />
    )
  }

  const tabs = TABS.filter((item) => item.roles.includes(role))

  return (
    <div className="min-h-screen bg-[#f4f7f6] bg-[radial-gradient(1200px_500px_at_50%_-120px,rgba(16,185,129,0.09),transparent_65%)] pb-20 text-slate-900 dark:bg-slate-950 dark:bg-[radial-gradient(1200px_500px_at_50%_-120px,rgba(16,185,129,0.12),transparent_65%)] dark:text-slate-100">
      <nav className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-2.5 sm:px-4">
          <button
            type="button"
            onClick={() => onHome?.()}
            title={t.common.backToLanding}
            className="mr-1 flex shrink-0 items-center gap-2 rounded-lg px-1 py-0.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800/70"
          >
            <BrandMark />
            <span className="hidden text-sm font-bold tracking-tight text-slate-900 md:inline dark:text-slate-100">
              {t.brandTitle}
            </span>
          </button>

          <div className="no-scrollbar flex flex-1 items-center gap-1 overflow-x-auto rounded-xl border border-slate-200/80 bg-slate-100/90 p-1 dark:border-slate-800 dark:bg-slate-900">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                aria-current={tab === item.id ? 'page' : undefined}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold sm:text-sm ${
                  tab === item.id
                    ? 'bg-white text-emerald-700 shadow-2xs ring-1 ring-slate-200/80 dark:bg-slate-800 dark:text-emerald-400 dark:shadow-xs dark:ring-slate-700'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {t.nav[item.id]}
              </button>
            ))}
          </div>

          <div className="ml-1 flex shrink-0 items-center gap-1.5">
            <span className="hidden items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 tabular-nums ring-1 ring-slate-200/80 sm:inline-flex dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-800">
              <span
                className={`h-1.5 w-1.5 rounded-full ${clock.running ? 'bg-emerald-500 dark:bg-emerald-400' : 'bg-slate-400 dark:bg-slate-500'}`}
                aria-hidden="true"
              />
              {clock.time}
            </span>
            <span className="hidden rounded-full bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200/70 lg:inline-block dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30">
              {t.roles[role] ?? role}
            </span>
            <PreferenceToggles compact />
            <button
              type="button"
              onClick={() => {
                setRole(null)
                setTab(null)
                onRoleChange?.(null)
              }}
              className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {t.nav.switchRole}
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
