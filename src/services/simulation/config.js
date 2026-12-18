// Simulation-specific defaults layered on top of shared src/services/config.js.
// Keeps all shared thresholds and assumptions synchronized with Ferhat's config.

import {
  ALLOWED_DAY_TYPES,
  ALLOWED_ROLES,
  ASSUMPTIONS,
  ASSUMPTION_LABELS,
  STORAGE_KEY,
} from '../config.js'

export { ALLOWED_DAY_TYPES, ALLOWED_ROLES, ASSUMPTIONS, ASSUMPTION_LABELS, STORAGE_KEY }

export const DEFAULT_SEED = ASSUMPTIONS.randomSeed

export const CONTROL_THRESHOLDS = Object.freeze({
  warnMinutes: ASSUMPTIONS.warnMinutes,
  reduceMinutes: ASSUMPTIONS.reduceMinutes,
  offMinutes: ASSUMPTIONS.offMinutes,
  minMinutes: 1,
  maxMinutes: 120,
})

export const OCCUPANCY_CONFIG = Object.freeze({
  devicesPerPerson: ASSUMPTIONS.wifiDevicesPerPerson,
  mismatchTolerancePeople: ASSUMPTIONS.occupancyMismatchThreshold,
})

export const STAY_ALLOWED_MINUTES = ASSUMPTIONS.allowedStayMinutes

export const SIMULATION_ALLOWED_SPEEDS = ASSUMPTIONS.allowedSpeeds

export const FINDER_CONFIG = Object.freeze({
  minBreakMinutes: ASSUMPTIONS.breakMinMinutes,
  maxBreakMinutes: ASSUMPTIONS.breakMaxMinutes,
  walkingBreakDivisor: 2,
})

export const PROJECTOR_COOLDOWN_MINUTES = 2

export const DEFAULT_ASSUMPTIONS = Object.freeze({
  ...ASSUMPTIONS,
  projectorCooldownMinutes: PROJECTOR_COOLDOWN_MINUTES,
  simulated: true,
})
