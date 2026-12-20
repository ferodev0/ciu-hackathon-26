/**
 * Central configuration and assumptions for Campus Energy Guard.
 * All values are assumptions for the simulated prototype and are displayed in the UI.
 */

const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {}

export const STORAGE_KEY = 'campus-energy-guard:state:v1'

export const ASSUMPTIONS = Object.freeze({
  // Staged control thresholds (minutes with no one in the room)
  warnMinutes: 10,
  reduceMinutes: 15,
  offMinutes: 20,

  // Occupancy cross-check (door counter is primary; Wi-Fi is anonymous device count)
  wifiDevicesPerPerson: 1.5,
  occupancyMismatchThreshold: 2,

  // Allowed Stay override durations (minutes) — no open-ended option
  allowedStayMinutes: Object.freeze([15, 30, 60, 120]),

  // Allowed simulation speeds (simulated minutes per tick/step multiplier)
  allowedSpeeds: Object.freeze([1, 5, 15, 60]),

  // Allowed Student Finder break range (whole minutes)
  breakMinMinutes: 1,
  breakMaxMinutes: 60,
  walkingRule: 'One-way walking time must be at most half the break length.',

  // Impact calculation assumptions (labeled estimates)
  emissionFactorKgPerKwh: 0.5, // Assumed grid electricity factor (kg CO2e / kWh)
  aiServerKw: 0.05, // Assumed local campus laptop/server power (50 W)
  aiServerHoursPerDay: 24,
  aiServerRenewableAssumption: true, // Assumed to run on campus renewable energy (unverified)
  normalDayOpenHours: 10,
  examWeekOpenHours: 16,

  // Deterministic seed for Isolation Forest and simulated reading noise
  randomSeed: 42,

  // Isolation Forest threshold (scores in [0, 1]; higher = more anomalous)
  anomalyScoreThreshold: 0.62,

  // Optional local Ollama language model endpoint (no npm package; falls back to template)
  ollamaUrl: env.VITE_OLLAMA_URL || 'http://localhost:11434',
  ollamaModel: env.VITE_OLLAMA_MODEL || 'qwen2.5:0.5b',
  // Dev server: on unless VITE_OLLAMA_DISABLED=true. Production build: only if VITE_OLLAMA_URL is set.
  ollamaEnabled: env.DEV ? env.VITE_OLLAMA_DISABLED !== 'true' : Boolean(env.VITE_OLLAMA_URL),
  ollamaTimeoutMs: 30000,
})

export const ALLOWED_ROLES = Object.freeze(['student', 'staff'])
export const ALLOWED_DAY_TYPES = Object.freeze(['normal', 'exam-week'])

export const ASSUMPTION_LABELS = Object.freeze([
  {
    key: 'stages',
    label: 'Staged control delays',
    value: `Warn at ${ASSUMPTIONS.warnMinutes} min, reduce at ${ASSUMPTIONS.reduceMinutes} min, switch off at ${ASSUMPTIONS.offMinutes} min empty`,
  },
  {
    key: 'wifi',
    label: 'Wi-Fi occupancy cross-check',
    value: `${ASSUMPTIONS.wifiDevicesPerPerson} anonymous devices per person; mismatch flagged if diff > ${ASSUMPTIONS.occupancyMismatchThreshold} people`,
  },
  {
    key: 'walking',
    label: 'Student Finder walking rule',
    value: ASSUMPTIONS.walkingRule,
  },
  {
    key: 'emission',
    label: 'Grid emission factor (estimate)',
    value: `${ASSUMPTIONS.emissionFactorKgPerKwh} kg CO2e per kWh (assumed)`,
  },
  {
    key: 'aiServer',
    label: 'Local AI server power',
    value: `${ASSUMPTIONS.aiServerKw} kW continuous (assumed to run on campus renewable energy; unverified assumption)`,
  },
  {
    key: 'hardware',
    label: 'Smart switches and sockets',
    value: 'Assumed already installed; all switch states, sensors, and readings are simulated',
  },
])
