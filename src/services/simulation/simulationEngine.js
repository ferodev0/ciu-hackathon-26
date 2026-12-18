// Simulation clock and state engine for Campus Energy Guard.
// Stores simulation state in localStorage (no personal data) with an in-memory fallback.
// Hydrated rooms and clock shapes are directly compatible with dataService.js,
// anomalyService.js, impactService.js, and Sinem's UI screens.

import {
  createStayOverride,
  estimateOccupancy,
  evaluateRoomControl,
  getActiveScheduleEntry,
  getActiveStay,
  getOccupancyEstimateFromState,
  validateThresholds,
} from '../control/index.js'
import {
  ALLOWED_DAY_TYPES,
  CONTROL_THRESHOLDS,
  DEFAULT_ASSUMPTIONS,
  DEFAULT_SEED,
  PROJECTOR_COOLDOWN_MINUTES,
  SIMULATION_ALLOWED_SPEEDS,
  STORAGE_KEY,
} from './config.js'
import {
  BUILDINGS,
  ROOM_IDS,
  createInitialRooms,
  createInitialSchedules,
  createSeededRandom,
  formatClock,
} from './seedData.js'

const START_TIME_BY_DAY_TYPE = Object.freeze({
  'exam-week': 20 * 60, // 20:00 exam-week evening (matches dataService.js)
  normal: 10 * 60, // 10:00 normal campus day
})

let memoryState = null

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function hasLocalStorage() {
  try {
    return typeof globalThis !== 'undefined' && typeof globalThis.localStorage !== 'undefined'
  } catch {
    return false
  }
}

function saveState(state) {
  memoryState = clone(state)
  if (hasLocalStorage()) {
    try {
      globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Ignore quota / restricted-storage errors and keep in-memory state.
    }
  }
}

function loadPersistedState() {
  if (memoryState) return clone(memoryState)
  if (hasLocalStorage()) {
    try {
      const raw = globalThis.localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (parsed && Array.isArray(parsed.rooms) && typeof parsed.clockMinutes === 'number') {
          memoryState = clone(parsed)
          return parsed
        }
      }
    } catch {
      // Fall back to fresh seeded state if stored JSON is corrupted.
    }
  }
  return null
}

function sumCurrentKw(devices) {
  return Number(
    (devices || []).reduce((sum, d) => sum + (Number(d.currentKw) || 0), 0).toFixed(2),
  )
}

function sumRatedKw(devices) {
  return Number(
    (devices || []).reduce((sum, d) => sum + (Number(d.ratedKw) || 0), 0).toFixed(2),
  )
}

function isOpenStudySchedule(scheduleEntry) {
  return Boolean(
    scheduleEntry &&
      (scheduleEntry.kind === 'open study' || scheduleEntry.kind === 'open-study'),
  )
}

/**
 * Hydrates a raw room with latest occupancy, staged control evaluation, schedule,
 * active Stay, and power totals — matching dataService.js, anomalyService.js, and impactService.js.
 */
export function hydrateRoom(state, room) {
  const clockMinutes = state.clockMinutes
  const dayType = state.dayType ?? 'exam-week'
  const assumptions = state.assumptions ?? DEFAULT_ASSUMPTIONS
  const thresholds = state.thresholds ?? {
    warnMinutes: CONTROL_THRESHOLDS.warnMinutes,
    reduceMinutes: CONTROL_THRESHOLDS.reduceMinutes,
    offMinutes: CONTROL_THRESHOLDS.offMinutes,
  }

  const occupancy = estimateOccupancy(room, assumptions)
  const scheduleNow = getActiveScheduleEntry(state.schedules, room.id, dayType, clockMinutes)
  const activeStay = getActiveStay(state.stays, room.id, clockMinutes)
  const storedEval = state.evaluationsByRoom?.[room.id]

  const evaluation =
    storedEval ??
    evaluateRoomControl({
      room,
      devices: room.devices,
      occupancy,
      scheduleEntries: state.schedules,
      activeStay,
      emptyMinutes: room.emptyMinutes,
      currentTimeMinutes: clockMinutes,
      dayType,
      thresholds,
      projectorCooldownMinutes: PROJECTOR_COOLDOWN_MINUTES,
    })

  const totalKw = sumCurrentKw(room.devices)
  const ratedKw = sumRatedKw(room.devices)
  const energy = state.energyByRoom?.[room.id] ?? { withSystemKwh: 0, withoutSystemKwh: 0 }
  const freeSeats = Math.max(0, room.capacity - occupancy.people)

  return {
    id: room.id,
    name: room.name,
    building: room.building,
    buildingName: room.buildingName,
    floor: room.floor,
    capacity: room.capacity,
    type: room.type,
    walkMinutes: { ...room.walkMinutes },
    devices: clone(room.devices),
    reading: {
      roomId: room.id,
      time: formatClock(clockMinutes),
      doorCount: occupancy.doorCount,
      wifiDevices: occupancy.wifiDevices,
      totalKw,
    },
    occupancy,
    stage: evaluation.stage,
    minutesToNextStage: evaluation.minutesToNextStage,
    actions: clone(evaluation.actions ?? []),
    blockedBy: evaluation.blockedBy ?? null,
    failSafeTriggered: Boolean(evaluation.failSafeTriggered),
    controlReason: evaluation.reason ?? '',
    emptyMinutes: room.emptyMinutes,
    activeStay,
    scheduleNow,
    isOpenForStudy: isOpenStudySchedule(scheduleNow),
    freeSeats,
    totalKw,
    ratedKw,
    dailyKwhUsed: energy.withSystemKwh,
    dailyKwhWithout: energy.withoutSystemKwh,
    dailyKwhSaved: Number(Math.max(0, energy.withoutSystemKwh - energy.withSystemKwh).toFixed(4)),
    simulated: true,
  }
}

/**
 * Creates a fresh deterministic simulation state from seed data.
 */
export function createInitialSimulationState({ dayType = 'exam-week', seed = DEFAULT_SEED } = {}) {
  if (!ALLOWED_DAY_TYPES.includes(dayType)) {
    throw new Error(`Invalid dayType "${String(dayType)}". Allowed: ${ALLOWED_DAY_TYPES.join(', ')}.`)
  }

  const clockMinutes = START_TIME_BY_DAY_TYPE[dayType]
  const rooms = createInitialRooms()
  const schedules = createInitialSchedules()
  const thresholds = {
    warnMinutes: CONTROL_THRESHOLDS.warnMinutes,
    reduceMinutes: CONTROL_THRESHOLDS.reduceMinutes,
    offMinutes: CONTROL_THRESHOLDS.offMinutes,
  }
  const assumptions = {
    ...DEFAULT_ASSUMPTIONS,
    ...thresholds,
  }

  const evaluationsByRoom = {}
  const energyByRoom = {}

  for (const room of rooms) {
    const occupancy = estimateOccupancy(room, assumptions)
    const evaluation = evaluateRoomControl({
      room,
      devices: room.devices,
      occupancy,
      scheduleEntries: schedules,
      activeStay: null,
      emptyMinutes: room.emptyMinutes,
      currentTimeMinutes: clockMinutes,
      dayType,
      thresholds,
      projectorCooldownMinutes: PROJECTOR_COOLDOWN_MINUTES,
    })

    room.stage = evaluation.stage
    room.devices = evaluation.devices
    evaluationsByRoom[room.id] = {
      stage: evaluation.stage,
      minutesToNextStage: evaluation.minutesToNextStage,
      actions: evaluation.actions,
      blockedBy: evaluation.blockedBy,
      failSafeTriggered: evaluation.failSafeTriggered,
      reason: evaluation.reason,
    }
    energyByRoom[room.id] = { withSystemKwh: 0, withoutSystemKwh: 0 }
  }

  return {
    version: 1,
    seed,
    simulated: true,
    clockMinutes,
    startTimeMinutes: clockMinutes,
    elapsedMinutes: 0,
    running: false,
    speed: 1,
    dayType,
    buildings: BUILDINGS.map((b) => ({ ...b })),
    rooms,
    schedules,
    stays: {},
    thresholds,
    assumptions,
    evaluationsByRoom,
    energyByRoom,
  }
}

/**
 * Loads active simulation state (initializing and saving if needed).
 */
export function getRawSimulationState() {
  const existing = loadPersistedState()
  if (existing) return existing
  const fresh = createInitialSimulationState()
  saveState(fresh)
  return fresh
}

/**
 * Returns the public simulation clock summary (compatible with dataService.js).
 */
export function getSimulationState(providedState = null) {
  const state = providedState ?? getRawSimulationState()
  return {
    clockMinutes: state.clockMinutes,
    time: formatClock(state.clockMinutes),
    running: state.running,
    speed: state.speed,
    dayType: state.dayType,
    allowedSpeeds: [...SIMULATION_ALLOWED_SPEEDS],
    elapsedMinutes: state.elapsedMinutes ?? 0,
    simulated: true,
  }
}

/**
 * Resets simulation back to clean deterministic seed data.
 */
export function resetSimulation(options = {}) {
  const fresh = createInitialSimulationState(options)
  saveState(fresh)
  return {
    simulation: getSimulationState(fresh),
    rooms: fresh.rooms.map((r) => hydrateRoom(fresh, r)),
  }
}

/**
 * Updates running state, speed, or dayType. Speed must be in SIMULATION_ALLOWED_SPEEDS.
 */
export function setSimulation({ running, speed, dayType } = {}) {
  let state = getRawSimulationState()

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
      throw new Error(`Invalid day type. Allowed values: ${ALLOWED_DAY_TYPES.join(', ')}.`)
    }
    if (dayType !== state.dayType) {
      state = createInitialSimulationState({ dayType, seed: state.seed })
    }
  }

  if (running !== undefined) state.running = running
  if (speed !== undefined) state.speed = speed

  saveState(state)
  return getSimulationState(state)
}

/**
 * Pure helper that advances all rooms in a state object forward by `minutes`
 * one simulated minute at a time so staged control and projector cooldown steps
 * are never skipped. Suitable for direct use inside dataService.js.
 */
export function stepRoomsForward(state, minutes) {
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) {
    throw new Error('Minutes to advance must be a positive number (clock cannot go backwards).')
  }
  if (minutes > 720) {
    throw new Error('Cannot advance more than 720 simulated minutes (12 hours) in a single step.')
  }

  const next = clone(state)
  const steps = Math.max(1, Math.round(minutes))
  const thresholds = next.thresholds ?? {
    warnMinutes: CONTROL_THRESHOLDS.warnMinutes,
    reduceMinutes: CONTROL_THRESHOLDS.reduceMinutes,
    offMinutes: CONTROL_THRESHOLDS.offMinutes,
  }
  const assumptions = next.assumptions ?? DEFAULT_ASSUMPTIONS
  next.evaluationsByRoom = next.evaluationsByRoom ?? {}
  next.energyByRoom = next.energyByRoom ?? {}
  next.stays = next.stays ?? {}

  for (let step = 0; step < steps; step += 1) {
    next.clockMinutes += 1
    next.elapsedMinutes = (next.elapsedMinutes ?? 0) + 1
    const rand = createSeededRandom((next.seed ?? DEFAULT_SEED) + next.elapsedMinutes * 97)

    // Expire finished Stay overrides
    for (const roomId of Object.keys(next.stays)) {
      const activeStay = getActiveStay(next.stays, roomId, next.clockMinutes)
      if (!activeStay) {
        delete next.stays[roomId]
      }
    }

    for (const room of next.rooms) {
      const activeStay = getActiveStay(next.stays, room.id, next.clockMinutes)
      const scheduleNow = getActiveScheduleEntry(
        next.schedules,
        room.id,
        next.dayType ?? 'exam-week',
        next.clockMinutes,
      )
      const blockedByClass = scheduleNow?.kind === 'class'

      if (room.doorCount === 0 && !activeStay && !blockedByClass) {
        room.emptyMinutes = (room.emptyMinutes ?? 0) + 1
      } else {
        room.emptyMinutes = 0
      }

      const occupancy = estimateOccupancy(room, assumptions)
      const evaluation = evaluateRoomControl({
        room,
        devices: room.devices,
        occupancy,
        scheduleEntries: next.schedules,
        activeStay,
        emptyMinutes: room.emptyMinutes,
        currentTimeMinutes: next.clockMinutes,
        dayType: next.dayType ?? 'exam-week',
        thresholds,
        projectorCooldownMinutes: PROJECTOR_COOLDOWN_MINUTES,
      })

      // Apply tiny deterministic sensor jitter (±0.02 kW) only on active non-off devices
      room.stage = evaluation.stage
      room.devices = evaluation.devices.map((device) => {
        if (device.fault || device.state === 'off' || device.state === 'cooling') {
          return device
        }
        const jitter = (rand() - 0.5) * 0.04
        const adjusted = Math.max(device.standbyKw, Math.min(device.ratedKw, device.currentKw + jitter))
        return { ...device, currentKw: Number(adjusted.toFixed(2)) }
      })

      next.evaluationsByRoom[room.id] = {
        stage: evaluation.stage,
        minutesToNextStage: evaluation.minutesToNextStage,
        actions: evaluation.actions,
        blockedBy: evaluation.blockedBy,
        failSafeTriggered: evaluation.failSafeTriggered,
        reason: evaluation.reason,
      }

      // Accumulate 1-minute energy (kWh)
      const withKw = sumCurrentKw(room.devices)
      const isOpenOrActive = Boolean(scheduleNow) || room.doorCount > 0 || withKw > 0
      const withoutKw = isOpenOrActive ? sumRatedKw(room.devices) : 0
      const prevEnergy = next.energyByRoom[room.id] ?? { withSystemKwh: 0, withoutSystemKwh: 0 }
      next.energyByRoom[room.id] = {
        withSystemKwh: Number((prevEnergy.withSystemKwh + withKw / 60).toFixed(4)),
        withoutSystemKwh: Number((prevEnergy.withoutSystemKwh + withoutKw / 60).toFixed(4)),
      }
    }
  }

  return next
}

/**
 * Advances the persisted simulation forward by `minutes` (> 0).
 * Clock is strictly monotonic and never goes backwards.
 */
export function advanceSimulation(minutes) {
  const current = getRawSimulationState()
  const updated = stepRoomsForward(current, minutes)
  saveState(updated)
  return {
    simulation: getSimulationState(updated),
    rooms: updated.rooms.map((r) => hydrateRoom(updated, r)),
  }
}

/**
 * Returns all rooms hydrated with latest occupancy, devices, stage, power, schedule, and Stay.
 */
export function getRooms(providedState = null) {
  try {
    const state = providedState ?? getRawSimulationState()
    return state.rooms.map((room) => hydrateRoom(state, room))
  } catch {
    return []
  }
}

export const getRoomsWithState = getRooms

/**
 * Returns one hydrated room by ID, or throws if unknown.
 */
export function getRoomById(roomId) {
  const state = getRawSimulationState()
  const room = state.rooms.find((r) => r.id === roomId)
  if (!room) {
    throw new Error(`Unknown room: ${roomId}`)
  }
  return hydrateRoom(state, room)
}

/**
 * Returns latest Reading objects across all rooms.
 */
export function getLatestReadings(providedState = null) {
  const rooms = getRooms(providedState)
  return rooms.map((room) => ({ ...room.reading }))
}

/**
 * Returns occupancy estimate for a room. Throws on unknown roomId.
 */
export function getOccupancyEstimate(roomId) {
  const state = getRawSimulationState()
  return getOccupancyEstimateFromState(state, roomId)
}

/**
 * Evaluates staged control for a single room (fail-safe protected).
 * Pass { forceError: true } to verify fail-safe keeps devices ON.
 */
export function evaluateRoom(roomId, { forceError = false } = {}) {
  const state = getRawSimulationState()
  const room = state.rooms.find((r) => r.id === roomId)
  if (!room) {
    throw new Error(`Unknown room: ${roomId}`)
  }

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
    saveState(state)
  }

  return {
    stage: evaluation.stage,
    minutesToNextStage: evaluation.minutesToNextStage,
    actions: evaluation.actions,
    blockedBy: evaluation.blockedBy,
    failSafeTriggered: evaluation.failSafeTriggered,
    reason: evaluation.reason,
    devices: evaluation.devices,
  }
}

/**
 * Applies a human "Stay" override (15, 30, 60, or 120 minutes) to a room.
 * Immediately pauses staged control and restores devices to normal ON state.
 * Returns the updated hydrated room (matching dataService.js).
 */
export function requestStay({ roomId, minutes, role = 'student' } = {}) {
  const state = getRawSimulationState()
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

  const room = state.rooms.find((r) => r.id === roomId)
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

  saveState(state)
  return hydrateRoom(state, room)
}

/**
 * Staff-only update of staged control thresholds (for [If time] settings panel).
 */
export function updateControlThresholds({ warnMinutes, reduceMinutes, offMinutes, role } = {}) {
  if (role !== 'staff') {
    throw new Error('Only staff can update staged control thresholds.')
  }

  const validated = validateThresholds({ warnMinutes, reduceMinutes, offMinutes })
  const state = getRawSimulationState()
  state.thresholds = validated
  state.assumptions = {
    ...state.assumptions,
    ...validated,
  }

  for (const room of state.rooms) {
    const occupancy = estimateOccupancy(room, state.assumptions)
    const activeStay = getActiveStay(state.stays, room.id, state.clockMinutes)
    const evaluation = evaluateRoomControl({
      room,
      devices: room.devices,
      occupancy,
      scheduleEntries: state.schedules,
      activeStay,
      emptyMinutes: room.emptyMinutes,
      currentTimeMinutes: state.clockMinutes,
      dayType: state.dayType,
      thresholds: validated,
      projectorCooldownMinutes: PROJECTOR_COOLDOWN_MINUTES,
    })
    room.stage = evaluation.stage
    room.devices = evaluation.devices
    state.evaluationsByRoom = state.evaluationsByRoom ?? {}
    state.evaluationsByRoom[room.id] = {
      stage: evaluation.stage,
      minutesToNextStage: evaluation.minutesToNextStage,
      actions: evaluation.actions,
      blockedBy: evaluation.blockedBy,
      failSafeTriggered: evaluation.failSafeTriggered,
      reason: evaluation.reason,
    }
  }

  saveState(state)
  return state.thresholds
}

/**
 * Returns cumulative simulated energy usage (with vs without staged control).
 */
export function getEnergySummary() {
  const state = getRawSimulationState()
  let withSystemKwh = 0
  let withoutSystemKwh = 0

  for (const room of state.rooms) {
    const entry = state.energyByRoom?.[room.id] ?? { withSystemKwh: 0, withoutSystemKwh: 0 }
    withSystemKwh += entry.withSystemKwh
    withoutSystemKwh += entry.withoutSystemKwh
  }

  return {
    elapsedMinutes: state.elapsedMinutes ?? 0,
    withSystemKwh: Number(withSystemKwh.toFixed(3)),
    withoutSystemKwh: Number(withoutSystemKwh.toFixed(3)),
    savedKwh: Number(Math.max(0, withoutSystemKwh - withSystemKwh).toFixed(3)),
    byRoom: clone(state.energyByRoom ?? {}),
    simulated: true,
    isEstimate: true,
  }
}
