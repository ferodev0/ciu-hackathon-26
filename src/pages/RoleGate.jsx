import { Card, SimulatedBadge } from '../components/ui.jsx'

export default function RoleGate({ onChoose }) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-4 px-4 py-8">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Campus Energy Guard</h1>
        <p className="mt-1 text-sm text-slate-600">Less wasted electricity in study spaces, without losing comfort or access.</p>
      </header>
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="font-semibold text-slate-800">Choose a role</p>
          <SimulatedBadge>SIMULATED SIGN-IN</SimulatedBadge>
        </div>
        <button type="button" onClick={() => onChoose('student')} className="w-full rounded-lg bg-emerald-600 px-4 py-3 text-base font-semibold text-white">
          I am a student
        </button>
        <button type="button" onClick={() => onChoose('staff')} className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base font-semibold text-slate-800">
          I am facilities staff
        </button>
        <p className="text-xs text-slate-500">
          This is a demo sign-in with no password and no personal data. A real deployment would use campus single sign-on.
        </p>
      </Card>
    </main>
  )
}
