/**
 * Single data and service entry point for Campus Energy Guard.
 * Screens (src/pages/, src/components/) must call only this module, never sub-modules directly.
 *
 * All state is stored in localStorage with deterministic seeded simulation data (no server).
 * Smart switches and sockets are assumed already installed; all readings and actions are simulated.
 *
 * Wiring (Section 5 of HACKATHON_FINAL.md):
 * - Simulation, seed data, staged control, Stay, and Student Finder: Furkan's modules
 *   (src/services/simulation/, src/services/control/, src/services/finder/).
 * - Anomaly detection (src/services/anomaly/), explanation (src/services/explain/),
 *   and impact (src/services/impact/): Ferhat's modules.
 * - Note: imports from simulation/simulationEngine.js and simulation/seedData.js directly
 *   because simulation/index.js currently has 3 stale re-exports.
 */

import { detectAnomalies } from './anomaly/anomalyService.js'
import {
  ALLOWED_DAY_TYPES,
  ASSUMPTIONS,
  ASSUMPTION_LABELS,
  STORAGE_KEY,
} from './config.js'
import {
  createStayOverride,
  estimateOccupancy,
  evaluateRoomControl,
  getActiveStay,
  getOccupancyEstimateFromState,
  validateThresholds,
} from './control/index.js'
import {
  buildTemplateExplanation,
  generateAnomalyExplanation,
} from './explain/explainService.js'
import {
  findRooms as finderFindRooms,
  findRoomsDetailed as finderFindRoomsDetailed,
} from './finder/findRooms.js'
import { calculateImpact } from './impact/impactService.js'
import {
  PROJECTOR_COOLDOWN_MINUTES,
  SIMULATION_ALLOWED_SPEEDS,
} from './simulation/config.js'
import {
  BUILDINGS,
  BUILDING_IDS,
  ROOM_IDS,
  formatClock,
} from './simulation/seedData.js'
import {
  createInitialSimulationState,
  hydrateRoom,
  stepRoomsForward,
} from './simulation/simulationEngine.js'

/**
 * @typedef {Object} Building
 * @property {string} id - Building ID (e.g. "b-north", "b-central", "b-east")
 * @property {string} name - Display name (e.g. "North Hall")
 *
 * @typedef {Object} Device
 * @property {string} id - Device ID (e.g. "d-n101-l")
 * @property {string} roomId - Parent room ID
 * @property {'light' | 'ac' | 'projector'} type - Device category
 * @property {string} [name] - Human-readable device name
 * @property {number} ratedKw - Maximum rated power in kW
 * @property {number} standbyKw - Standby power draw in kW
 * @property {'on' | 'reduced' | 'cooling' | 'off'} state - Current simulated switch/socket state
 * @property {number} currentKw - Current simulated power draw in kW
 * @property {number | null} [shutdownSentAt] - Projectors only: clockMinutes when shutdown was sent
 * @property {number} [cooldownRemainingMinutes] - Projectors only: minutes left in cooldown
 * @property {boolean} [plugCut] - True after smart plug power is cut
 *
 * @typedef {Object} Reading
 * @property {string} roomId - Room ID
 * @property {string} time - Formatted 24h clock time (e.g. "20:00")
 * @property {number} doorCount - Net people count from door counter (primary occupancy source)
 * @property {number} wifiDevices - Anonymous Wi-Fi device count in the room
 * @property {number} totalKw - Sum of currentKw across all devices in the room
 *
 * @typedef {Object} OccupancyEstimate
 * @property {number} people - Estimated people from door counter
 * @property {string} source - Human-readable source label (e.g. "door counter (Wi-Fi cross-checked)")
 * @property {number} doorCount - Net people count from door counter
 * @property {number} wifiDevices - Anonymous Wi-Fi device count
 * @property {number} wifiEstimatedPeople - wifiDevices / 1.5 rounded to 1 decimal
 * @property {number} diffPeople - |doorCount - wifiEstimatedPeople|
 * @property {boolean} mismatch - True if diffPeople > 2
 *
 * @typedef {Object} ScheduleEntry
 * @property {string} roomId - Room ID
 * @property {'normal' | 'exam-week'} dayType - Schedule type
 * @property {number} start - Start time in minutes from midnight (0..1440)
 * @property {number} end - End time in minutes from midnight (0..1440)
 * @property {'class' | 'open study'} kind - Entry type ("class" blocks staged control)
 *
 * @typedef {Object} StayOverride
 * @property {string} roomId - Room ID
 * @property {number} startedAt - Simulation clockMinutes when Stay started
 * @property {number} expiresAt - Simulation clockMinutes when Stay expires
 * @property {15 | 30 | 60 | 120} minutes - Total granted Stay duration in minutes
 * @property {'student' | 'staff'} requestedByRole - Role that requested the Stay
 * @property {number} remainingMinutes - Minutes left before Stay expires
 * @property {boolean} [preExpiryPrompt] - True when 5 minutes or fewer remain
 *
 * @typedef {Object} RoomState
 * @property {string} id - Room ID (e.g. "r-n101")
 * @property {string} name - Fictional room name (e.g. "Cedar 101")
 * @property {string} building - Building ID (e.g. "b-north")
 * @property {string} buildingName - Building display name (e.g. "North Hall")
 * @property {number} floor - Floor number
 * @property {number} capacity - Maximum seating capacity
 * @property {'classroom' | 'study room'} type - Room type
 * @property {Record<string, number>} walkMinutes - Map of fromBuildingId -> one-way walking minutes
 * @property {Device[]} devices - Smart-switched devices in the room
 * @property {Reading} reading - Latest simulated sensor reading
 * @property {OccupancyEstimate} occupancy - Latest occupancy estimate + Wi-Fi cross-check
 * @property {'normal' | 'warning' | 'reduced' | 'off'} stage - Current staged-control stage
 * @property {number | null} minutesToNextStage - Minutes until next stage transition, or null
 * @property {string[]} actions - Latest staged-control action notes
 * @property {number} emptyMinutes - Consecutive minutes with doorCount === 0
 * @property {StayOverride | null} activeStay - Active Stay override, or null
 * @property {ScheduleEntry | null} scheduleNow - Active schedule entry at current clock time, or null
 * @property {number} totalKw - Sum of currentKw across all devices (same as reading.totalKw)
 * @property {number} ratedKw - Sum of ratedKw across all devices
 *
 * @typedef {Object} SimulationState
 * @property {number} clockMinutes - Simulated minutes since midnight (never goes backwards)
 * @property {string} time - Formatted 24h clock string (e.g. "20:00")
 * @property {boolean} running - Whether the simulation clock is playing
 * @property {number} speed - Active speed multiplier (one of allowedSpeeds)
 * @property {'normal' | 'exam-week'} dayType - Active schedule mode
 * @property {number[]} allowedSpeeds - Valid speed values ([1, 5, 15, 60])
 * @property {number} elapsedMinutes - Total simulated minutes advanced since start
 *
 * @typedef {Object} StageEvaluation
 * @property {'normal' | 'warning' | 'reduced' | 'off'} stage - Evaluated stage ("normal" on fail-safe)
 * @property {number | null} minutesToNextStage - Minutes until next transition, or null
 * @property {string[]} actions - Human-readable simulated actions taken/planned
 * @property {boolean} [failSafeTriggered] - Present and true only if an internal error occurred
 *
 * @typedef {Object} Anomaly
 * @property {string} id - Anomaly ID (e.g. "anom-r-n208")
 * @property {string} roomId - Flagged room ID
 * @property {string} roomName - Flagged room display name
 * @property {string} time - Formatted 24h time when detected (e.g. "20:00")
 * @property {number} score - Isolation Forest anomaly score in [0, 1] (higher = more unusual)
 * @property {string[]} topFeatures - Human-readable top contributing signals
 * @property {string[]} featureKeys - Internal feature keys driving the anomaly
 * @property {string} explanation - Plain-English explanation text
 * @property {'local-model' | 'template'} explanationSource - Which generator produced explanation
 * @property {'open' | 'acknowledged'} status - Alert workflow status
 * @property {string} notified - Simulated notification line ("Facilities notified (simulated)")
 *
 * @typedef {Object} ExplanationResult
 * @property {string} text - Plain-English explanation text
 * @property {'local-model' | 'template'} source - "local-model" (Ollama) or "template" (fallback)
 *
 * @typedef {Object} FinderResult
 * @property {string} roomId - Room ID
 * @property {string} name - Room display name (e.g. "Cedar 204")
 * @property {string} building - Building ID
 * @property {string} buildingName - Building display name
 * @property {number} floor - Floor number
 * @property {'classroom' | 'study room'} type - Room type
 * @property {number} walkMinutes - One-way walking minutes from fromBuildingId (number, not a map)
 * @property {number} occupied - Current occupancy (door counter)
 * @property {number} capacity - Maximum seating capacity
 * @property {number} freeSeats - capacity - occupied (always >= 1)
 * @property {'normal'} stage - Always "normal" (comfortable)
 * @property {number} maxWalkMinutes - Applied limit: Math.floor(breakMinutes / 2)
 * @property {string} reason - Plain-English explanation of why this room was ranked here
 *
 * @typedef {Object} ImpactResult
 * @property {'normal' | 'exam-week'} scenario - Scenario evaluated
 * @property {number} openHours - Assumed open hours per day for this scenario
 * @property {boolean} isEstimate - Always true (all numbers are simulated estimates)
 * @property {{ kwhPerDay: number, co2eKgPerDay: number, studentMinutes: number }} without - Baseline without system
 * @property {{ buildingKwhPerDay: number, aiServerKwhPerDay: number, kwhPerDay: number, co2eKgPerDay: number, studentMinutes: number }} with - Totals with system
 * @property {{ kwhPerDay: number, percent: number, co2eKgPerDay: number, studentMinutes: number }} savings - Estimated savings (without - with)
 * @property {{ scenarioA: string, scenarioB: string, studentBenefit: string, environmentalBenefit: string }} summaryTexts - Copy-ready lines for Project_Summary.pdf
 * @property {{ key: string, label: string, value: string }[]} assumptions - Labeled assumptions list
 * @property {string} aiServerNote - Explicit note about AI server renewable-energy assumption
 */

const BUILDING_ID_SET = new Set(BUILDING_IDS)
const SCHEMA_VERSION = 2

// ============================================================================
// Storage helpers (localStorage with safe in-memory fallback)
// ============================================================================

let memoryState = null

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function readStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (!raw) return null
      return JSON.parse(raw)
    }
  } catch {
    // Fall back to in-memory state if storage is blocked or corrupted
  }
  return memoryState ? clone(memoryState) : null
}

function writeStorage(state) {
  memoryState = clone(state)
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    }
  } catch {
    // Ignore quota/storage errors in restricted environments
  }
}

// ============================================================================
// Deterministic occupancy transitions (applied only to healthy, non-fault rooms
// so rooms realistically fill and empty over time without breaking the 3 planted
// anomalies or causing false Wi-Fi mismatch alerts).
// ============================================================================

const OCCUPANCY_EVENTS_EXAM_WEEK = [
  // Starts at 20:00 (1200): r-n101=0, r-n204=5, r-c102=10, r-c305=12 (full), r-e202=0
  { at: 1210, roomId: 'r-n204', doorCount: 3 },
  { at: 1215, roomId: 'r-e202', doorCount: 3 }, // Students arrive in Pine 202 (wakes up)
  { at: 1220, roomId: 'r-c305', doorCount: 10 }, // 2 seats open up in Olive 305
  { at: 1225, roomId: 'r-n204', doorCount: 0 }, // Cedar 204 empties -> warn 20:35, reduce 20:40, off 20:45
  { at: 1230, roomId: 'r-c102', doorCount: 12 },
  { at: 1245, roomId: 'r-e202', doorCount: 0 }, // Pine 202 empties -> warn 20:55, reduce 21:00, off 21:05
  { at: 1250, roomId: 'r-n101', doorCount: 6 }, // Study group enters Cedar 101
  { at: 1260, roomId: 'r-c102', doorCount: 7 },
  { at: 1270, roomId: 'r-c305', doorCount: 6 },
  { at: 1280, roomId: 'r-n101', doorCount: 0 }, // Study group leaves Cedar 101
  { at: 1290, roomId: 'r-c102', doorCount: 3 },
  { at: 1305, roomId: 'r-c305', doorCount: 2 },
  { at: 1320, roomId: 'r-c102', doorCount: 0 }, // Olive 102 empties late evening
  { at: 1335, roomId: 'r-c305', doorCount: 0 },
]

const OCCUPANCY_EVENTS_NORMAL = [
  // Starts at 10:00 (600)
  { at: 615, roomId: 'r-n204', doorCount: 8 },
  { at: 625, roomId: 'r-e202', doorCount: 4 },
  { at: 640, roomId: 'r-c102', doorCount: 14 },
  { at: 660, roomId: 'r-c305', doorCount: 9 },
  { at: 690, roomId: 'r-n204', doorCount: 0 },
  { at: 720, roomId: 'r-e202', doorCount: 0 },
  { at: 750, roomId: 'r-c102', doorCount: 6 },
]

function applyOccupancyEventForMinute(state, minuteOfDay) {
  const events =
    state.dayType === 'normal' ? OCCUPANCY_EVENTS_NORMAL : OCCUPANCY_EVENTS_EXAM_WEEK

  for (const ev of events) {
    if (ev.at !== minuteOfDay) continue
    const room = state.rooms.find((r) => r.id === ev.roomId)
    if (!room || room.plantedFault) continue

    const clamped = Math.max(0, Math.min(room.capacity, ev.doorCount))
    room.doorCount = clamped
    // Keep anonymous Wi-Fi count realistic (~1.5 devices/person, exact for 0) so no false mismatch
    room.wifiDevices =
      clamped === 0 ? 0 : Math.round(clamped * ASSUMPTIONS.wifiDevicesPerPerson)
    if (clamped > 0) {
      room.emptyMinutes = 0
    }
  }
}

// ============================================================================
// Internal state & anomaly refresh helpers
// ============================================================================

function toSimulationSummary(state) {
  return {
    clockMinutes: state.clockMinutes,
    time: formatClock(state.clockMinutes),
    running: state.running,
    speed: state.speed,
    dayType: state.dayType,
    allowedSpeeds: [...SIMULATION_ALLOWED_SPEEDS],
    elapsedMinutes: state.elapsedMinutes ?? 0,
  }
}

function refreshAnomalies(state, hydratedRooms) {
  const detected = detectAnomalies(
    hydratedRooms,
    formatClock(state.clockMinutes),
    state.anomalies || [],
  )
  state.anomalies = detected.map((anom) => {
    if (anom.explanation) return anom
    const room = hydratedRooms.find((r) => r.id === anom.roomId) || null
    return {
      ...anom,
      explanation: buildTemplateExplanation(anom, room),
      explanationSource: 'template',
    }
  })
}

function buildFreshState(options = {}) {
  const base = createInitialSimulationState(options)
  const state = {
    ...base,
    version: SCHEMA_VERSION,
    anomalies: [],
  }
  const hydrated = state.rooms.map((r) => hydrateRoom(state, r))
  refreshAnomalies(state, hydrated)
  writeStorage(state)
  return state
}

function loadState() {
  const existing = readStorage()
  if (
    existing &&
    existing.version === SCHEMA_VERSION &&
    Array.isArray(existing.rooms) &&
    existing.rooms.length > 0 &&
    Array.isArray(existing.rooms[0]?.devices) &&
    Array.isArray(existing.schedules) &&
    existing.stays &&
    typeof existing.stays === 'object' &&
    typeof existing.clockMinutes === 'number'
  ) {
    return existing
  }
  return buildFreshState()
}

function requireRoom(state, roomId) {
  if (typeof roomId !== 'string' || !roomId.trim()) {
    throw new Error('Room ID is required.')
  }
  const room = state.rooms.find((r) => r.id === roomId)
  if (!room) {
    throw new Error(`Unknown room: ${roomId}`)
  }
  return room
}

// ============================================================================
// Public Service API (Section 4.1 E of HACKATHON_FINAL.md)
// ============================================================================

/**
 * Return all rooms with their latest simulated state.
 * Error: none (returns empty list if no data).
 * @returns {RoomState[]}
 */
export function getRooms() {
  try {
    const state = loadState()
    return state.rooms.map((room) => hydrateRoom(state, room))
  } catch {
    return []
  }
}

/**
 * Return a single room with its latest state.
 * @param {string} roomId
 * @returns {RoomState}
 * @throws {Error} If roomId is missing or unknown.
 */
export function getRoomById(roomId) {
  const state = loadState()
  const room = requireRoom(state, roomId)
  return hydrateRoom(state, room)
}

/**
 * Return fictional campus buildings (for Student Finder origin dropdown).
 * @returns {Building[]}
 */
export function getBuildings() {
  return clone(BUILDINGS)
}

/**
 * Return current assumptions and labeled descriptions for the UI.
 * @returns {{ values: typeof ASSUMPTIONS, labels: { key: string, label: string, value: string }[] }}
 */
export function getAssumptions() {
  const state = loadState()
  return {
    values: clone({ ...ASSUMPTIONS, ...(state.thresholds || {}) }),
    labels: clone(ASSUMPTION_LABELS),
  }
}

/**
 * Return current simulation clock and control state.
 * @returns {SimulationState}
 */
export function getSimulationState() {
  return toSimulationSummary(loadState())
}

/**
 * Alias of getSimulationState() for reading the current clock, running flag, and speed.
 * @returns {SimulationState}
 */
export function getSimulation() {
  return getSimulationState()
}

/**
 * Update simulation running state, speed, or dayType.
 * Speed must be one of SIMULATION_ALLOWED_SPEEDS.
 * @param {{ running?: boolean, speed?: number, dayType?: 'normal' | 'exam-week' }} [options]
 * @returns {SimulationState}
 * @throws {Error} If running, speed, or dayType is invalid.
 */
export function setSimulation({ running, speed, dayType } = {}) {
  let state = loadState()

  if (running !== undefined && typeof running !== 'boolean') {
    throw new Error('Simulation running flag must be true or false.')
  }

  if (speed !== undefined) {
    if (typeof speed !== 'number' || !SIMULATION_ALLOWED_SPEEDS.includes(speed)) {
      throw new Error(
        `Invalid simulation speed. Allowed values: ${SIMULATION_ALLOWED_SPEEDS.join(', ')}.`,
      )
    }
  }

  if (dayType !== undefined) {
    if (!ALLOWED_DAY_TYPES.includes(dayType)) {
      throw new Error(
        `Invalid day type. Allowed values: ${ALLOWED_DAY_TYPES.join(', ')}.`,
      )
    }
    if (dayType !== state.dayType) {
      state = buildFreshState({ dayType, seed: state.seed })
    }
  }

  if (running !== undefined) state.running = running
  if (speed !== undefined) state.speed = speed

  writeStorage(state)
  return toSimulationSummary(state)
}

/**
 * Advance the simulation clock forward by the given positive number of minutes.
 * Steps one minute at a time via Furkan's stepRoomsForward so occupancy changes,
 * staged control transitions, and projector cooldowns are never skipped.
 * The clock never goes backwards.
 * @param {number} minutes - Positive finite number of minutes to advance (max 720).
 * @returns {{ simulation: SimulationState, rooms: RoomState[], anomalies: Anomaly[] }}
 * @throws {Error} If minutes is not a positive finite number.
 */
export function advanceSimulation(minutes) {
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) {
    throw new Error('Minutes to advance must be a positive number (clock cannot go backwards).')
  }
  if (minutes > 720) {
    throw new Error('Cannot advance more than 720 simulated minutes (12 hours) in a single step.')
  }

  let state = loadState()
  const steps = Math.max(1, Math.round(minutes))

  for (let i = 0; i < steps; i += 1) {
    const nextMinuteOfDay = ((Math.floor(state.clockMinutes + 1) % 1440) + 1440) % 1440
    applyOccupancyEventForMinute(state, nextMinuteOfDay)
    state = stepRoomsForward(state, 1)
  }

  const hydrated = state.rooms.map((r) => hydrateRoom(state, r))
  refreshAnomalies(state, hydrated)
  writeStorage(state)

  return {
    simulation: toSimulationSummary(state),
    rooms: hydrated,
    anomalies: clone(state.anomalies),
  }
}

/**
 * Reset simulation back to the deterministic seeded starting snapshot.
 * @param {{ dayType?: 'normal' | 'exam-week', seed?: number }} [options]
 * @returns {{ simulation: SimulationState, rooms: RoomState[], anomalies: Anomaly[] }}
 */
export function resetSimulation(options = {}) {
  const state = buildFreshState(options)
  return {
    simulation: toSimulationSummary(state),
    rooms: state.rooms.map((r) => hydrateRoom(state, r)),
    anomalies: clone(state.anomalies),
  }
}

/**
 * Return occupancy estimate for a room: { people, source, wifiDevices, wifiEstimatedPeople, mismatch }.
 * @param {string} roomId
 * @returns {OccupancyEstimate}
 * @throws {Error} If roomId is unknown.
 */
export function getOccupancyEstimate(roomId) {
  const state = loadState()
  return getOccupancyEstimateFromState(state, roomId)
}

/**
 * Evaluate staged control for a room: { stage, minutesToNextStage, actions }.
 * Fail-safe: on any internal error returns stage "normal" and keeps devices on.
 * @param {string} roomId
 * @param {{ forceError?: boolean }} [options]
 * @returns {StageEvaluation}
 */
export function evaluateRoom(roomId, { forceError = false } = {}) {
  try {
    const state = loadState()
    const room = requireRoom(state, roomId)
    const occupancy = estimateOccupancy(room, state.assumptions)
    const activeStay = getActiveStay(state.stays, roomId, state.clockMinutes)

    const evaluation = evaluateRoomControl({
      room,
      devices: room.devices,
      occupancy,
      scheduleEntries: state.schedules,
      activeStay,
      emptyMinutes: room.emptyMinutes,
      currentTimeMinutes: state.clockMinutes,
      dayType: state.dayType,
      thresholds: state.thresholds,
      projectorCooldownMinutes: PROJECTOR_COOLDOWN_MINUTES,
      forceError,
    })

    if (!forceError) {
      room.stage = evaluation.stage
      room.devices = evaluation.devices
      state.evaluationsByRoom = state.evaluationsByRoom ?? {}
      state.evaluationsByRoom[roomId] = {
        stage: evaluation.stage,
        minutesToNextStage: evaluation.minutesToNextStage,
        actions: evaluation.actions,
        blockedBy: evaluation.blockedBy,
        failSafeTriggered: evaluation.failSafeTriggered,
        reason: evaluation.reason,
      }
      writeStorage(state)
    }

    return {
      stage: evaluation.stage,
      minutesToNextStage: evaluation.minutesToNextStage,
      actions: evaluation.actions,
      failSafeTriggered: evaluation.failSafeTriggered,
    }
  } catch {
    return {
      stage: 'normal',
      minutesToNextStage: null,
      actions: ['Fail-safe active: controller error occurred, devices kept on.'],
      failSafeTriggered: true,
    }
  }
}

/**
 * Request a Stay override for a room.
 * Minutes must be in {15, 30, 60, 120}. No open-ended option.
 * @param {{ roomId: string, minutes: 15 | 30 | 60 | 120, role?: 'student' | 'staff' }} [params]
 * @returns {RoomState} Updated room state with activeStay populated.
 * @throws {Error} On invalid minutes, invalid role, or unknown room.
 */
export function requestStay({ roomId, minutes, role = 'student' } = {}) {
  const state = loadState()
  const stay = createStayOverride(
    {
      roomId,
      minutes,
      startedAtMinutes: state.clockMinutes,
      role,
    },
    ROOM_IDS,
  )

  state.stays = state.stays ?? {}
  state.stays[roomId] = stay

  const room = requireRoom(state, roomId)
  room.emptyMinutes = 0

  const occupancy = estimateOccupancy(room, state.assumptions)
  const activeStay = getActiveStay(state.stays, roomId, state.clockMinutes)
  const evaluation = evaluateRoomControl({
    room,
    devices: room.devices,
    occupancy,
    scheduleEntries: state.schedules,
    activeStay,
    emptyMinutes: 0,
    currentTimeMinutes: state.clockMinutes,
    dayType: state.dayType,
    thresholds: state.thresholds,
    projectorCooldownMinutes: PROJECTOR_COOLDOWN_MINUTES,
  })

  room.stage = evaluation.stage
  room.devices = evaluation.devices
  state.evaluationsByRoom = state.evaluationsByRoom ?? {}
  state.evaluationsByRoom[roomId] = {
    stage: evaluation.stage,
    minutesToNextStage: evaluation.minutesToNextStage,
    actions: evaluation.actions,
    blockedBy: evaluation.blockedBy,
    failSafeTriggered: evaluation.failSafeTriggered,
    reason: evaluation.reason,
  }

  writeStorage(state)
  return hydrateRoom(state, room)
}

/**
 * Staff-only update of staged control thresholds (warn < reduce < off).
 * @param {{ warnMinutes: number, reduceMinutes: number, offMinutes: number, role: 'student' | 'staff' }} [params]
 * @returns {{ warnMinutes: number, reduceMinutes: number, offMinutes: number }}
 * @throws {Error} If role is not "staff" or thresholds are invalid.
 */
export function updateControlThresholds({ warnMinutes, reduceMinutes, offMinutes, role } = {}) {
  if (role !== 'staff') {
    throw new Error('Only staff can update staged control thresholds.')
  }
  const validated = validateThresholds({ warnMinutes, reduceMinutes, offMinutes })
  const state = loadState()
  state.thresholds = validated
  state.assumptions = { ...state.assumptions, ...validated }
  writeStorage(state)
  return clone(validated)
}

/**
 * Return currently recorded anomalies (without losing acknowledgments/explanations).
 * @returns {Anomaly[]}
 */
export function getAnomalies() {
  const state = loadState()
  return clone(state.anomalies || [])
}

/**
 * Run the deterministic Isolation Forest across all rooms and return flagged anomalies.
 * @returns {Anomaly[]}
 */
export function scoreAnomalies() {
  const state = loadState()
  const hydrated = state.rooms.map((r) => hydrateRoom(state, r))
  refreshAnomalies(state, hydrated)
  writeStorage(state)
  return clone(state.anomalies)
}

/**
 * Acknowledge an anomaly alert. Staff only (enforced in the service layer).
 * @param {{ id: string, role: 'student' | 'staff' }} [params]
 * @returns {Anomaly} Updated anomaly record with status "acknowledged".
 * @throws {Error} If role is not "staff" or anomaly id is unknown.
 */
export function acknowledgeAnomaly({ id, role } = {}) {
  if (role !== 'staff') {
    throw new Error('Only staff can acknowledge an anomaly alert.')
  }
  if (typeof id !== 'string' || !id.trim()) {
    throw new Error('Anomaly ID is required.')
  }

  const state = loadState()
  const anomaly = (state.anomalies || []).find((item) => item.id === id)
  if (!anomaly) {
    throw new Error(`Unknown anomaly ID: ${id}`)
  }

  anomaly.status = 'acknowledged'
  writeStorage(state)
  return clone(anomaly)
}

/**
 * Generate a plain-English explanation for an anomaly.
 * Tries local Ollama; falls back to template with source "template" on failure/timeout.
 * @param {string} id - Anomaly ID.
 * @returns {Promise<ExplanationResult>}
 * @throws {Error} If anomaly id is missing or unknown.
 */
export async function explainAnomaly(id) {
  if (typeof id !== 'string' || !id.trim()) {
    throw new Error('Anomaly ID is required.')
  }

  const state = loadState()
  const anomaly = (state.anomalies || []).find((item) => item.id === id)
  if (!anomaly) {
    throw new Error(`Unknown anomaly ID: ${id}`)
  }

  const rawRoom = state.rooms.find((r) => r.id === anomaly.roomId)
  const room = rawRoom ? hydrateRoom(state, rawRoom) : null
  const result = await generateAnomalyExplanation(anomaly, room)

  // Re-load state before saving in case the clock ticked while awaiting Ollama
  const latestState = loadState()
  const latestAnomaly = (latestState.anomalies || []).find((item) => item.id === id)
  if (latestAnomaly) {
    latestAnomaly.explanation = result.text
    latestAnomaly.explanationSource = result.source
    writeStorage(latestState)
  }

  return result
}

/**
 * Find reachable, open, comfortable rooms with at least one free seat using Furkan's finder module.
 * breakMinutes must be a whole number between 1 and 60.
 * Ranking: already occupied first (share rooms to save energy), then shorter walk time.
 * @param {{ breakMinutes: number, fromBuildingId?: string }} [params]
 * @returns {FinderResult[]} Ranked eligible rooms, or an empty list if none are reachable.
 * @throws {Error} If breakMinutes is not an integer in 1..60 or fromBuildingId is unknown.
 */
export function findRooms({ breakMinutes, fromBuildingId = 'b-north' } = {}) {
  const rooms = getRooms()
  return finderFindRooms({ breakMinutes, fromBuildingId }, rooms)
}

/**
 * Detailed Student Finder wrapper (includes empty-state message and exam-week consolidation hint).
 * @param {{ breakMinutes: number, fromBuildingId?: string }} [params]
 */
export function findRoomsDetailed({ breakMinutes, fromBuildingId = 'b-north' } = {}) {
  const state = loadState()
  return finderFindRoomsDetailed({ breakMinutes, fromBuildingId }, state)
}

/**
 * Return with vs without impact comparison (labeled estimates) and copy-ready summary texts.
 * @param {{ scenario?: 'normal' | 'exam-week', fromBuildingId?: string }} [params]
 * @returns {ImpactResult}
 * @throws {Error} If scenario or fromBuildingId is invalid.
 */
export function getImpact({ scenario, fromBuildingId = 'b-north' } = {}) {
  const state = loadState()
  const activeScenario = scenario || state.dayType
  if (!ALLOWED_DAY_TYPES.includes(activeScenario)) {
    throw new Error(
      `Invalid scenario. Allowed values: ${ALLOWED_DAY_TYPES.join(', ')}.`,
    )
  }
  if (!BUILDING_ID_SET.has(fromBuildingId)) {
    throw new Error(`Unknown building ID: ${fromBuildingId}`)
  }

  const rooms = state.rooms.map((r) => hydrateRoom(state, r))
  const finderA = finderFindRooms({ breakMinutes: 15, fromBuildingId }, rooms)
  const finderB = finderFindRooms({ breakMinutes: 5, fromBuildingId }, rooms)

  return calculateImpact({
    scenario: activeScenario,
    rooms,
    fromBuildingId,
    finderA,
    finderB,
  })
}

// ============================================================================
// Simulated Crisis Demo Trigger (strictly simulated; injects a real device/sensor
// fault into a healthy room so the Isolation Forest detects it and Ollama/template explains it)
// ============================================================================

const CRISIS_PRESETS = Object.freeze([
  {
    key: 'hvac-surge',
    headline: 'Air conditioning stuck ON in an empty room',
    label: 'Empty-room HVAC stuck ON',
    roomId: 'r-e202',
    recommendedAction:
      'Send staff to check why the smart switch stayed on, or confirm no one is inside before cutting power manually.',
    apply: (room) => {
      room.doorCount = 0
      room.wifiDevices = 0
      room.emptyMinutes = 45
      room.stage = 'off'
      room.plantedFault = 'crisis-hvac-surge'
      for (const device of room.devices) {
        if (device.type === 'ac' || device.type === 'light') {
          device.state = 'on'
          device.currentKw = Number(device.ratedKw.toFixed(2))
          device.fault = 'crisis-hvac-surge'
          device.plugCut = false
        }
      }
    },
  },
  {
    key: 'plug-surge',
    headline: 'High power draw in an empty classroom',
    label: 'Unattended full-load plug surge',
    roomId: 'r-n101',
    recommendedAction:
      'Inspect the classroom for unattended equipment or a missed shutoff command. The projector will not be cut until it reaches standby.',
    apply: (room) => {
      room.doorCount = 0
      room.wifiDevices = 0
      room.emptyMinutes = 50
      room.stage = 'off'
      room.plantedFault = 'crisis-plug-surge'
      for (const device of room.devices) {
        device.state = 'on'
        device.currentKw = Number(device.ratedKw.toFixed(2))
        device.fault = 'crisis-plug-surge'
        device.plugCut = false
        device.shutdownSentAt = null
        device.cooldownRemainingMinutes = 0
      }
    },
  },
  {
    key: 'sensor-mismatch',
    headline: 'Door counter and Wi-Fi count disagree',
    label: 'Severe door vs Wi-Fi sensor mismatch',
    roomId: 'r-n204',
    recommendedAction:
      'Do not turn off the room yet. The door counter may have missed entries — verify occupancy in person first.',
    apply: (room) => {
      // Keep doorCount at 1 so staged control never cuts power automatically on a mismatch alone
      room.doorCount = 1
      room.wifiDevices = 16 // ~10.7 est. people vs 1 door count (mismatch > 2)
      room.emptyMinutes = 0
      room.stage = 'normal'
      room.plantedFault = 'crisis-sensor-mismatch'
    },
  },
])

function restoreCrisisBackup(state) {
  if (!state.crisisBackup || !state.crisisBackup.room) return
  const idx = state.rooms.findIndex((r) => r.id === state.crisisBackup.room.id)
  if (idx !== -1) {
    state.rooms[idx] = clone(state.crisisBackup.room)
    if (state.evaluationsByRoom) {
      delete state.evaluationsByRoom[state.crisisBackup.room.id]
    }
  }
  state.crisisBackup = null
  state.activeCrisis = null
}

/**
 * Return the currently active simulated crisis metadata (with its latest anomaly), or null.
 * @returns {{ key: string, label: string, roomId: string, roomName: string, triggeredAt: string, anomaly: Anomaly | null } | null}
 */
export function getActiveSimulatedCrisis() {
  const state = loadState()
  if (!state.activeCrisis) return null
  const anomaly = (state.anomalies || []).find((a) => a.roomId === state.activeCrisis.roomId) || null
  return {
    ...clone(state.activeCrisis),
    anomaly: anomaly ? clone(anomaly) : null,
  }
}

/**
 * Inject a simulated crisis into a healthy room, immediately run the Isolation Forest,
 * and return the newly detected anomaly so the UI can explain it via Ollama/template.
 * Cycles through 3 presets (hvac-surge, plug-surge, sensor-mismatch) when preset is omitted.
 * @param {{ preset?: 'hvac-surge' | 'plug-surge' | 'sensor-mismatch' }} [options]
 * @returns {{ crisis: object, anomaly: Anomaly | null, room: RoomState, anomalies: Anomaly[] }}
 */
export function triggerSimulatedCrisis({ preset } = {}) {
  const state = loadState()
  const prevKey = state.activeCrisis?.key || null
  restoreCrisisBackup(state)

  let chosen = null
  if (preset) {
    chosen = CRISIS_PRESETS.find((p) => p.key === preset)
    if (!chosen) {
      throw new Error(
        `Unknown crisis preset "${String(preset)}". Allowed: ${CRISIS_PRESETS.map((p) => p.key).join(', ')}.`,
      )
    }
  } else {
    const prevIdx = prevKey ? CRISIS_PRESETS.findIndex((p) => p.key === prevKey) : -1
    chosen = CRISIS_PRESETS[(prevIdx + 1) % CRISIS_PRESETS.length]
  }

  const room = requireRoom(state, chosen.roomId)
  const beforeHydrated = hydrateRoom(state, room)
  state.crisisBackup = { room: clone(room) }
  if (state.stays && state.stays[room.id]) {
    delete state.stays[room.id]
  }

  chosen.apply(room)
  if (state.evaluationsByRoom) {
    delete state.evaluationsByRoom[room.id]
  }

  // Drop any stale cached anomaly for this room so the fresh score and explanation are generated
  state.anomalies = (state.anomalies || []).filter((a) => a.roomId !== room.id)

  const hydrated = state.rooms.map((r) => hydrateRoom(state, r))
  refreshAnomalies(state, hydrated)

  const afterHydrated = hydrated.find((r) => r.id === room.id) || hydrateRoom(state, room)
  const anomaly = (state.anomalies || []).find((a) => a.roomId === room.id) || null
  const affectedDevices = afterHydrated.devices
    .filter((d) => Boolean(d.fault))
    .map((d) => ({
      name: d.name || d.type,
      type: d.type,
      currentKw: d.currentKw,
      state: d.state,
    }))

  const crisis = {
    key: chosen.key,
    headline: chosen.headline,
    label: chosen.label,
    recommendedAction: chosen.recommendedAction,
    roomId: room.id,
    roomName: room.name,
    buildingName: room.buildingName,
    triggeredAt: formatClock(state.clockMinutes),
    simulated: true,
    before: {
      totalKw: beforeHydrated.totalKw,
      doorCount: beforeHydrated.occupancy.people,
      wifiDevices: beforeHydrated.occupancy.wifiDevices,
      wifiEstimatedPeople: beforeHydrated.occupancy.wifiEstimatedPeople,
      stage: beforeHydrated.stage,
    },
    after: {
      totalKw: afterHydrated.totalKw,
      doorCount: afterHydrated.occupancy.people,
      wifiDevices: afterHydrated.occupancy.wifiDevices,
      wifiEstimatedPeople: afterHydrated.occupancy.wifiEstimatedPeople,
      emptyMinutes: afterHydrated.emptyMinutes,
      stage: afterHydrated.stage,
    },
    affectedDevices,
  }
  state.activeCrisis = crisis
  writeStorage(state)

  return {
    crisis: clone(crisis),
    anomaly: anomaly ? clone(anomaly) : null,
    room: afterHydrated,
    anomalies: clone(state.anomalies),
  }
}

/**
 * Restore the room affected by the active simulated crisis back to its previous state
 * and re-run the Isolation Forest.
 * @returns {{ cleared: boolean, anomalies: Anomaly[] }}
 */
export function clearSimulatedCrisis() {
  const state = loadState()
  const hadCrisis = Boolean(state.activeCrisis || state.crisisBackup)
  restoreCrisisBackup(state)
  const hydrated = state.rooms.map((r) => hydrateRoom(state, r))
  refreshAnomalies(state, hydrated)
  writeStorage(state)
  return {
    cleared: hadCrisis,
    anomalies: clone(state.anomalies),
  }
}
