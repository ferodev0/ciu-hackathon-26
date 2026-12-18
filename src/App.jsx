// Optional eager import keeps npm run build passing and avoids touching src/pages/
// (owned by Sinem) until src/pages/AppShell.jsx is merged into this branch.
const shellModules = import.meta.glob('./pages/AppShell.jsx', { eager: true })
const AppShell = shellModules['./pages/AppShell.jsx']?.default || null

export default function App() {
  if (AppShell) {
    return <AppShell />
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 text-slate-900">
      <div className="max-w-md text-center">
        <span className="inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold tracking-wide text-emerald-800">
          SIMULATED PROTOTYPE
        </span>
        <h1 className="mt-4 text-3xl font-bold tracking-tight">Campus Energy Guard</h1>
        <p className="mt-2 text-sm text-slate-600">
          Waiting for <code>src/pages/AppShell.jsx</code> to be merged. Once present, it mounts
          automatically.
        </p>
      </div>
    </main>
  )
}
