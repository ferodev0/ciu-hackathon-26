// Central configuration and labeled assumptions for Campus Energy Guard.
// All values here are simulated hackathon assumptions and must be labeled in the UI.

export const STORAGE_KEY = 'campus-energy-guard-state-v1'

export const DEFAULT_SEED = 20261218

export const CONTROL_THRESHOLDS = Object.freeze({
  warnMinutes: 10,
  reduceMinutes: 15,
  offMinutes: 20,
  minMinutes: 1,
  maxMinutes: 120,
})

export const OCCUPANCY_CONFIG = Object.freeze({
  devicesPerPerson: 1.5,
  mismatchTolerancePeople: 2,
})

export const STAY_ALLOWED_MINUTES = Object.freeze([15, 30, 60, 120])

export const SIMULATION_ALLOWED_SPEEDS = Object.freeze([1, 2, 5, 10, 15, 30, 60])

export const FINDER_CONFIG = Object.freeze({
  minBreakMinutes: 1,
  maxBreakMinutes: 60,
  walkingBreakDivisor: 2,
})

export const PROJECTOR_COOLDOWN_MINUTES = 2

export const ALLOWED_ROLES = Object.freeze(['student', 'staff'])

export const ALLOWED_DAY_TYPES = Object.freeze(['exam-week', 'normal'])

export const DEFAULT_ASSUMPTIONS = Object.freeze({
  warnMinutes: CONTROL_THRESHOLDS.warnMinutes,
  reduceMinutes: CONTROL_THRESHOLDS.reduceMinutes,
  offMinutes: CONTROL_THRESHOLDS.offMinutes,
  devicesPerPerson: OCCUPANCY_CONFIG.devicesPerPerson,
  mismatchTolerancePeople: OCCUPANCY_CONFIG.mismatchTolerancePeople,
  projectorCooldownMinutes: PROJECTOR_COOLDOWN_MINUTES,
  emissionFactorKgPerKwh: 0.44,
  aiServerPowerKw: 0.08,
  aiServerRenewableAssumption: true,
  walkingRule:
    'One-way walking time must be at most half the break (floor(breakMinutes / 2): 15 min -> 7 min, 5 min -> 2 min).',
  note: 'All campus rooms, occupancy readings, smart plugs, projector commands, and energy figures are simulated estimates.',
})
