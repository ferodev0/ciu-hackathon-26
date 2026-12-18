import { useState } from 'react'
import { impact } from '../components/dataAdapter.js'
import { usePoll } from '../components/hooks.js'
import { Card, EstimateTag, InlineMessage, SimulatedBadge } from '../components/ui.jsx'

function Row({ label, without, withSys, unit }) {
  return (
    <tr className="border-t border-slate-100">
      <th scope="row" className="py-2 pr-3 text-left text-sm font-medium text-slate-700">
        {label}
        <EstimateTag />
      </th>
      <td className="py-2 pr-3 text-right text-base tabular-nums text-slate-700">
        {without} {unit}
      </td>
      <td className="py-2 text-right text-base font-bold tabular-nums text-emerald-700">
        {withSys} {unit}
      </td>
    </tr>
  )
}

function CopyLine({ title, text }) {
  const [status, setStatus] = useState('')
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setStatus('Copied.')
    } catch {
      setStatus('Copy is blocked here. Select the text and copy it by hand.')
    }
  }
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
      <p className="text-xs font-semibold uppercase text-slate-500">{title}</p>
      <p className="mt-1 select-all text-sm text-slate-800">{text}</p>
      <div className="mt-2 flex items-center gap-2">
        <button type="button" onClick={copy} className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700">
          Copy text
        </button>
        <span className="text-xs text-slate-500" role="status">
          {status}
        </span>
      </div>
    </div>
  )
}

export default function Impact() {
  const { data, error } = usePoll(() => impact(), [], 5000)

  if (!data) {
    return (
      <main className="mx-auto w-full max-w-5xl space-y-4 px-4 py-4">
        <h1 className="text-xl font-bold text-slate-900">Impact</h1>
        <InlineMessage kind={error ? 'error' : 'info'}>{error || 'Loading estimates...'}</InlineMessage>
      </main>
    )
  }

  const { without, with: withSys, savings, summaryTexts: t } = data

  return (
    <main className="mx-auto w-full max-w-5xl space-y-4 px-4 py-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-slate-900">Impact: with vs without the system</h1>
        <SimulatedBadge>SIMULATED · all numbers are estimates</SimulatedBadge>
      </header>
      <p className="text-sm text-slate-600">Day type: {data.scenario}, open about {data.openHours} hours.</p>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="text-sm font-bold text-slate-900">Environmental benefit</h2>
          <table className="mt-2 w-full">
            <thead>
              <tr className="text-xs text-slate-500">
                <th />
                <th scope="col" className="pb-1 text-right font-medium">Without</th>
                <th scope="col" className="pb-1 text-right font-medium">With</th>
              </tr>
            </thead>
            <tbody>
              <Row label="Electricity per day" without={without.kwhPerDay} withSys={withSys.kwhPerDay} unit="kWh" />
              <Row label="CO2e per day" without={without.co2eKgPerDay} withSys={withSys.co2eKgPerDay} unit="kg" />
            </tbody>
          </table>
          <p className="mt-3 text-2xl font-bold text-emerald-700">
            {savings.kwhPerDay} kWh saved ({savings.percent}%) <span className="text-base font-semibold">≈ {savings.co2eKgPerDay} kg CO2e</span>
            <EstimateTag />
          </p>
          <p className="text-xs text-slate-500">
            Net of the local AI server ({withSys.aiServerKwhPerDay} kWh per day). {data.aiServerNote}
          </p>
        </Card>

        <Card>
          <h2 className="text-sm font-bold text-slate-900">Student benefit: minutes to reach a suitable room</h2>
          <table className="mt-2 w-full">
            <thead>
              <tr className="text-xs text-slate-500">
                <th />
                <th scope="col" className="pb-1 text-right font-medium">Without</th>
                <th scope="col" className="pb-1 text-right font-medium">With</th>
              </tr>
            </thead>
            <tbody>
              <Row label="A: 15-minute break" without={without.studentMinutes} withSys={withSys.studentMinutes} unit="min" />
            </tbody>
          </table>
          <p className="mt-3 text-sm font-semibold text-slate-800">{t.scenarioB}</p>
          <p className="mt-2 text-xs text-slate-500">
            Without: visiting rooms in a fixed building order until one has a free seat. With: walking time to the top Student Finder result.
          </p>
        </Card>
      </div>

      <Card className="space-y-3">
        <h2 className="text-sm font-bold text-slate-900">Short texts for the Project Summary form</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <CopyLine title="Scenario A" text={t.scenarioA} />
          <CopyLine title="Scenario B" text={t.scenarioB} />
          <CopyLine title="Student benefit" text={t.studentBenefit} />
          <CopyLine title="Environmental benefit" text={t.environmentalBenefit} />
        </div>
      </Card>

      <Card>
        <h2 className="text-sm font-bold text-slate-900">Assumptions</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
          <li>Without the system, devices in open rooms stay on for the whole open window.</li>
          {data.assumptions.map((a) => (
            <li key={a.key}>
              <span className="font-medium">{a.label}:</span> {a.value}
            </li>
          ))}
          <li>Limitation: sensors, smart plugs and projector commands are simulated. Real rooms need device-specific control.</li>
        </ul>
      </Card>
    </main>
  )
}
