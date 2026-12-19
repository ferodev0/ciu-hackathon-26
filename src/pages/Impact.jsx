import { useState } from 'react'
import { impact } from '../components/dataAdapter.js'
import { usePoll } from '../components/hooks.js'
import { Card, EstimateTag, InlineMessage, SimulatedBadge } from '../components/ui.jsx'
import { useLang } from '../components/i18n.js'

function CompareBar({ label, without, withSys, unit }) {
  const { t } = useLang()
  const max = Math.max(without, withSys, 1)
  const withoutPct = Math.round((without / max) * 100)
  const withPct = Math.round((withSys / max) * 100)
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200">
        <span>
          {label}
          <EstimateTag />
        </span>
        <span className="tabular-nums text-slate-500 dark:text-slate-400">
          {without} → <strong className="text-emerald-700 dark:text-emerald-400">{withSys} {unit}</strong>
        </span>
      </div>
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span className="w-14 shrink-0 text-[11px] text-slate-500 dark:text-slate-400">{t('impact.without')}</span>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div className="h-full rounded-full bg-slate-400 dark:bg-slate-500" style={{ width: `${withoutPct}%` }} />
          </div>
          <span className="w-16 shrink-0 text-right text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
            {without} {unit}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-14 shrink-0 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">{t('impact.with')}</span>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-emerald-50 dark:bg-emerald-950/70">
            <div className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500" style={{ width: `${withPct}%` }} />
          </div>
          <span className="w-16 shrink-0 text-right text-[11px] font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {withSys} {unit}
          </span>
        </div>
      </div>
    </div>
  )
}

function CopyLine({ title, text }) {
  const { t } = useLang()
  const [status, setStatus] = useState('')
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setStatus(t('impact.copied'))
      setTimeout(() => setStatus(''), 2000)
    } catch {
      setStatus(t('impact.copyFail'))
    }
  }
  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/70 p-3.5">
      <div>
        <p className="text-[11px] font-bold tracking-wide text-slate-500 dark:text-slate-400 uppercase">{title}</p>
        <p className="mt-1.5 select-all text-sm leading-relaxed text-slate-800 dark:text-slate-200">{text}</p>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={copy}
          className="rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          {t('impact.copy')}
        </button>
        {status && (
          <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400" role="status">
            {status}
          </span>
        )}
      </div>
    </div>
  )
}

export default function Impact() {
  const { t: tr, d } = useLang()
  const { data, error } = usePoll(() => impact(), [], 5000)

  if (!data) {
    return (
      <main className="mx-auto w-full max-w-5xl space-y-4 px-3.5 py-5 sm:px-4 sm:py-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">{tr('impact.title')}</h1>
        <InlineMessage kind={error ? 'error' : 'info'}>{d(error) || tr('impact.loading')}</InlineMessage>
      </main>
    )
  }

  const { without, with: withSys, savings, summaryTexts: t } = data

  return (
    <main className="mx-auto w-full max-w-5xl space-y-5 px-3.5 py-5 sm:px-4 sm:py-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {tr('impact.titleFull')}
          </h1>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
            {tr('impact.sub', { s: tr(`impact.sc.${data.scenario}`), h: data.openHours })}
          </p>
        </div>
        <SimulatedBadge>{tr('impact.badge')}</SimulatedBadge>
      </header>

      {/* Hero savings KPI strip */}
      <div className="grid gap-3.5 sm:grid-cols-3">
        <div className="rounded-2xl dark:border dark:border-emerald-500/40 bg-emerald-600 p-4 text-white shadow-sm shadow-emerald-600/20 dark:shadow-emerald-950/40 sm:p-5">
          <p className="text-xs font-semibold text-emerald-100 uppercase">
            {tr('impact.saved')} <span className="opacity-80">{tr('impact.est')}</span>
          </p>
          <p className="mt-1.5 text-3xl font-bold tabular-nums">
            {savings.kwhPerDay} <span className="text-base font-medium">{tr('impact.kwhDay')}</span>
          </p>
          <p className="mt-1 text-xs text-emerald-100">{tr('impact.reduction', { p: savings.percent })}</p>
        </div>

        <Card>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">
            {tr('impact.co2')} <EstimateTag />
          </p>
          <p className="mt-1.5 text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            ≈ {savings.co2eKgPerDay} <span className="text-base font-medium text-slate-500 dark:text-slate-400">{tr('impact.kgDay')}</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{tr('impact.co2note')}</p>
        </Card>

        <Card>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">
            {tr('impact.time')} <EstimateTag />
          </p>
          <p className="mt-1.5 text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {savings.studentMinutes} <span className="text-base font-medium text-slate-500 dark:text-slate-400">{tr('common.min')}</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {tr('impact.timeNote', { a: withSys.studentMinutes, b: without.studentMinutes })}
          </p>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">{tr('impact.envTitle')}</h2>
          <CompareBar
            label={tr('impact.elecDay')}
            without={without.kwhPerDay}
            withSys={withSys.kwhPerDay}
            unit="kWh"
          />
          <CompareBar
            label={tr('impact.co2Day')}
            without={without.co2eKgPerDay}
            withSys={withSys.co2eKgPerDay}
            unit="kg"
          />
          <p className="border-t border-slate-100 dark:border-slate-800 pt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {tr('impact.netAi', { n: withSys.aiServerKwhPerDay })} {d(data.aiServerNote)}
          </p>
        </Card>

        <Card className="space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {tr('impact.studentTitle')}
          </h2>
          <CompareBar
            label={tr('impact.scA')}
            without={without.studentMinutes}
            withSys={withSys.studentMinutes}
            unit={tr('common.min')}
          />
          <div className="rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/70 p-3 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
            {d(t.scenarioB)}
          </div>
          <p className="border-t border-slate-100 dark:border-slate-800 pt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {tr('impact.withoutExpl')}
          </p>
        </Card>
      </div>

      <Card className="space-y-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {tr('impact.formTitle')}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {tr('impact.formSub')} <code>Project_Summary.pdf</code>.
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <CopyLine title={tr('impact.cA')} text={d(t.scenarioA)} />
          <CopyLine title={tr('impact.cB')} text={d(t.scenarioB)} />
          <CopyLine title={tr('impact.cStudent')} text={d(t.studentBenefit)} />
          <CopyLine title={tr('impact.cEnv')} text={d(t.environmentalBenefit)} />
        </div>
      </Card>

      <Card>
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">{tr('impact.assumpTitle')}</h2>
        <ul className="mt-2.5 grid gap-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300 sm:grid-cols-2">
          <li className="rounded-lg bg-slate-50 dark:border dark:border-slate-800/80 dark:bg-slate-950/70 px-3 py-2 text-xs">
            <span className="font-semibold text-slate-900 dark:text-slate-100">{tr('impact.baseline')}</span>{' '}
            {tr('impact.baselineText')}
          </li>
          {data.assumptions.map((a) => (
            <li key={a.key} className="rounded-lg bg-slate-50 dark:border dark:border-slate-800/80 dark:bg-slate-950/70 px-3 py-2 text-xs">
              <span className="font-semibold text-slate-900 dark:text-slate-100">{d(a.label)}:</span> {d(a.value)}
            </li>
          ))}
          <li className="rounded-lg bg-amber-50/70 dark:border dark:border-amber-500/30 dark:bg-amber-950/40 px-3 py-2 text-xs text-amber-950 dark:text-amber-200 sm:col-span-2">
            <span className="font-semibold">{tr('impact.limit')}</span> {tr('impact.limitText')}
          </li>
        </ul>
      </Card>
    </main>
  )
}
