import { useState } from 'react'
import { useSimulation } from '../components/hooks.js'
import { BrandMark } from '../components/ui.jsx'
import Alerts from './Alerts.jsx'
import Impact from './Impact.jsx'
import OperatorDashboard from './OperatorDashboard.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'
import LangToggle from '../components/LangToggle.jsx'
import { useLang } from '../components/i18n.js'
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

export default function AppShell({ onRoleChange, onHome } = {}) {
  const [role, setRole] = useState(null)
  const [tab, setTab] = useState(null)
  const { clock, control } = useSimulation()
  const { t } = useLang()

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

  const tabs = TABS.filter((x) => x.roles.includes(role))

  return (
    <div className="min-h-screen dark:bg-slate-950 dark:bg-[radial-gradient(1200px_500px_at_50%_-120px,rgba(16,185,129,0.12),transparent_65%)] pb-20 text-slate-900 dark:text-slate-100">
      <nav className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 dark:border-slate-800 dark:bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-2 gap-y-2 px-3 py-2.5 sm:flex-nowrap sm:px-4">
          <button
            type="button"
            onClick={() => onHome?.()}
            title={t('brand.back')}
            className="mr-1 flex shrink-0 items-center gap-2 rounded-lg px-1 py-0.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800/70"
          >
            <BrandMark />
            <span className="hidden text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 md:inline">
              Campus Energy Guard
            </span>
          </button>

          <div className="no-scrollbar order-last flex w-full basis-full items-center gap-1 overflow-x-auto sm:order-none sm:w-auto sm:flex-1 sm:basis-auto rounded-xl bg-slate-100/90 dark:border dark:border-slate-800 dark:bg-slate-900 p-1">
            {tabs.map((tb) => (
              <button
                key={tb.id}
                type="button"
                onClick={() => setTab(tb.id)}
                aria-current={tab === tb.id ? 'page' : undefined}
                className={`shrink-0 flex-1 rounded-lg px-2 py-1.5 text-center text-xs font-semibold sm:flex-none sm:px-3 sm:text-sm ${
                  tab === tb.id
                    ? 'bg-white text-emerald-700 shadow-2xs dark:bg-slate-800 dark:text-emerald-400 dark:shadow-xs ring-1 ring-slate-200/80 dark:ring-slate-700'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {t(`tab.${tb.id}`)}
              </button>
            ))}
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:ml-1">
            <span className="hidden items-center gap-1.5 rounded-full bg-slate-100 dark:bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 tabular-nums dark:ring-1 dark:ring-slate-800 sm:inline-flex">
              <span
                className={`h-1.5 w-1.5 rounded-full ${clock.running ? 'bg-emerald-500 dark:bg-emerald-400' : 'bg-slate-400 dark:bg-slate-500'}`}
                aria-hidden="true"
              />
              {clock.time}
            </span>
            <span className="hidden rounded-full bg-emerald-50 dark:bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 capitalize ring-1 ring-emerald-200/70 dark:ring-emerald-500/30 lg:inline-block">
              {t(`role.${role}`)}
            </span>
            <LangToggle />
            <ThemeToggle />
            <button
              type="button"
              onClick={() => {
                setRole(null)
                setTab(null)
                onRoleChange?.(null)
              }}
              className="min-w-[5.5rem] shrink-0 rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {t('nav.switchRole')}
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
