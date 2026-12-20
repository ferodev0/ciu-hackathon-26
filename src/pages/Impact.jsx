import { useState } from 'react'
import { impact } from '../components/dataAdapter.js'
import { usePoll } from '../components/hooks.js'
import { Card, EstimateTag, InlineMessage, SimulatedBadge } from '../components/ui.jsx'
import { useI18n } from '../context/AppPreferencesContext.jsx'

function CompareBar({ label, without, withSys, unit, withoutLabel, withLabel }) {
  const max = Math.max(without, withSys, 1)
  const withoutPct = Math.round((without / max) * 100)
  const withPct = Math.round((withSys / max) * 100)
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs font-medium text-slate-800 dark:text-slate-200">
        <span>
          {label}
          <EstimateTag />
        </span>
        <span className="tabular-nums text-slate-500 dark:text-slate-400">
          {without} →{' '}
          <strong className="text-emerald-700 dark:text-emerald-400">
            {withSys} {unit}
          </strong>
        </span>
      </div>
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span className="w-16 shrink-0 text-[11px] text-slate-500 dark:text-slate-400">
            {withoutLabel}
          </span>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-slate-400 dark:bg-slate-500"
              style={{ width: `${withoutPct}%` }}
            />
          </div>
          <span className="w-16 shrink-0 text-right text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
            {without} {unit}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-16 shrink-0 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
            {withLabel}
          </span>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-emerald-50 dark:bg-emerald-950/70">
            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${withPct}%` }} />
          </div>
          <span className="w-16 shrink-0 text-right text-[11px] font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
            {withSys} {unit}
          </span>
        </div>
      </div>
    </div>
  )
}

function CopyLine({ title, text, copyLabel, copiedLabel, manualLabel }) {
  const [status, setStatus] = useState('')
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setStatus(copiedLabel)
      setTimeout(() => setStatus(''), 2000)
    } catch {
      setStatus(manualLabel)
    }
  }
  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/70">
      <div>
        <p className="text-[11px] font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
          {title}
        </p>
        <p className="mt-1.5 select-all text-sm leading-relaxed text-slate-800 dark:text-slate-200">
          {text}
        </p>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={copy}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          {copyLabel}
        </button>
        {status && (
          <span
            className="text-xs font-medium text-emerald-700 dark:text-emerald-400"
            role="status"
          >
            {status}
          </span>
        )}
      </div>
    </div>
  )
}

export default function Impact() {
  const { lang, t } = useI18n()
  const { data, error } = usePoll(() => impact(undefined, lang), [lang], 5000)

  if (!data) {
    return (
      <main className="mx-auto w-full max-w-5xl space-y-4 px-3.5 py-5 sm:px-4 sm:py-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          {t.impact.title}
        </h1>
        <InlineMessage kind={error ? 'error' : 'info'}>
          {error || t.impact.loading}
        </InlineMessage>
      </main>
    )
  }

  const { without, with: withSys, savings, summaryTexts } = data
  const scenarioLabel =
    data.scenario === 'exam-week' ? t.impact.scenarioExamWeek : t.impact.scenarioNormal

  return (
    <main className="mx-auto w-full max-w-5xl space-y-5 px-3.5 py-5 sm:px-4 sm:py-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t.impact.fullTitle}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            {scenarioLabel} {t.impact.scenarioSuffix(data.openHours)}
          </p>
        </div>
        <SimulatedBadge>{t.impact.simulatedBadge}</SimulatedBadge>
      </header>

      {/* Hero savings KPI strip */}
      <div className="grid gap-3.5 sm:grid-cols-3">
        <div className="rounded-2xl border border-emerald-500/40 bg-emerald-600 p-4 text-white shadow-sm shadow-emerald-600/20 sm:p-5 dark:shadow-emerald-950/40">
          <p className="text-xs font-semibold text-emerald-100 uppercase">
            {t.impact.electricitySaved} <span className="opacity-80">{t.common.estShort}</span>
          </p>
          <p className="mt-1.5 text-3xl font-bold tabular-nums">
            {savings.kwhPerDay}{' '}
            <span className="text-base font-medium">{t.impact.kwhPerDay}</span>
          </p>
          <p className="mt-1 text-xs text-emerald-100">
            {t.impact.reductionNetOfAi(savings.percent)}
          </p>
        </div>

        <Card>
          <p className="text-xs font-semibold text-slate-500 uppercase dark:text-slate-400">
            {t.impact.co2Avoided} <EstimateTag />
          </p>
          <p className="mt-1.5 text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            ≈ {savings.co2eKgPerDay}{' '}
            <span className="text-base font-medium text-slate-500 dark:text-slate-400">
              {t.impact.kgPerDay}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {t.impact.emissionBasis}
          </p>
        </Card>

        <Card>
          <p className="text-xs font-semibold text-slate-500 uppercase dark:text-slate-400">
            {t.impact.studentTimeSaved} <EstimateTag />
          </p>
          <p className="mt-1.5 text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {savings.studentMinutes}{' '}
            <span className="text-base font-medium text-slate-500 dark:text-slate-400">
              {t.common.min}
            </span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {t.impact.scenarioACompare(withSys.studentMinutes, without.studentMinutes)}
          </p>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {t.impact.envComparison}
          </h2>
          <CompareBar
            label={t.impact.electricityPerDay}
            without={without.kwhPerDay}
            withSys={withSys.kwhPerDay}
            unit="kWh"
            withoutLabel={t.impact.without}
            withLabel={t.impact.with}
          />
          <CompareBar
            label={t.impact.co2PerDay}
            without={without.co2eKgPerDay}
            withSys={withSys.co2eKgPerDay}
            unit="kg"
            withoutLabel={t.impact.without}
            withLabel={t.impact.with}
          />
          <p className="border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:text-slate-400">
            {t.impact.aiServerNetPrefix(withSys.aiServerKwhPerDay)} {data.aiServerNote}
          </p>
        </Card>

        <Card className="space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {t.impact.studentComparison}
          </h2>
          <CompareBar
            label={t.impact.scenarioABarLabel}
            without={without.studentMinutes}
            withSys={withSys.studentMinutes}
            unit={t.common.min}
            withoutLabel={t.impact.without}
            withLabel={t.impact.with}
          />
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-200">
            {summaryTexts.scenarioB}
          </div>
          <p className="border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-500 dark:border-slate-800 dark:text-slate-400">
            {t.impact.studentComparisonFootnote}
          </p>
        </Card>
      </div>

      <Card className="space-y-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {t.impact.summaryTitle}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t.impact.summarySubPrefix} <code>Project_Summary.pdf</code>.
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <CopyLine
            title={t.impact.copyScenarioA}
            text={summaryTexts.scenarioA}
            copyLabel={t.impact.copyText}
            copiedLabel={t.impact.copied}
            manualLabel={t.impact.copyManual}
          />
          <CopyLine
            title={t.impact.copyScenarioB}
            text={summaryTexts.scenarioB}
            copyLabel={t.impact.copyText}
            copiedLabel={t.impact.copied}
            manualLabel={t.impact.copyManual}
          />
          <CopyLine
            title={t.impact.copyStudentBenefit}
            text={summaryTexts.studentBenefit}
            copyLabel={t.impact.copyText}
            copiedLabel={t.impact.copied}
            manualLabel={t.impact.copyManual}
          />
          <CopyLine
            title={t.impact.copyEnvBenefit}
            text={summaryTexts.environmentalBenefit}
            copyLabel={t.impact.copyText}
            copiedLabel={t.impact.copied}
            manualLabel={t.impact.copyManual}
          />
        </div>
      </Card>

      <Card>
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          {t.impact.assumptionsTitle}
        </h2>
        <ul className="mt-2.5 grid gap-1.5 text-sm leading-relaxed text-slate-600 sm:grid-cols-2 dark:text-slate-300">
          <li className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800/80 dark:bg-slate-950/70">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {t.impact.baselineLabel}
            </span>{' '}
            {t.impact.baselineText}
          </li>
          {data.assumptions.map((a) => (
            <li
              key={a.key}
              className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800/80 dark:bg-slate-950/70"
            >
              <span className="font-semibold text-slate-900 dark:text-slate-100">{a.label}:</span>{' '}
              {a.value}
            </li>
          ))}
          <li className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 sm:col-span-2 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-200">
            <span className="font-semibold">{t.impact.limitationLabel}</span>{' '}
            {t.impact.limitationText}
          </li>
        </ul>
      </Card>
    </main>
  )
}
