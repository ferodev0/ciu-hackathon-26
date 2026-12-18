/**
 * Single data and service entry point for Campus Energy Guard.
 * Screens (src/pages/, src/components/) must call only this module, never sub-modules directly.
 *
 * All data is stored in localStorage with deterministic seeded simulation data (no server).
 * Smart switches and sockets are assumed already installed; all readings and actions are simulated.
 *
 * NOTE ON TEAM OWNERSHIP (Section 5 of HACKATHON_FINAL.md):
 * - Anomaly detection (src/services/anomaly/), explanation (src/services/explain/),
 *   and impact (src/services/impact/) are live implementations owned by Ferhat.
 * - Seed data, simulation clock, staged control, and Student Finder below are marked
 *   with STUB_FOR_FURKAN so Sinem can build all 5 screens immediately without waiting.
 *   When Furkan's PRs land (src/services/simulation/, control/, finder/), swap those helpers in.
 */

import { detectAnomalies } from './anomaly/anomalyService.js'
import {
  ALLOWED_DAY_TYPES,
  ALLOWED_ROLES,
  ASSUMPTIONS,
  ASSUMPTION_LABELS,
  STORAGE_KEY,
} from './config.js'
import {
  buildTemplateExplanation,
  generateAnomalyExplanation,
} from './explain/explainService.js'
import { calculateImpact } from './impact/impactService.js'

/**
 * @typedef {Object} Building
 * @property {string} id - Building ID (e.g. "b-north", "b-central", "b-east")
 * @property {string} name - Display name (e.g. "North Hall")
 *
 * @typedef {Object} Device
 * @property {string} id - Device ID (e.g. "d-n101-l")
 * @property {string} roomId - Parent room ID
 * @property {'light' | 'ac' | 'projector'} type - Device category
 * @property {number} ratedKw - Maximum rated power in kW
 * @property {number} standbyKw - Standby power draw in kW
 * @property {'on' | 'reduced' | 'off'} state - Current simulated switch/socket state
 * @property {number} currentKw - Current simulated power draw in kW
 * @property {boolean} [shutdownSent] - Projectors only: true after shutdown command was sent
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
 * @property {number} wifiDevices - Anonymous Wi-Fi device count
 * @property {number} wifiEstimatedPeople - wifiDevices / 1.5 rounded to 1 decimal
 * @property {boolean} mismatch - True if |people - wifiEstimatedPeople| > 2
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
 * @property {15 | 30 | 60 | 120} minutes - Total granted Stay duration in minutes
 * @property {'student' | 'staff'} requestedByRole - Role that requested the Stay
 * @property {number} remainingMinutes - Minutes left before Stay expires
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
 * @property {string} name - Room display name (e.g. "Olive 102")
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

const BUILDINGS = Object.freeze([
  { id: 'b-north', name: 'North Hall' },
  { id: 'b-central', name: 'Central Atrium' },
  { id: 'b-east', name: 'East Annex' },
])

const BUILDING_IDS = new Set(BUILDINGS.map((b) => b.id))
const BUILDING_NAMES = Object.fromEntries(BUILDINGS.map((b) => [b.id, b.name]))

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

function formatClock(totalMinutes) {
  const minsInDay = ((Math.floor(totalMinutes) % 1440) + 1440) % 1440
  const hh = String(Math.floor(minsInDay / 60)).padStart(2, '0')
  const mm = String(minsInDay % 60).padStart(2, '0')
  return `${hh}:${mm}`
}

function sumCurrentKw(devices) {
  return Number(
    devices.reduce((sum, d) => sum + (Number(d.currentKw) || 0), 0).toFixed(2)
  )
}

function sumRatedKw(devices) {
  return Number(
    devices.reduce((sum, d) => sum + (Number(d.ratedKw) || 0), 0).toFixed(2)
  )
}

// ============================================================================
// STUB_FOR_FURKAN: Seed data (8 fictional rooms, 3 fictional buildings, 3 planted anomalies)
// Replace with imports from src/services/simulation/ once Furkan's PR is merged.
// ============================================================================

function createInitialSchedules() {
  return [
    // Normal day schedules (08:00 - 18:00)
    { roomId: 'r-n101', dayType: 'normal', start: 540, end: 720, kind: 'class' },
    { roomId: 'r-n101', dayType: 'normal', start: 780, end: 1080, kind: 'open study' },
    { roomId: 'r-n204', dayType: 'normal', start: 480, end: 1080, kind: 'open study' },
    { roomId: 'r-n208', dayType: 'normal', start: 600, end: 780, kind: 'class' },
    { roomId: 'r-c102', dayType: 'normal', start: 480, end: 1080, kind: 'open study' },
    { roomId: 'r-c201', dayType: 'normal', start: 540, end: 900, kind: 'class' },
    { roomId: 'r-c305', dayType: 'normal', start: 480, end: 1080, kind: 'open study' },
    { roomId: 'r-e104', dayType: 'normal', start: 660, end: 840, kind: 'class' },
    { roomId: 'r-e202', dayType: 'normal', start: 480, end: 1080, kind: 'open study' },

    // Exam-week evening/night schedules (08:00 - 24:00)
    { roomId: 'r-n101', dayType: 'exam-week', start: 1080, end: 1380, kind: 'open study' },
    { roomId: 'r-n204', dayType: 'exam-week', start: 480, end: 1440, kind: 'open study' },
    { roomId: 'r-n208', dayType: 'exam-week', start: 960, end: 1140, kind: 'class' },
    { roomId: 'r-c102', dayType: 'exam-week', start: 480, end: 1440, kind: 'open study' },
    { roomId: 'r-c201', dayType: 'exam-week', start: 1080, end: 1380, kind: 'open study' },
    { roomId: 'r-c305', dayType: 'exam-week', start: 480, end: 1440, kind: 'open study' },
    { roomId: 'r-e104', dayType: 'exam-week', start: 900, end: 1110, kind: 'class' },
    { roomId: 'r-e202', dayType: 'exam-week', start: 480, end: 1440, kind: 'open study' },
  ]
}

function createInitialRooms() {
  const walkNorth = { 'b-north': 1, 'b-central': 3, 'b-east': 7 }
  const walkCentral = { 'b-north': 3, 'b-central': 1, 'b-east': 4 }
  const walkEast = { 'b-north': 7, 'b-central': 4, 'b-east': 1 }

  const rawRooms = [
    // Normal — recently emptied (8 min empty; 2 min away from "warn" for live demo)
    {
      id: 'r-n101',
      name: 'Cedar 101',
      building: 'b-north',
      floor: 1,
      capacity: 32,
      type: 'classroom',
      walkMinutes: walkNorth,
      doorCount: 0,
      wifiDevices: 0,
      emptyMinutes: 8,
      stage: 'normal',
      devices: [
        { id: 'd-n101-l', roomId: 'r-n101', type: 'light', ratedKw: 0.9, standbyKw: 0.02, state: 'on', currentKw: 0.88 },
        { id: 'd-n101-a', roomId: 'r-n101', type: 'ac', ratedKw: 2.2, standbyKw: 0.05, state: 'on', currentKw: 1.35 },
        { id: 'd-n101-p', roomId: 'r-n101', type: 'projector', ratedKw: 0.35, standbyKw: 0.02, state: 'on', currentKw: 0.32, shutdownSent: false },
      ],
    },
    // Normal — occupied study room with free seats (Scenario B winner from North Hall: 1 min walk)
    {
      id: 'r-n204',
      name: 'Cedar 204',
      building: 'b-north',
      floor: 2,
      capacity: 18,
      type: 'study room',
      walkMinutes: walkNorth,
      doorCount: 5,
      wifiDevices: 8,
      emptyMinutes: 0,
      stage: 'normal',
      devices: [
        { id: 'd-n204-l', roomId: 'r-n204', type: 'light', ratedKw: 0.6, standbyKw: 0.01, state: 'on', currentKw: 0.58 },
        { id: 'd-n204-a', roomId: 'r-n204', type: 'ac', ratedKw: 1.8, standbyKw: 0.04, state: 'on', currentKw: 1.15 },
      ],
    },
    // PLANTED ANOMALY 1 — AC stuck on in an empty room (35 min empty)
    {
      id: 'r-n208',
      name: 'Cedar 208',
      building: 'b-north',
      floor: 2,
      capacity: 24,
      type: 'classroom',
      walkMinutes: walkNorth,
      doorCount: 0,
      wifiDevices: 1,
      emptyMinutes: 35,
      stage: 'off',
      plantedFault: 'ac-stuck-on',
      devices: [
        { id: 'd-n208-l', roomId: 'r-n208', type: 'light', ratedKw: 0.8, standbyKw: 0.02, state: 'off', currentKw: 0.02 },
        { id: 'd-n208-a', roomId: 'r-n208', type: 'ac', ratedKw: 2.4, standbyKw: 0.05, state: 'on', currentKw: 2.38 },
        { id: 'd-n208-p', roomId: 'r-n208', type: 'projector', ratedKw: 0.35, standbyKw: 0.02, state: 'off', currentKw: 0.02, shutdownSent: false },
      ],
    },
    // Normal — occupied study room with free seats (Scenario A winner from North Hall: 10 people, 3 min walk)
    {
      id: 'r-c102',
      name: 'Olive 102',
      building: 'b-central',
      floor: 1,
      capacity: 16,
      type: 'study room',
      walkMinutes: walkCentral,
      doorCount: 10,
      wifiDevices: 15,
      emptyMinutes: 0,
      stage: 'normal',
      devices: [
        { id: 'd-c102-l', roomId: 'r-c102', type: 'light', ratedKw: 0.55, standbyKw: 0.01, state: 'on', currentKw: 0.54 },
        { id: 'd-c102-a', roomId: 'r-c102', type: 'ac', ratedKw: 1.8, standbyKw: 0.04, state: 'on', currentKw: 1.22 },
      ],
    },
    // PLANTED ANOMALY 3 — Door counter and Wi-Fi count disagree strongly (1 vs 14 devices ~ 9.3 people)
    {
      id: 'r-c201',
      name: 'Olive 201',
      building: 'b-central',
      floor: 2,
      capacity: 40,
      type: 'classroom',
      walkMinutes: walkCentral,
      doorCount: 1,
      wifiDevices: 14,
      emptyMinutes: 0,
      stage: 'normal',
      plantedFault: 'sensor-mismatch',
      devices: [
        { id: 'd-c201-l', roomId: 'r-c201', type: 'light', ratedKw: 1.2, standbyKw: 0.02, state: 'on', currentKw: 1.15 },
        { id: 'd-c201-a', roomId: 'r-c201', type: 'ac', ratedKw: 2.8, standbyKw: 0.06, state: 'on', currentKw: 1.65 },
        { id: 'd-c201-p', roomId: 'r-c201', type: 'projector', ratedKw: 0.4, standbyKw: 0.02, state: 'off', currentKw: 0.02, shutdownSent: false },
        { id: 'd-c201-l2', roomId: 'r-c201', type: 'light', ratedKw: 0.6, standbyKw: 0.01, state: 'on', currentKw: 0.55 },
      ],
    },
    // Normal — FULL study room (must never appear in Student Finder)
    {
      id: 'r-c305',
      name: 'Olive 305',
      building: 'b-central',
      floor: 3,
      capacity: 12,
      type: 'study room',
      walkMinutes: walkCentral,
      doorCount: 12,
      wifiDevices: 18,
      emptyMinutes: 0,
      stage: 'normal',
      devices: [
        { id: 'd-c305-l', roomId: 'r-c305', type: 'light', ratedKw: 0.5, standbyKw: 0.01, state: 'on', currentKw: 0.49 },
        { id: 'd-c305-a', roomId: 'r-c305', type: 'ac', ratedKw: 1.6, standbyKw: 0.04, state: 'on', currentKw: 1.18 },
      ],
    },
    // PLANTED ANOMALY 2 — High plug power while door counter says empty (40 min empty)
    {
      id: 'r-e104',
      name: 'Pine 104',
      building: 'b-east',
      floor: 1,
      capacity: 28,
      type: 'classroom',
      walkMinutes: walkEast,
      doorCount: 0,
      wifiDevices: 0,
      emptyMinutes: 40,
      stage: 'off',
      plantedFault: 'plug-power-high',
      devices: [
        { id: 'd-e104-l', roomId: 'r-e104', type: 'light', ratedKw: 1.0, standbyKw: 0.02, state: 'on', currentKw: 0.96 },
        { id: 'd-e104-a', roomId: 'r-e104', type: 'ac', ratedKw: 2.2, standbyKw: 0.05, state: 'off', currentKw: 0.05 },
        { id: 'd-e104-p', roomId: 'r-e104', type: 'projector', ratedKw: 0.4, standbyKw: 0.02, state: 'on', currentKw: 0.38, shutdownSent: false },
        { id: 'd-e104-l2', roomId: 'r-e104', type: 'light', ratedKw: 1.6, standbyKw: 0.02, state: 'on', currentKw: 1.54 },
      ],
    },
    // Normal — empty study room cleanly switched off (standby only)
    {
      id: 'r-e202',
      name: 'Pine 202',
      building: 'b-east',
      floor: 2,
      capacity: 14,
      type: 'study room',
      walkMinutes: walkEast,
      doorCount: 0,
      wifiDevices: 0,
      emptyMinutes: 25,
      stage: 'off',
      devices: [
        { id: 'd-e202-l', roomId: 'r-e202', type: 'light', ratedKw: 0.55, standbyKw: 0.01, state: 'off', currentKw: 0.01 },
        { id: 'd-e202-a', roomId: 'r-e202', type: 'ac', ratedKw: 1.6, standbyKw: 0.04, state: 'off', currentKw: 0.04 },
      ],
    },
  ]

  return rawRooms.map((room) => ({
    ...room,
    buildingName: BUILDING_NAMES[room.building],
  }))
}

function getScheduleNow(state, roomId) {
  const minsInDay = ((Math.floor(state.clockMinutes) % 1440) + 1440) % 1440
  return (
    state.schedules.find(
      (entry) =>
        entry.roomId === roomId &&
        entry.dayType === state.dayType &&
        minsInDay >= entry.start &&
        minsInDay < entry.end
    ) || null
  )
}

function getActiveStay(state, roomId) {
  const stay = state.stays[roomId]
  if (!stay) return null
  if (state.clockMinutes >= stay.startedAt + stay.minutes) {
    return null
  }
  return {
    ...stay,
    remainingMinutes: Math.max(0, Math.ceil(stay.startedAt + stay.minutes - state.clockMinutes)),
  }
}

function computeOccupancy(room) {
  const people = Math.max(0, Number(room.doorCount) || 0)
  const wifiDevices = Math.max(0, Number(room.wifiDevices) || 0)
  const wifiEstimatedPeople = Number((wifiDevices / ASSUMPTIONS.wifiDevicesPerPerson).toFixed(1))
  const diff = Math.abs(people - wifiEstimatedPeople)
  const mismatch = diff > ASSUMPTIONS.occupancyMismatchThreshold

  return {
    people,
    source: 'door counter (Wi-Fi cross-checked)',
    wifiDevices,
    wifiEstimatedPeople,
    mismatch,
  }
}

function computeStageEvaluation(state, room) {
  const activeStay = getActiveStay(state, room.id)
  const scheduleNow = getScheduleNow(state, room.id)

  // A scheduled class, an active Stay, or at least one person keeps the room in "normal"
  if (room.doorCount > 0 || activeStay || scheduleNow?.kind === 'class') {
    const actions = []
    if (activeStay) {
      actions.push(`Paused by Stay override (${activeStay.remainingMinutes} min left)`)
    } else if (scheduleNow?.kind === 'class') {
      actions.push('Paused during scheduled class')
    }
    return {
      stage: 'normal',
      minutesToNextStage: null,
      actions,
    }
  }

  const empty = Math.max(0, Number(room.emptyMinutes) || 0)
  if (empty >= ASSUMPTIONS.offMinutes) {
    const actions = ['Switch lights and AC off (simulated smart switch)']
    const projector = room.devices.find((d) => d.type === 'projector')
    if (projector) {
      if (projector.currentKw > projector.standbyKw + 0.01) {
        actions.push('Projector: send shutdown command first; wait for standby power before cutting plug')
      } else {
        actions.push('Projector: power at standby level; plug cut (simulated)')
      }
    }
    return { stage: 'off', minutesToNextStage: null, actions }
  }

  if (empty >= ASSUMPTIONS.reduceMinutes) {
    return {
      stage: 'reduced',
      minutesToNextStage: Math.ceil(ASSUMPTIONS.offMinutes - empty),
      actions: ['Reduce lights to 50% and set AC to eco mode (simulated)'],
    }
  }

  if (empty >= ASSUMPTIONS.warnMinutes) {
    return {
      stage: 'warning',
      minutesToNextStage: Math.ceil(ASSUMPTIONS.reduceMinutes - empty),
      actions: ['Show warning on Room Panel: press Stay to keep room active'],
    }
  }

  return {
    stage: 'normal',
    minutesToNextStage: Math.ceil(ASSUMPTIONS.warnMinutes - empty),
    actions: [],
  }
}

function applyDevicesForStage(room, stage) {
  // Keep planted fault rooms exhibiting their anomaly until Furkan/staff logic changes them
  if (room.plantedFault === 'ac-stuck-on' || room.plantedFault === 'plug-power-high') {
    room.stage = stage
    return
  }

  room.stage = stage
  for (const device of room.devices) {
    if (stage === 'normal' || stage === 'warning') {
      device.state = 'on'
      device.shutdownSent = false
      device.currentKw =
        device.type === 'ac'
          ? Number((device.ratedKw * 0.65).toFixed(2))
          : Number((device.ratedKw * 0.95).toFixed(2))
    } else if (stage === 'reduced') {
      if (device.type === 'projector') {
        // Projector rule: send shutdown first while cooling toward standby
        device.shutdownSent = true
        device.state = 'reduced'
        device.currentKw = Number((device.standbyKw + 0.08).toFixed(2))
      } else {
        device.state = 'reduced'
        device.currentKw = Number((device.ratedKw * 0.4).toFixed(2))
      }
    } else if (stage === 'off') {
      if (device.type === 'projector' && !device.shutdownSent && device.currentKw > device.standbyKw + 0.01) {
        // First pass: issue shutdown command instead of cutting power abruptly
        device.shutdownSent = true
        device.state = 'reduced'
        device.currentKw = device.standbyKw
      } else {
        device.state = 'off'
        device.currentKw = device.standbyKw
      }
    }
  }
}

function hydrateRoom(state, room) {
  const occupancy = computeOccupancy(room)
  const scheduleNow = getScheduleNow(state, room.id)
  const activeStay = getActiveStay(state, room.id)
  const evalResult = computeStageEvaluation(state, room)
  const totalKw = sumCurrentKw(room.devices)
  const ratedKw = sumRatedKw(room.devices)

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
      time: formatClock(state.clockMinutes),
      doorCount: room.doorCount,
      wifiDevices: room.wifiDevices,
      totalKw,
    },
    occupancy,
    stage: evalResult.stage,
    minutesToNextStage: evalResult.minutesToNextStage,
    emptyMinutes: room.emptyMinutes,
    activeStay,
    scheduleNow,
    totalKw,
    ratedKw,
  }
}

function buildFreshState() {
  const state = {
    clockMinutes: 1200, // 20:00 (exam-week evening demo start)
    running: false,
    speed: 1,
    dayType: 'exam-week',
    rooms: createInitialRooms(),
    schedules: createInitialSchedules(),
    stays: {},
    anomalies: [],
  }

  const hydrated = state.rooms.map((r) => hydrateRoom(state, r))
  const detected = detectAnomalies(hydrated, formatClock(state.clockMinutes), [])
  state.anomalies = detected.map((anom) => {
    const room = hydrated.find((r) => r.id === anom.roomId) || null
    return {
      ...anom,
      explanation: buildTemplateExplanation(anom, room),
      explanationSource: 'template',
    }
  })

  writeStorage(state)
  return state
}

function loadState() {
  const existing = readStorage()
  if (
    existing &&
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
  return {
    values: clone(ASSUMPTIONS),
    labels: clone(ASSUMPTION_LABELS),
  }
}

/**
 * Return current simulation clock and control state.
 * @returns {SimulationState}
 */
export function getSimulationState() {
  const state = loadState()
  return {
    clockMinutes: state.clockMinutes,
    time: formatClock(state.clockMinutes),
    running: state.running,
    speed: state.speed,
    dayType: state.dayType,
    allowedSpeeds: [...ASSUMPTIONS.allowedSpeeds],
  }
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
 * Speed must be one of ASSUMPTIONS.allowedSpeeds.
 * @param {{ running?: boolean, speed?: number, dayType?: 'normal' | 'exam-week' }} [options]
 * @returns {SimulationState}
 * @throws {Error} If running, speed, or dayType is invalid.
 */
export function setSimulation({ running, speed, dayType } = {}) {
  const state = loadState()

  if (running !== undefined) {
    if (typeof running !== 'boolean') {
      throw new Error('Simulation running flag must be true or false.')
    }
    state.running = running
  }

  if (speed !== undefined) {
    if (!ASSUMPTIONS.allowedSpeeds.includes(speed)) {
      throw new Error(
        `Invalid simulation speed. Allowed values: ${ASSUMPTIONS.allowedSpeeds.join(', ')}.`
      )
    }
    state.speed = speed
  }

  if (dayType !== undefined) {
    if (!ALLOWED_DAY_TYPES.includes(dayType)) {
      throw new Error(
        `Invalid day type. Allowed values: ${ALLOWED_DAY_TYPES.join(', ')}.`
      )
    }
    state.dayType = dayType
  }

  writeStorage(state)
  return getSimulationState()
}

/**
 * Advance the simulation clock forward by the given positive number of minutes.
 * The clock never goes backwards.
 * @param {number} minutes - Positive finite number of minutes to advance.
 * @returns {{ simulation: SimulationState, rooms: RoomState[], anomalies: Anomaly[] }}
 * @throws {Error} If minutes is not a positive finite number.
 */
export function advanceSimulation(minutes) {
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) {
    throw new Error('Minutes to advance must be a positive number (clock cannot go backwards).')
  }

  const state = loadState()
  state.clockMinutes += minutes

  // Expire finished Stay overrides
  for (const roomId of Object.keys(state.stays)) {
    const stay = state.stays[roomId]
    if (state.clockMinutes >= stay.startedAt + stay.minutes) {
      delete state.stays[roomId]
    }
  }

  // STUB_FOR_FURKAN: Advance empty counters and staged control
  for (const room of state.rooms) {
    const activeStay = getActiveStay(state, room.id)
    const scheduleNow = getScheduleNow(state, room.id)

    if (room.doorCount === 0 && !activeStay && scheduleNow?.kind !== 'class') {
      room.emptyMinutes += minutes
    } else if (room.doorCount > 0) {
      room.emptyMinutes = 0
    }

    const evaluation = computeStageEvaluation(state, room)
    applyDevicesForStage(room, evaluation.stage)
  }

  // Re-score anomalies with the deterministic Isolation Forest
  const hydrated = state.rooms.map((r) => hydrateRoom(state, r))
  const detected = detectAnomalies(hydrated, formatClock(state.clockMinutes), state.anomalies)
  state.anomalies = detected.map((anom) => {
    if (anom.explanation) return anom
    const room = hydrated.find((r) => r.id === anom.roomId) || null
    return {
      ...anom,
      explanation: buildTemplateExplanation(anom, room),
      explanationSource: 'template',
    }
  })

  writeStorage(state)
  return {
    simulation: getSimulationState(),
    rooms: hydrated,
    anomalies: clone(state.anomalies),
  }
}

/**
 * Reset simulation back to the deterministic seeded starting snapshot.
 * @returns {{ simulation: SimulationState, rooms: RoomState[], anomalies: Anomaly[] }}
 */
export function resetSimulation() {
  const state = buildFreshState()
  return {
    simulation: getSimulationState(),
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
  const room = requireRoom(state, roomId)
  return computeOccupancy(room)
}

/**
 * Evaluate staged control for a room: { stage, minutesToNextStage, actions }.
 * Fail-safe: on any internal error returns stage "normal" and keeps devices on.
 * @param {string} roomId
 * @returns {StageEvaluation}
 */
export function evaluateRoom(roomId) {
  try {
    const state = loadState()
    const room = requireRoom(state, roomId)
    return computeStageEvaluation(state, room)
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
  if (!ALLOWED_ROLES.includes(role)) {
    throw new Error('Role must be "student" or "staff".')
  }
  if (!ASSUMPTIONS.allowedStayMinutes.includes(minutes)) {
    throw new Error(
      `Stay duration must be one of: ${ASSUMPTIONS.allowedStayMinutes.join(', ')} minutes.`
    )
  }

  const state = loadState()
  const room = requireRoom(state, roomId)

  const stay = {
    roomId: room.id,
    startedAt: state.clockMinutes,
    minutes,
    requestedByRole: role,
  }
  state.stays[room.id] = stay
  room.emptyMinutes = 0
  applyDevicesForStage(room, 'normal')

  writeStorage(state)
  return hydrateRoom(state, room)
}

/**
 * Return currently recorded anomalies (without losing acknowledgments/explanations).
 * @returns {Anomaly[]}
 */
export function getAnomalies() {
  const state = loadState()
  return clone(state.anomalies)
}

/**
 * Run the deterministic Isolation Forest across all rooms and return flagged anomalies.
 * @returns {Anomaly[]}
 */
export function scoreAnomalies() {
  const state = loadState()
  const hydrated = state.rooms.map((r) => hydrateRoom(state, r))
  const detected = detectAnomalies(hydrated, formatClock(state.clockMinutes), state.anomalies)

  state.anomalies = detected.map((anom) => {
    if (anom.explanation) return anom
    const room = hydrated.find((r) => r.id === anom.roomId) || null
    return {
      ...anom,
      explanation: buildTemplateExplanation(anom, room),
      explanationSource: 'template',
    }
  })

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
  const anomaly = state.anomalies.find((item) => item.id === id)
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
  const anomaly = state.anomalies.find((item) => item.id === id)
  if (!anomaly) {
    throw new Error(`Unknown anomaly ID: ${id}`)
  }

  const rawRoom = state.rooms.find((r) => r.id === anomaly.roomId)
  const room = rawRoom ? hydrateRoom(state, rawRoom) : null
  const result = await generateAnomalyExplanation(anomaly, room)

  // Re-load state before saving in case the clock ticked while awaiting Ollama
  const latestState = loadState()
  const latestAnomaly = latestState.anomalies.find((item) => item.id === id)
  if (latestAnomaly) {
    latestAnomaly.explanation = result.text
    latestAnomaly.explanationSource = result.source
    writeStorage(latestState)
  }

  return result
}

/**
 * STUB_FOR_FURKAN: Find reachable, open, comfortable rooms with at least one free seat.
 * breakMinutes must be a whole number between 1 and 60.
 * Ranking: already occupied first (share rooms to save energy), then shorter walk time.
 * @param {{ breakMinutes: number, fromBuildingId?: string }} [params]
 * @returns {FinderResult[]} Ranked eligible rooms, or an empty list if none are reachable.
 * @throws {Error} If breakMinutes is not an integer in 1..60 or fromBuildingId is unknown.
 */
export function findRooms({ breakMinutes, fromBuildingId = 'b-north' } = {}) {
  if (
    typeof breakMinutes !== 'number' ||
    !Number.isInteger(breakMinutes) ||
    breakMinutes < ASSUMPTIONS.breakMinMinutes ||
    breakMinutes > ASSUMPTIONS.breakMaxMinutes
  ) {
    throw new Error(
      `Break length must be a whole number between ${ASSUMPTIONS.breakMinMinutes} and ${ASSUMPTIONS.breakMaxMinutes} minutes.`
    )
  }
  if (!BUILDING_IDS.has(fromBuildingId)) {
    throw new Error(`Unknown building ID: ${fromBuildingId}`)
  }

  const maxWalk = Math.floor(breakMinutes / 2)
  const rooms = getRooms()

  const eligible = rooms
    .map((room) => {
      const walk = Number(room.walkMinutes[fromBuildingId])
      const occupied = room.occupancy.people
      const freeSeats = room.capacity - occupied
      const isOpen = Boolean(room.scheduleNow) && room.scheduleNow.kind === 'open study'
      const isComfortable = room.stage === 'normal'
      return {
        room,
        walk,
        occupied,
        freeSeats,
        isOpen,
        isComfortable,
      }
    })
    .filter(
      (item) =>
        Number.isFinite(item.walk) &&
        item.walk <= maxWalk &&
        item.isOpen &&
        item.isComfortable &&
        item.freeSeats >= 1
    )
    .sort((a, b) => {
      // Occupied rooms first so students share rooms and fewer rooms stay on
      const aOccupied = a.occupied > 0 ? 1 : 0
      const bOccupied = b.occupied > 0 ? 1 : 0
      if (aOccupied !== bOccupied) return bOccupied - aOccupied
      if (a.occupied !== b.occupied) return b.occupied - a.occupied
      return a.walk - b.walk
    })

  return eligible.map((item) => {
    const shareNote =
      item.occupied > 0
        ? `already occupied (${item.occupied}/${item.room.capacity}) so sharing saves energy`
        : 'currently open and empty'
    return {
      roomId: item.room.id,
      name: item.room.name,
      building: item.room.building,
      buildingName: item.room.buildingName,
      floor: item.room.floor,
      type: item.room.type,
      walkMinutes: item.walk,
      occupied: item.occupied,
      capacity: item.room.capacity,
      freeSeats: item.freeSeats,
      stage: item.room.stage,
      maxWalkMinutes: maxWalk,
      reason: `${item.walk} min walk (within ${maxWalk} min limit), ${item.freeSeats} free seats, ${shareNote}`,
    }
  })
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
      `Invalid scenario. Allowed values: ${ALLOWED_DAY_TYPES.join(', ')}.`
    )
  }
  if (!BUILDING_IDS.has(fromBuildingId)) {
    throw new Error(`Unknown building ID: ${fromBuildingId}`)
  }

  const rooms = state.rooms.map((r) => hydrateRoom(state, r))
  const finderA = findRooms({ breakMinutes: 15, fromBuildingId })
  const finderB = findRooms({ breakMinutes: 5, fromBuildingId })

  return calculateImpact({
    scenario: activeScenario,
    rooms,
    fromBuildingId,
    finderA,
    finderB,
  })
}
