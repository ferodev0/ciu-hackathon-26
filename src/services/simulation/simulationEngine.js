// Simulation clock and state engine for Campus Energy Guard.
// Stores simulation state in localStorage (no personal data) with an in-memory fallback.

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
  INITIAL_ROOM_PROFILES,
  ROOM_IDS,
  SEED_ROOMS,
  SEED_SCHEDULES,
  createSeedDevices,
  createSeededRandom,
  getBuildingName,
  minutesToTimeString,
} from './seedData.js'

const START_TIME_BY_DAY_TYPE = Object.freeze({
  'exam-week': 19 * 60, // 19:00 exam-week evening
  normal: 10 * 60, // 10:00 normal campus day
})

let memoryState = null

function hasLocalStorage() {
  try {
    return typeof globalThis !== 'undefined' && typeof globalThis.localStorage !== 'undefined'
  } catch {
    return false
  }
}

function saveState(state) {
  memoryState = state
  if (hasLocalStorage()) {
    try {
      globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Ignore storage quota / private-mode errors and keep in-memory state.
    }
  }
}

function loadPersistedState() {
  if (memoryState) return memoryState
  if (hasLocalStorage()) {
    try {
      const raw = globalThis.localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (parsed && Array.isArray(parsed.rooms) && parsed.clock) {
          memoryState = parsed
          return memoryState
        }
      }
    } catch {
      // Fall back to fresh seeded state if stored JSON is corrupted.
    }
  }
  return null
}

function sumDevicePower(devices, typeFilter = null) {
  const total = devices.reduce((acc, device) => {
    if (typeFilter && device.type !== typeFilter) return acc
    return acc + (Number(device.currentKw) || 0)
  }, 0)
  return Number(total.toFixed(3))
}

function sumRatedPower(devices) {
  const total = devices.reduce((acc, device) => acc + (Number(device.ratedKw) || 0), 0)
  return Number(total.toFixed(3))
}

function buildReading(roomId, currentTimeMinutes, doorCount, wifiDevices, devices, assumptions, noiseKw = 0) {
  const occupancy = estimateOccupancy({ doorCount, wifiDevices }, assumptions)
  const rawTotalKw = sumDevicePower(devices)
  const totalKw = rawTotalKw > 0 ? Number(Math.max(0, rawTotalKw + noiseKw).toFixed(3)) : 0
  const acKw = sumDevicePower(devices, 'ac')

  return {
    roomId,
    time: minutesToTimeString(currentTimeMinutes),
    timeMinutes: currentTimeMinutes,
    doorCount: occupancy.doorCount,
    wifiDevices: occupancy.wifiDevices,
    wifiEstimatedPeople: occupancy.wifiEstimatedPeople,
    occupancyDiff: occupancy.diffPeople,
    mismatch: occupancy.mismatch,
    acKw,
    totalKw,
    isEmpty: occupancy.people === 0,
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

  const startTimeMinutes = START_TIME_BY_DAY_TYPE[dayType]
  const seedDevices = createSeedDevices()
  const devicesByRoom = {}
  const emptyMinutesByRoom = {}
  const readingsByRoom = {}
  const evaluationsByRoom = {}
  const energyByRoom = {}
  const stayOverridesByRoom = {}

  const thresholds = {
    warnMinutes: CONTROL_THRESHOLDS.warnMinutes,
    reduceMinutes: CONTROL_THRESHOLDS.reduceMinutes,
    offMinutes: CONTROL_THRESHOLDS.offMinutes,
  }

  const assumptions = {
    ...DEFAULT_ASSUMPTIONS,
    ...thresholds,
  }

  for (const room of SEED_ROOMS) {
    const roomDevices = seedDevices.filter((d) => d.roomId === room.id)
    const profile = INITIAL_ROOM_PROFILES[room.id] ?? { doorCount: 0, wifiDevices: 0, emptyMinutes: 0 }

    devicesByRoom[room.id] = roomDevices
    emptyMinutesByRoom[room.id] = profile.emptyMinutes

    const occupancy = estimateOccupancy(profile, assumptions)
    const evaluation = evaluateRoomControl({
      room,
      devices: roomDevices,
      occupancy,
      scheduleEntries: SEED_SCHEDULES,
      activeStay: null,
      emptyMinutes: profile.emptyMinutes,
      currentTimeMinutes: startTimeMinutes,
      dayType,
      thresholds,
      projectorCooldownMinutes: PROJECTOR_COOLDOWN_MINUTES,
    })

    devicesByRoom[room.id] = evaluation.devices
    evaluationsByRoom[room.id] = {
      stage: evaluation.stage,
      minutesToNextStage: evaluation.minutesToNextStage,
      actions: evaluation.actions,
      blockedBy: evaluation.blockedBy,
      failSafeTriggered: evaluation.failSafeTriggered,
      reason: evaluation.reason,
    }

    readingsByRoom[room.id] = buildReading(
      room.id,
      startTimeMinutes,
      profile.doorCount,
      profile.wifiDevices,
      evaluation.devices,
      assumptions,
      0,
    )

    energyByRoom[room.id] = {
      withSystemKwh: 0,
      withoutSystemKwh: 0,
    }
  }

  return {
    version: 1,
    seed,
    simulated: true,
    buildings: BUILDINGS.map((b) => ({ ...b })),
    rooms: SEED_ROOMS.map((r) => ({ ...r, walkMinutes: { ...r.walkMinutes } })),
    schedules: SEED_SCHEDULES.map((s) => ({ ...s })),
    thresholds,
    assumptions,
    clock: {
      running: false,
      speed: 1,
      dayType,
      startTimeMinutes,
      currentTimeMinutes: startTimeMinutes,
      elapsedMinutes: 0,
    },
    devicesByRoom,
    emptyMinutesByRoom,
    readingsByRoom,
    evaluationsByRoom,
    stayOverridesByRoom,
    energyByRoom,
  }
}

/**
 * Returns the active simulation state (initializing and saving it if needed).
 */
export function getSimulationState() {
  const existing = loadPersistedState()
  if (existing) return existing
  const fresh = createInitialSimulationState()
  saveState(fresh)
  return fresh
}

/**
 * Resets the simulation back to clean deterministic seed data.
 */
export function resetSimulation(options = {}) {
  const fresh = createInitialSimulationState(options)
  saveState(fresh)
  return fresh
}

/**
 * Starts/pauses the simulation and/or changes simulation speed (or dayType).
 * Speed must be one of SIMULATION_ALLOWED_SPEEDS.
 */
export function setSimulation({ running, speed, dayType } = {}) {
  let state = getSimulationState()

  if (dayType !== undefined) {
    if (!ALLOWED_DAY_TYPES.includes(dayType)) {
      throw new Error(`Invalid dayType "${String(dayType)}". Allowed: ${ALLOWED_DAY_TYPES.join(', ')}.`)
    }
    if (dayType !== state.clock.dayType) {
      state = createInitialSimulationState({ dayType, seed: state.seed })
    }
  }

  if (speed !== undefined) {
    if (typeof speed !== 'number' || !SIMULATION_ALLOWED_SPEEDS.includes(speed)) {
      throw new Error(
        `Invalid simulation speed (${String(speed)}). Allowed speeds: ${SIMULATION_ALLOWED_SPEEDS.join(', ')}.`,
      )
    }
  }

  if (running !== undefined && typeof running !== 'boolean') {
    throw new Error('Simulation "running" flag must be a boolean.')
  }

  const nextState = {
    ...state,
    clock: {
      ...state.clock,
      running: running !== undefined ? running : state.clock.running,
      speed: speed !== undefined ? speed : state.clock.speed,
    },
  }

  saveState(nextState)

  return {
    running: nextState.clock.running,
    speed: nextState.clock.speed,
    dayType: nextState.clock.dayType,
    currentTimeMinutes: nextState.clock.currentTimeMinutes,
    currentTime: minutesToTimeString(nextState.clock.currentTimeMinutes),
    elapsedMinutes: nextState.clock.elapsedMinutes,
    simulated: true,
  }
}

/**
 * Advances the simulation clock by one single simulated minute.
 */
function stepOneMinute(state) {
  const nextTimeMinutes = state.clock.currentTimeMinutes + 1
  const nextElapsed = state.clock.elapsedMinutes + 1
  const rand = createSeededRandom(state.seed + nextElapsed * 97)

  const devicesByRoom = { ...state.devicesByRoom }
  const emptyMinutesByRoom = { ...state.emptyMinutesByRoom }
  const readingsByRoom = { ...state.readingsByRoom }
  const evaluationsByRoom = { ...state.evaluationsByRoom }
  const stayOverridesByRoom = { ...state.stayOverridesByRoom }
  const energyByRoom = { ...state.energyByRoom }

  for (const room of state.rooms) {
    const prevReading = state.readingsByRoom[room.id]
    const activeStay = getActiveStay(stayOverridesByRoom, room.id, nextTimeMinutes)

    // Clean up expired stays
    if (stayOverridesByRoom[room.id] && !activeStay) {
      delete stayOverridesByRoom[room.id]
    }

    const doorCount = prevReading.doorCount
    const wifiDevices = prevReading.wifiDevices

    // Track continuous empty duration (reset when occupied, in class, or Stay active)
    const activeSchedule = getActiveScheduleEntry(
      state.schedules,
      room.id,
      state.clock.dayType,
      nextTimeMinutes,
    )
    const blockedBySchedule = activeSchedule && activeSchedule.kind === 'class'

    let nextEmptyMinutes = state.emptyMinutesByRoom[room.id] ?? 0
    if (doorCount > 0 || blockedBySchedule || activeStay) {
      nextEmptyMinutes = 0
    } else {
      nextEmptyMinutes += 1
    }
    emptyMinutesByRoom[room.id] = nextEmptyMinutes

    const occupancy = estimateOccupancy({ doorCount, wifiDevices }, state.assumptions)

    const evaluation = evaluateRoomControl({
      room,
      devices: state.devicesByRoom[room.id],
      occupancy,
      scheduleEntries: state.schedules,
      activeStay,
      emptyMinutes: nextEmptyMinutes,
      currentTimeMinutes: nextTimeMinutes,
      dayType: state.clock.dayType,
      thresholds: state.thresholds,
      projectorCooldownMinutes: PROJECTOR_COOLDOWN_MINUTES,
    })

    devicesByRoom[room.id] = evaluation.devices
    evaluationsByRoom[room.id] = {
      stage: evaluation.stage,
      minutesToNextStage: evaluation.minutesToNextStage,
      actions: evaluation.actions,
      blockedBy: evaluation.blockedBy,
      failSafeTriggered: evaluation.failSafeTriggered,
      reason: evaluation.reason,
    }

    // Small deterministic measurement noise (±0.03 kW) when devices are drawing power
    const noiseKw = Number(((rand() - 0.5) * 0.06).toFixed(3))
    const reading = buildReading(
      room.id,
      nextTimeMinutes,
      doorCount,
      wifiDevices,
      evaluation.devices,
      state.assumptions,
      noiseKw,
    )
    readingsByRoom[room.id] = reading

    // Accumulate 1-minute energy (kW * 1/60 hr = kWh)
    const withStepKwh = reading.totalKw / 60
    const isOpenOrActive = Boolean(activeSchedule) || doorCount > 0 || reading.totalKw > 0
    const withoutPowerKw = isOpenOrActive ? sumRatedPower(evaluation.devices) : 0
    const withoutStepKwh = withoutPowerKw / 60

    const prevEnergy = state.energyByRoom[room.id] ?? { withSystemKwh: 0, withoutSystemKwh: 0 }
    energyByRoom[room.id] = {
      withSystemKwh: Number((prevEnergy.withSystemKwh + withStepKwh).toFixed(4)),
      withoutSystemKwh: Number((prevEnergy.withoutSystemKwh + withoutStepKwh).toFixed(4)),
    }
  }

  return {
    ...state,
    clock: {
      ...state.clock,
      currentTimeMinutes: nextTimeMinutes,
      elapsedMinutes: nextElapsed,
    },
    devicesByRoom,
    emptyMinutesByRoom,
    readingsByRoom,
    evaluationsByRoom,
    stayOverridesByRoom,
    energyByRoom,
  }
}

/**
 * Advances the simulation forward by `minutes` (must be > 0).
 * The clock is strictly monotonic and can never go backwards.
 */
export function advanceSimulation(minutes) {
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) {
    throw new Error('Simulation advance minutes must be a positive number; the clock cannot go backwards.')
  }
  if (minutes > 720) {
    throw new Error('Cannot advance more than 720 simulated minutes (12 hours) in a single step.')
  }

  const steps = Math.max(1, Math.round(minutes))
  let state = getSimulationState()
  for (let i = 0; i < steps; i += 1) {
    state = stepOneMinute(state)
  }

  saveState(state)

  return {
    running: state.clock.running,
    speed: state.clock.speed,
    dayType: state.clock.dayType,
    currentTimeMinutes: state.clock.currentTimeMinutes,
    currentTime: minutesToTimeString(state.clock.currentTimeMinutes),
    elapsedMinutes: state.clock.elapsedMinutes,
    rooms: getRoomsWithState(state),
    simulated: true,
  }
}

/**
 * Returns every room enriched with latest occupancy, devices, stage, power, schedule, and Stay.
 */
export function getRoomsWithState(providedState = null) {
  const state = providedState ?? getSimulationState()
  const { currentTimeMinutes, dayType } = state.clock

  return state.rooms.map((room) => {
    const reading = state.readingsByRoom[room.id]
    const devices = state.devicesByRoom[room.id] ?? []
    const evaluation = state.evaluationsByRoom[room.id] ?? {
      stage: 'normal',
      minutesToNextStage: null,
      actions: [],
      blockedBy: null,
      failSafeTriggered: false,
      reason: '',
    }
    const occupancy = estimateOccupancy(reading, state.assumptions)
    const activeSchedule = getActiveScheduleEntry(
      state.schedules,
      room.id,
      dayType,
      currentTimeMinutes,
    )
    const activeStay = getActiveStay(state.stayOverridesByRoom, room.id, currentTimeMinutes)
    const energy = state.energyByRoom[room.id] ?? { withSystemKwh: 0, withoutSystemKwh: 0 }
    const freeSeats = Math.max(0, room.capacity - occupancy.people)
    const isOpenForStudy =
      Boolean(activeSchedule && activeSchedule.kind === 'open-study') &&
      (!activeSchedule || activeSchedule.kind !== 'class')

    return {
      ...room,
      buildingName: getBuildingName(room.building),
      devices,
      reading,
      occupancy,
      stage: evaluation.stage,
      minutesToNextStage: evaluation.minutesToNextStage,
      actions: evaluation.actions,
      blockedBy: evaluation.blockedBy,
      failSafeTriggered: evaluation.failSafeTriggered,
      controlReason: evaluation.reason,
      emptyMinutes: state.emptyMinutesByRoom[room.id] ?? 0,
      activeSchedule,
      activeStay,
      isOpenForStudy,
      freeSeats,
      totalKw: reading.totalKw,
      dailyKwhUsed: energy.withSystemKwh,
      dailyKwhWithout: energy.withoutSystemKwh,
      dailyKwhSaved: Number(Math.max(0, energy.withoutSystemKwh - energy.withSystemKwh).toFixed(4)),
      simulated: true,
    }
  })
}

/**
 * Returns the latest Reading objects across all rooms (for anomaly scoring).
 */
export function getLatestReadings(providedState = null) {
  const state = providedState ?? getSimulationState()
  return state.rooms.map((room) => ({ ...state.readingsByRoom[room.id] }))
}

/**
 * Service wrapper for occupancy estimate of one room.
 */
export function getOccupancyEstimate(roomId) {
  const state = getSimulationState()
  return getOccupancyEstimateFromState(state, roomId)
}

/**
 * Evaluates a single room's staged control right now (with fail-safe protection).
 * Pass { forceError: true } to verify fail-safe behavior.
 */
export function evaluateRoom(roomId, { forceError = false } = {}) {
  const state = getSimulationState()
  const room = state.rooms.find((r) => r.id === roomId)
  if (!room) {
    throw new Error(`Unknown room id: "${roomId}".`)
  }

  const devices = state.devicesByRoom[roomId] ?? []
  const reading = state.readingsByRoom[roomId]
  const occupancy = estimateOccupancy(reading, state.assumptions)
  const activeStay = getActiveStay(state.stayOverridesByRoom, roomId, state.clock.currentTimeMinutes)
  const emptyMinutes = state.emptyMinutesByRoom[roomId] ?? 0

  const evaluation = evaluateRoomControl({
    room,
    devices,
    occupancy,
    scheduleEntries: state.schedules,
    activeStay,
    emptyMinutes,
    currentTimeMinutes: state.clock.currentTimeMinutes,
    dayType: state.clock.dayType,
    thresholds: state.thresholds,
    projectorCooldownMinutes: PROJECTOR_COOLDOWN_MINUTES,
    forceError,
  })

  if (!forceError) {
    const nextState = {
      ...state,
      devicesByRoom: { ...state.devicesByRoom, [roomId]: evaluation.devices },
      evaluationsByRoom: {
        ...state.evaluationsByRoom,
        [roomId]: {
          stage: evaluation.stage,
          minutesToNextStage: evaluation.minutesToNextStage,
          actions: evaluation.actions,
          blockedBy: evaluation.blockedBy,
          failSafeTriggered: evaluation.failSafeTriggered,
          reason: evaluation.reason,
        },
      },
      readingsByRoom: {
        ...state.readingsByRoom,
        [roomId]: buildReading(
          roomId,
          state.clock.currentTimeMinutes,
          reading.doorCount,
          reading.wifiDevices,
          evaluation.devices,
          state.assumptions,
          0,
        ),
      },
    }
    saveState(nextState)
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
 */
export function requestStay({ roomId, minutes, role = 'student' }) {
  const state = getSimulationState()
  const stay = createStayOverride(
    {
      roomId,
      minutes,
      startedAtMinutes: state.clock.currentTimeMinutes,
      role,
    },
    ROOM_IDS,
  )

  const stayOverridesByRoom = {
    ...state.stayOverridesByRoom,
    [roomId]: stay,
  }
  const emptyMinutesByRoom = {
    ...state.emptyMinutesByRoom,
    [roomId]: 0,
  }

  const room = state.rooms.find((r) => r.id === roomId)
  const reading = state.readingsByRoom[roomId]
  const occupancy = estimateOccupancy(reading, state.assumptions)
  const activeStay = getActiveStay(stayOverridesByRoom, roomId, state.clock.currentTimeMinutes)

  const evaluation = evaluateRoomControl({
    room,
    devices: state.devicesByRoom[roomId],
    occupancy,
    scheduleEntries: state.schedules,
    activeStay,
    emptyMinutes: 0,
    currentTimeMinutes: state.clock.currentTimeMinutes,
    dayType: state.clock.dayType,
    thresholds: state.thresholds,
    projectorCooldownMinutes: PROJECTOR_COOLDOWN_MINUTES,
  })

  const updatedReading = buildReading(
    roomId,
    state.clock.currentTimeMinutes,
    reading.doorCount,
    reading.wifiDevices,
    evaluation.devices,
    state.assumptions,
    0,
  )

  const nextState = {
    ...state,
    stayOverridesByRoom,
    emptyMinutesByRoom,
    devicesByRoom: { ...state.devicesByRoom, [roomId]: evaluation.devices },
    evaluationsByRoom: {
      ...state.evaluationsByRoom,
      [roomId]: {
        stage: evaluation.stage,
        minutesToNextStage: evaluation.minutesToNextStage,
        actions: evaluation.actions,
        blockedBy: evaluation.blockedBy,
        failSafeTriggered: evaluation.failSafeTriggered,
        reason: evaluation.reason,
      },
    },
    readingsByRoom: { ...state.readingsByRoom, [roomId]: updatedReading },
  }

  saveState(nextState)

  return {
    stay: activeStay,
    room: getRoomsWithState(nextState).find((r) => r.id === roomId),
    message: `Stay active for ${stay.minutes} minutes in ${room.name}. Staged control is paused.`,
  }
}

/**
 * Staff-only update of staged control thresholds (for [If time] settings panel).
 */
export function updateControlThresholds({ warnMinutes, reduceMinutes, offMinutes, role }) {
  if (role !== 'staff') {
    throw new Error('Only staff can update staged control thresholds.')
  }

  const validated = validateThresholds({ warnMinutes, reduceMinutes, offMinutes })
  const state = getSimulationState()
  const nextState = {
    ...state,
    thresholds: validated,
    assumptions: {
      ...state.assumptions,
      ...validated,
    },
  }

  // Re-evaluate rooms under new thresholds
  const devicesByRoom = { ...nextState.devicesByRoom }
  const evaluationsByRoom = { ...nextState.evaluationsByRoom }
  for (const room of nextState.rooms) {
    const reading = nextState.readingsByRoom[room.id]
    const occupancy = estimateOccupancy(reading, nextState.assumptions)
    const activeStay = getActiveStay(
      nextState.stayOverridesByRoom,
      room.id,
      nextState.clock.currentTimeMinutes,
    )
    const evaluation = evaluateRoomControl({
      room,
      devices: devicesByRoom[room.id],
      occupancy,
      scheduleEntries: nextState.schedules,
      activeStay,
      emptyMinutes: nextState.emptyMinutesByRoom[room.id] ?? 0,
      currentTimeMinutes: nextState.clock.currentTimeMinutes,
      dayType: nextState.clock.dayType,
      thresholds: validated,
      projectorCooldownMinutes: PROJECTOR_COOLDOWN_MINUTES,
    })
    devicesByRoom[room.id] = evaluation.devices
    evaluationsByRoom[room.id] = {
      stage: evaluation.stage,
      minutesToNextStage: evaluation.minutesToNextStage,
      actions: evaluation.actions,
      blockedBy: evaluation.blockedBy,
      failSafeTriggered: evaluation.failSafeTriggered,
      reason: evaluation.reason,
    }
  }

  const finalState = {
    ...nextState,
    devicesByRoom,
    evaluationsByRoom,
  }
  saveState(finalState)
  return finalState.thresholds
}

/**
 * Returns the active labeled assumptions object.
 */
export function getAssumptions() {
  const state = getSimulationState()
  return { ...state.assumptions }
}

/**
 * Returns cumulative simulated energy usage (with vs without staged control).
 */
export function getEnergySummary() {
  const state = getSimulationState()
  let withSystemKwh = 0
  let withoutSystemKwh = 0

  for (const room of state.rooms) {
    const entry = state.energyByRoom[room.id] ?? { withSystemKwh: 0, withoutSystemKwh: 0 }
    withSystemKwh += entry.withSystemKwh
    withoutSystemKwh += entry.withoutSystemKwh
  }

  return {
    elapsedMinutes: state.clock.elapsedMinutes,
    withSystemKwh: Number(withSystemKwh.toFixed(3)),
    withoutSystemKwh: Number(withoutSystemKwh.toFixed(3)),
    savedKwh: Number(Math.max(0, withoutSystemKwh - withSystemKwh).toFixed(3)),
    byRoom: { ...state.energyByRoom },
    simulated: true,
    isEstimate: true,
  }
}
