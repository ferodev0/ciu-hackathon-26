// Deterministic simulated campus seed data for Campus Energy Guard.
// Fictional buildings and rooms only; zero personal data.
// Aligned with src/services/config.js, anomalyService.js, impactService.js, and UI screens.

import { DEFAULT_SEED } from './config.js'

/**
 * Deterministic PRNG (Mulberry32) so simulations and Isolation Forest
 * training data repeat identically for the same seed.
 */
export function createSeededRandom(seed = DEFAULT_SEED) {
  let state = seed >>> 0
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function timeStringToMinutes(timeValue) {
  if (typeof timeValue === 'number' && Number.isFinite(timeValue)) {
    return timeValue
  }
  const [hours, minutes] = String(timeValue).split(':').map(Number)
  return hours * 60 + minutes
}

export function formatClock(totalMinutes) {
  const normalized = ((Math.floor(totalMinutes) % 1440) + 1440) % 1440
  const hours = String(Math.floor(normalized / 60)).padStart(2, '0')
  const minutes = String(normalized % 60).padStart(2, '0')
  return `${hours}:${minutes}`
}

export const minutesToTimeString = formatClock

export const BUILDINGS = Object.freeze([
  { id: 'b-north', name: 'North Hall' },
  { id: 'b-central', name: 'Central Atrium' },
  { id: 'b-east', name: 'East Annex' },
])

export const BUILDING_IDS = Object.freeze(BUILDINGS.map((b) => b.id))

export const BUILDING_NAMES = Object.freeze(
  Object.fromEntries(BUILDINGS.map((b) => [b.id, b.name])),
)

export function getBuildingName(buildingId) {
  return BUILDING_NAMES[buildingId] ?? buildingId
}

const WALK_NORTH = Object.freeze({ 'b-north': 1, 'b-central': 3, 'b-east': 7 })
const WALK_CENTRAL = Object.freeze({ 'b-north': 3, 'b-central': 1, 'b-east': 4 })
const WALK_EAST = Object.freeze({ 'b-north': 7, 'b-central': 4, 'b-east': 1 })

// Metadata documenting the three planted anomalies (verified by Ferhat's Isolation Forest).
export const PLANTED_ANOMALIES = Object.freeze([
  {
    id: 'planted-ac-empty',
    roomId: 'r-n208',
    fault: 'ac-stuck-on',
    description: 'Air conditioning draws 2.38 kW in an empty classroom after class ended.',
  },
  {
    id: 'planted-plug-power-high',
    roomId: 'r-e104',
    fault: 'plug-power-high',
    description: 'Smart plug power remains high (2.93 kW) while the door counter shows 0 people.',
  },
  {
    id: 'planted-sensor-mismatch',
    roomId: 'r-c201',
    fault: 'sensor-mismatch',
    description: 'Door counter reports 1 person while 14 anonymous Wi-Fi devices suggest ~9.3 people.',
  },
])

/**
 * Creates the 8 fictional seeded rooms (2 to 4 devices each) across 3 fictional buildings.
 * - r-n101 starts at 8 min empty (2 min away from warning) with a projector for live staged control demo.
 * - r-n204 & r-c102 are occupied open study rooms with free seats (Scenarios A and B).
 * - r-c305 is FULL (12/12) and must never appear in Student Finder.
 * - r-n208, r-e104, and r-c201 carry the 3 planted anomalies.
 * - r-e202 is a cleanly powered-off empty room (baseline normal empty room).
 */
export function createInitialRooms() {
  const rawRooms = [
    {
      id: 'r-n101',
      name: 'Cedar 101',
      building: 'b-north',
      floor: 1,
      capacity: 32,
      type: 'classroom',
      walkMinutes: { ...WALK_NORTH },
      doorCount: 0,
      wifiDevices: 0,
      emptyMinutes: 8,
      stage: 'normal',
      plantedFault: null,
      devices: [
        { id: 'd-n101-l', roomId: 'r-n101', type: 'light', name: 'Classroom Lights', ratedKw: 0.9, standbyKw: 0.02, state: 'on', currentKw: 0.86, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
        { id: 'd-n101-a', roomId: 'r-n101', type: 'ac', name: 'Split AC Unit', ratedKw: 2.2, standbyKw: 0.05, state: 'on', currentKw: 1.43, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
        { id: 'd-n101-p', roomId: 'r-n101', type: 'projector', name: 'Ceiling Projector', ratedKw: 0.35, standbyKw: 0.02, state: 'on', currentKw: 0.33, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
      ],
    },
    {
      id: 'r-n204',
      name: 'Cedar 204',
      building: 'b-north',
      floor: 2,
      capacity: 18,
      type: 'study room',
      walkMinutes: { ...WALK_NORTH },
      doorCount: 5,
      wifiDevices: 8,
      emptyMinutes: 0,
      stage: 'normal',
      plantedFault: null,
      devices: [
        { id: 'd-n204-l', roomId: 'r-n204', type: 'light', name: 'Study Lights', ratedKw: 0.6, standbyKw: 0.01, state: 'on', currentKw: 0.57, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
        { id: 'd-n204-a', roomId: 'r-n204', type: 'ac', name: 'Study AC', ratedKw: 1.8, standbyKw: 0.04, state: 'on', currentKw: 1.17, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
      ],
    },
    {
      // PLANTED ANOMALY 1: AC stuck ON in an empty classroom
      id: 'r-n208',
      name: 'Cedar 208',
      building: 'b-north',
      floor: 2,
      capacity: 24,
      type: 'classroom',
      walkMinutes: { ...WALK_NORTH },
      doorCount: 0,
      wifiDevices: 1,
      emptyMinutes: 35,
      stage: 'off',
      plantedFault: 'ac-stuck-on',
      devices: [
        { id: 'd-n208-l', roomId: 'r-n208', type: 'light', name: 'Classroom Lights', ratedKw: 0.8, standbyKw: 0.02, state: 'off', currentKw: 0.02, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: true },
        { id: 'd-n208-a', roomId: 'r-n208', type: 'ac', name: 'HVAC Unit', ratedKw: 2.4, standbyKw: 0.05, state: 'on', currentKw: 2.38, fault: 'ac-stuck-on', shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
        { id: 'd-n208-p', roomId: 'r-n208', type: 'projector', name: 'Lecture Projector', ratedKw: 0.35, standbyKw: 0.02, state: 'off', currentKw: 0.02, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: true },
      ],
    },
    {
      id: 'r-c102',
      name: 'Olive 102',
      building: 'b-central',
      floor: 1,
      capacity: 16,
      type: 'study room',
      walkMinutes: { ...WALK_CENTRAL },
      doorCount: 10,
      wifiDevices: 15,
      emptyMinutes: 0,
      stage: 'normal',
      plantedFault: null,
      devices: [
        { id: 'd-c102-l', roomId: 'r-c102', type: 'light', name: 'Study Hall Lights', ratedKw: 0.55, standbyKw: 0.01, state: 'on', currentKw: 0.52, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
        { id: 'd-c102-a', roomId: 'r-c102', type: 'ac', name: 'Study Hall AC', ratedKw: 1.8, standbyKw: 0.04, state: 'on', currentKw: 1.17, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
      ],
    },
    {
      // PLANTED ANOMALY 3: Door counter and anonymous Wi-Fi count disagree strongly (1 vs 14 devices ~ 9.3 people)
      id: 'r-c201',
      name: 'Olive 201',
      building: 'b-central',
      floor: 2,
      capacity: 40,
      type: 'classroom',
      walkMinutes: { ...WALK_CENTRAL },
      doorCount: 1,
      wifiDevices: 14,
      emptyMinutes: 0,
      stage: 'normal',
      plantedFault: 'sensor-mismatch',
      devices: [
        { id: 'd-c201-l', roomId: 'r-c201', type: 'light', name: 'Main Lights', ratedKw: 1.2, standbyKw: 0.02, state: 'on', currentKw: 1.14, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
        { id: 'd-c201-a', roomId: 'r-c201', type: 'ac', name: 'Lecture AC', ratedKw: 2.8, standbyKw: 0.06, state: 'on', currentKw: 1.82, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
        { id: 'd-c201-p', roomId: 'r-c201', type: 'projector', name: 'Lecture Projector', ratedKw: 0.4, standbyKw: 0.02, state: 'off', currentKw: 0.02, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: true },
        { id: 'd-c201-l2', roomId: 'r-c201', type: 'light', name: 'Board Task Lights', ratedKw: 0.6, standbyKw: 0.01, state: 'on', currentKw: 0.57, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
      ],
    },
    {
      // FULL study room (12/12) — must never appear in Student Finder
      id: 'r-c305',
      name: 'Olive 305',
      building: 'b-central',
      floor: 3,
      capacity: 12,
      type: 'study room',
      walkMinutes: { ...WALK_CENTRAL },
      doorCount: 12,
      wifiDevices: 18,
      emptyMinutes: 0,
      stage: 'normal',
      plantedFault: null,
      devices: [
        { id: 'd-c305-l', roomId: 'r-c305', type: 'light', name: 'Quiet Study Lights', ratedKw: 0.5, standbyKw: 0.01, state: 'on', currentKw: 0.48, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
        { id: 'd-c305-a', roomId: 'r-c305', type: 'ac', name: 'Quiet Study AC', ratedKw: 1.6, standbyKw: 0.04, state: 'on', currentKw: 1.04, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
      ],
    },
    {
      // PLANTED ANOMALY 2: High plug power while door counter says empty
      id: 'r-e104',
      name: 'Pine 104',
      building: 'b-east',
      floor: 1,
      capacity: 28,
      type: 'classroom',
      walkMinutes: { ...WALK_EAST },
      doorCount: 0,
      wifiDevices: 0,
      emptyMinutes: 40,
      stage: 'off',
      plantedFault: 'plug-power-high',
      devices: [
        { id: 'd-e104-l', roomId: 'r-e104', type: 'light', name: 'Main Lights', ratedKw: 1.0, standbyKw: 0.02, state: 'on', currentKw: 0.96, fault: 'plug-power-high', shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
        { id: 'd-e104-a', roomId: 'r-e104', type: 'ac', name: 'Classroom AC', ratedKw: 2.2, standbyKw: 0.05, state: 'off', currentKw: 0.05, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: true },
        { id: 'd-e104-p', roomId: 'r-e104', type: 'projector', name: 'Classroom Projector', ratedKw: 0.4, standbyKw: 0.02, state: 'on', currentKw: 0.38, fault: 'plug-power-high', shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
        { id: 'd-e104-l2', roomId: 'r-e104', type: 'light', name: 'Bench Smart Plugs', ratedKw: 1.6, standbyKw: 0.02, state: 'on', currentKw: 1.54, fault: 'plug-power-high', shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
      ],
    },
    {
      // Normal empty study room cleanly switched off (standby only)
      id: 'r-e202',
      name: 'Pine 202',
      building: 'b-east',
      floor: 2,
      capacity: 14,
      type: 'study room',
      walkMinutes: { ...WALK_EAST },
      doorCount: 0,
      wifiDevices: 0,
      emptyMinutes: 25,
      stage: 'off',
      plantedFault: null,
      devices: [
        { id: 'd-e202-l', roomId: 'r-e202', type: 'light', name: 'Reading Lights', ratedKw: 0.55, standbyKw: 0.01, state: 'off', currentKw: 0.01, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: true },
        { id: 'd-e202-a', roomId: 'r-e202', type: 'ac', name: 'Reading AC', ratedKw: 1.6, standbyKw: 0.04, state: 'off', currentKw: 0.04, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: true },
      ],
    },
  ]

  return rawRooms.map((room) => ({
    ...room,
    buildingName: getBuildingName(room.building),
  }))
}

export const SEED_ROOMS = Object.freeze(createInitialRooms())
export const ROOM_IDS = Object.freeze(SEED_ROOMS.map((r) => r.id))

/**
 * Creates schedules for both normal day and exam-week night modes.
 * Times are minutes from midnight (matching dataService.js).
 */
export function createInitialSchedules() {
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

export const SEED_SCHEDULES = Object.freeze(createInitialSchedules())

/**
 * Generates deterministic normal-behavior readings for training or validating
 * the Isolation Forest on healthy campus rooms.
 */
export function generateNormalTrainingReadings(seed = DEFAULT_SEED, count = 240) {
  const rand = createSeededRandom(seed)
  const samples = []

  for (let i = 0; i < count; i += 1) {
    const room = SEED_ROOMS[i % SEED_ROOMS.length]
    const isEmpty = rand() < 0.35
    const doorCount = isEmpty
      ? 0
      : Math.max(1, Math.min(room.capacity, Math.round(2 + rand() * (room.capacity - 3))))

    const wifiNoise = isEmpty ? Math.round(rand()) : Math.round((rand() - 0.5) * 2)
    const wifiDevices = Math.max(0, Math.round(doorCount * 1.5) + wifiNoise)

    let acKw
    let totalKw
    if (isEmpty) {
      const isOff = rand() < 0.8
      acKw = isOff ? Number((rand() * 0.05).toFixed(3)) : Number((0.4 + rand() * 0.3).toFixed(3))
      totalKw = isOff
        ? Number((acKw + rand() * 0.04).toFixed(3))
        : Number((acKw + 0.15 + rand() * 0.15).toFixed(3))
    } else {
      acKw = Number((1.1 + rand() * 0.6).toFixed(3))
      totalKw = Number((acKw + 0.45 + rand() * 0.5).toFixed(3))
    }

    const wifiEstimatedPeople = Number((wifiDevices / 1.5).toFixed(1))
    const occupancyDiff = Number(Math.abs(doorCount - wifiEstimatedPeople).toFixed(1))
    const timeMinutes = 1080 + (i % 360)

    samples.push({
      roomId: room.id,
      time: formatClock(timeMinutes),
      timeMinutes,
      doorCount,
      wifiDevices,
      wifiEstimatedPeople,
      occupancyDiff,
      acKw,
      totalKw,
      isEmpty: doorCount === 0,
      simulated: true,
    })
  }

  return samples
}
