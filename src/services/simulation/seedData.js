// Deterministic simulated campus seed data for Campus Energy Guard.
// Fictional buildings and rooms only; zero personal data.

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

export function timeStringToMinutes(timeStr) {
  const [hours, minutes] = timeStr.split(':').map(Number)
  return hours * 60 + minutes
}

export function minutesToTimeString(totalMinutes) {
  const normalized = ((Math.floor(totalMinutes) % 1440) + 1440) % 1440
  const hours = String(Math.floor(normalized / 60)).padStart(2, '0')
  const minutes = String(normalized % 60).padStart(2, '0')
  return `${hours}:${minutes}`
}

export const BUILDINGS = Object.freeze([
  { id: 'bld-north', name: 'North Academic Hall' },
  { id: 'bld-central', name: 'Central Study Commons' },
  { id: 'bld-east', name: 'East Innovation Wing' },
])

export const BUILDING_IDS = Object.freeze(BUILDINGS.map((b) => b.id))

export function getBuildingName(buildingId) {
  const found = BUILDINGS.find((b) => b.id === buildingId)
  return found ? found.name : buildingId
}

// 8 fictional rooms across 3 fictional buildings.
// Walk times are chosen so Scenario A (15-min break -> <=7 min) and
// Scenario B (5-min break -> <=2 min) produce clearly distinct results.
export const SEED_ROOMS = Object.freeze([
  {
    id: 'room-n101',
    name: 'North 101',
    building: 'bld-north',
    floor: 1,
    capacity: 24,
    type: 'study room',
    walkMinutes: { 'bld-north': 1, 'bld-central': 5, 'bld-east': 8 },
  },
  {
    id: 'room-n204',
    name: 'North 204',
    building: 'bld-north',
    floor: 2,
    capacity: 28,
    type: 'classroom',
    walkMinutes: { 'bld-north': 2, 'bld-central': 6, 'bld-east': 9 },
  },
  {
    id: 'room-c102',
    name: 'Commons 102',
    building: 'bld-central',
    floor: 1,
    capacity: 30,
    type: 'study room',
    walkMinutes: { 'bld-north': 5, 'bld-central': 1, 'bld-east': 4 },
  },
  {
    id: 'room-c201',
    name: 'Commons 201',
    building: 'bld-central',
    floor: 2,
    capacity: 32,
    type: 'classroom',
    walkMinutes: { 'bld-north': 6, 'bld-central': 2, 'bld-east': 5 },
  },
  {
    id: 'room-c305',
    name: 'Commons 305',
    building: 'bld-central',
    floor: 3,
    capacity: 20,
    type: 'study room',
    walkMinutes: { 'bld-north': 7, 'bld-central': 3, 'bld-east': 6 },
  },
  {
    id: 'room-e101',
    name: 'East 101',
    building: 'bld-east',
    floor: 1,
    capacity: 26,
    type: 'study room',
    walkMinutes: { 'bld-north': 8, 'bld-central': 4, 'bld-east': 1 },
  },
  {
    id: 'room-e202',
    name: 'East 202',
    building: 'bld-east',
    floor: 2,
    capacity: 20,
    type: 'study room',
    walkMinutes: { 'bld-north': 9, 'bld-central': 5, 'bld-east': 2 },
  },
  {
    id: 'room-e304',
    name: 'East 304',
    building: 'bld-east',
    floor: 3,
    capacity: 30,
    type: 'classroom',
    walkMinutes: { 'bld-north': 10, 'bld-central': 6, 'bld-east': 3 },
  },
])

export const ROOM_IDS = Object.freeze(SEED_ROOMS.map((r) => r.id))

// 2 to 4 simulated devices per room.
export function createSeedDevices() {
  return [
    // room-n101 (study room, 2 devices)
    { id: 'dev-n101-light', roomId: 'room-n101', type: 'light', name: 'LED Ceiling Lights', ratedKw: 0.42, standbyKw: 0.01, state: 'on', currentKw: 0.42, fault: null, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
    { id: 'dev-n101-ac', roomId: 'room-n101', type: 'ac', name: 'Split AC Unit', ratedKw: 1.9, standbyKw: 0.05, state: 'on', currentKw: 1.9, fault: null, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },

    // room-n204 (classroom, 3 devices) — PLANTED ANOMALY #1: AC stuck ON in an empty room
    { id: 'dev-n204-light', roomId: 'room-n204', type: 'light', name: 'Classroom Lights', ratedKw: 0.5, standbyKw: 0.01, state: 'off', currentKw: 0, fault: null, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: true },
    { id: 'dev-n204-ac', roomId: 'room-n204', type: 'ac', name: 'HVAC Unit', ratedKw: 2.45, standbyKw: 0.05, state: 'on', currentKw: 2.45, fault: 'stuck-on-empty-ac', shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
    { id: 'dev-n204-proj', roomId: 'room-n204', type: 'projector', name: 'Ceiling Projector', ratedKw: 0.35, standbyKw: 0.02, state: 'off', currentKw: 0, fault: null, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: true },

    // room-c102 (study room, 3 devices)
    { id: 'dev-c102-light', roomId: 'room-c102', type: 'light', name: 'Study Hall Lights', ratedKw: 0.55, standbyKw: 0.01, state: 'on', currentKw: 0.55, fault: null, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
    { id: 'dev-c102-ac', roomId: 'room-c102', type: 'ac', name: 'Climate Control AC', ratedKw: 2.1, standbyKw: 0.05, state: 'on', currentKw: 2.1, fault: null, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
    { id: 'dev-c102-light2', roomId: 'room-c102', type: 'light', name: 'Desk Task Lamps', ratedKw: 0.25, standbyKw: 0.01, state: 'on', currentKw: 0.25, fault: null, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },

    // room-c201 (classroom, 3 devices) — has a scheduled class in demo window
    { id: 'dev-c201-light', roomId: 'room-c201', type: 'light', name: 'Lecture Lights', ratedKw: 0.5, standbyKw: 0.01, state: 'on', currentKw: 0.5, fault: null, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
    { id: 'dev-c201-ac', roomId: 'room-c201', type: 'ac', name: 'Lecture AC', ratedKw: 2.2, standbyKw: 0.05, state: 'on', currentKw: 2.2, fault: null, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
    { id: 'dev-c201-proj', roomId: 'room-c201', type: 'projector', name: 'Lecture Projector', ratedKw: 0.36, standbyKw: 0.02, state: 'on', currentKw: 0.36, fault: null, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },

    // room-c305 (study room, 3 devices including projector) — empties right away to showcase staged control + projector cooldown
    { id: 'dev-c305-light', roomId: 'room-c305', type: 'light', name: 'Group Study Lights', ratedKw: 0.45, standbyKw: 0.01, state: 'on', currentKw: 0.45, fault: null, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
    { id: 'dev-c305-ac', roomId: 'room-c305', type: 'ac', name: 'Group Study AC', ratedKw: 1.85, standbyKw: 0.05, state: 'on', currentKw: 1.85, fault: null, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
    { id: 'dev-c305-proj', roomId: 'room-c305', type: 'projector', name: 'Presentation Projector', ratedKw: 0.34, standbyKw: 0.02, state: 'on', currentKw: 0.34, fault: null, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },

    // room-e101 (study room, 2 devices) — PLANTED ANOMALY #3: Door counter vs Wi-Fi count strong mismatch
    { id: 'dev-e101-light', roomId: 'room-e101', type: 'light', name: 'Quiet Wing Lights', ratedKw: 0.46, standbyKw: 0.01, state: 'on', currentKw: 0.46, fault: null, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
    { id: 'dev-e101-ac', roomId: 'room-e101', type: 'ac', name: 'Quiet Wing AC', ratedKw: 1.95, standbyKw: 0.05, state: 'on', currentKw: 1.95, fault: null, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },

    // room-e202 (study room, 2 devices) — FULL capacity room (must never appear in Student Finder)
    { id: 'dev-e202-light', roomId: 'room-e202', type: 'light', name: 'Reading Room Lights', ratedKw: 0.4, standbyKw: 0.01, state: 'on', currentKw: 0.4, fault: null, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
    { id: 'dev-e202-ac', roomId: 'room-e202', type: 'ac', name: 'Reading Room AC', ratedKw: 1.8, standbyKw: 0.05, state: 'on', currentKw: 1.8, fault: null, shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },

    // room-e304 (classroom, 4 devices) — PLANTED ANOMALY #2: High plug power while door counter says empty
    { id: 'dev-e304-light', roomId: 'room-e304', type: 'light', name: 'Lab Classroom Lights', ratedKw: 0.6, standbyKw: 0.01, state: 'on', currentKw: 0.6, fault: 'stuck-high-plug-load', shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
    { id: 'dev-e304-ac', roomId: 'room-e304', type: 'ac', name: 'Lab Classroom AC', ratedKw: 2.5, standbyKw: 0.05, state: 'on', currentKw: 2.5, fault: 'stuck-high-plug-load', shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
    { id: 'dev-e304-proj', roomId: 'room-e304', type: 'projector', name: 'Dual Lamp Projector', ratedKw: 0.45, standbyKw: 0.02, state: 'on', currentKw: 0.45, fault: 'stuck-high-plug-load', shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
    { id: 'dev-e304-light2', roomId: 'room-e304', type: 'light', name: 'Board Spotlights', ratedKw: 0.25, standbyKw: 0.01, state: 'on', currentKw: 0.25, fault: 'stuck-high-plug-load', shutdownSentAt: null, cooldownRemainingMinutes: 0, plugCut: false },
  ]
}

// Schedules for both normal day and exam-week night modes.
export const SEED_SCHEDULES = Object.freeze([
  // Exam-week evening/night schedule (default demo starts at 19:00)
  { roomId: 'room-n101', dayType: 'exam-week', start: '18:00', end: '23:59', kind: 'open-study' },
  { roomId: 'room-n204', dayType: 'exam-week', start: '17:00', end: '18:30', kind: 'class' },
  { roomId: 'room-c102', dayType: 'exam-week', start: '18:00', end: '23:59', kind: 'open-study' },
  { roomId: 'room-c201', dayType: 'exam-week', start: '18:30', end: '20:30', kind: 'class' },
  { roomId: 'room-c201', dayType: 'exam-week', start: '20:30', end: '23:30', kind: 'open-study' },
  { roomId: 'room-c305', dayType: 'exam-week', start: '18:00', end: '23:59', kind: 'open-study' },
  { roomId: 'room-e101', dayType: 'exam-week', start: '18:00', end: '23:59', kind: 'open-study' },
  { roomId: 'room-e202', dayType: 'exam-week', start: '18:00', end: '23:59', kind: 'open-study' },
  { roomId: 'room-e304', dayType: 'exam-week', start: '16:30', end: '18:30', kind: 'class' },

  // Normal daytime schedule (starts at 10:00)
  { roomId: 'room-n101', dayType: 'normal', start: '08:30', end: '18:00', kind: 'open-study' },
  { roomId: 'room-n204', dayType: 'normal', start: '09:00', end: '10:30', kind: 'class' },
  { roomId: 'room-n204', dayType: 'normal', start: '13:00', end: '15:00', kind: 'class' },
  { roomId: 'room-c102', dayType: 'normal', start: '08:30', end: '18:00', kind: 'open-study' },
  { roomId: 'room-c201', dayType: 'normal', start: '09:30', end: '11:30', kind: 'class' },
  { roomId: 'room-c201', dayType: 'normal', start: '12:00', end: '17:00', kind: 'open-study' },
  { roomId: 'room-c305', dayType: 'normal', start: '08:30', end: '18:00', kind: 'open-study' },
  { roomId: 'room-e101', dayType: 'normal', start: '08:30', end: '18:00', kind: 'open-study' },
  { roomId: 'room-e202', dayType: 'normal', start: '08:30', end: '18:00', kind: 'open-study' },
  { roomId: 'room-e304', dayType: 'normal', start: '09:00', end: '09:45', kind: 'class' },
])

// Metadata documenting the three planted anomalies (for testing, verification, and Ferhat's anomaly module).
export const PLANTED_ANOMALIES = Object.freeze([
  {
    id: 'planted-ac-empty',
    roomId: 'room-n204',
    kind: 'ac-on-empty-room',
    description: 'Air conditioning is drawing 2.45 kW in an empty classroom after class ended.',
  },
  {
    id: 'planted-high-plug-empty',
    roomId: 'room-e304',
    kind: 'high-plug-power-empty-room',
    description: 'Smart plug total load is 3.80 kW even though the door counter shows 0 people.',
  },
  {
    id: 'planted-occupancy-mismatch',
    roomId: 'room-e101',
    kind: 'door-wifi-mismatch',
    description: 'Door counter reports 1 person while 24 anonymous Wi-Fi devices suggest ~16 people.',
  },
])

// Initial room occupancy profiles for the start of the simulation.
export const INITIAL_ROOM_PROFILES = Object.freeze({
  'room-n101': { doorCount: 10, wifiDevices: 15, emptyMinutes: 0 },
  'room-n204': { doorCount: 0, wifiDevices: 0, emptyMinutes: 25 }, // Anomaly 1: AC stuck on in empty room
  'room-c102': { doorCount: 14, wifiDevices: 21, emptyMinutes: 0 },
  'room-c201': { doorCount: 18, wifiDevices: 27, emptyMinutes: 0 }, // Active scheduled class
  'room-c305': { doorCount: 0, wifiDevices: 0, emptyMinutes: 0 }, // Empty room ready to step through warn -> reduce -> off
  'room-e101': { doorCount: 1, wifiDevices: 24, emptyMinutes: 0 }, // Anomaly 3: strong door vs Wi-Fi disagreement
  'room-e202': { doorCount: 20, wifiDevices: 30, emptyMinutes: 0 }, // Full room (20/20)
  'room-e304': { doorCount: 0, wifiDevices: 1, emptyMinutes: 30 }, // Anomaly 2: high plug power while empty
})

/**
 * Generates deterministic normal-behavior readings for training Ferhat's Isolation Forest.
 * Every sample represents a healthy, non-anomalous room (occupied with proportional power,
 * or empty with low/zero power, and door/Wi-Fi counts agreeing within 1-2 people).
 */
export function generateNormalTrainingReadings(seed = DEFAULT_SEED, count = 240) {
  const rand = createSeededRandom(seed)
  const samples = []

  for (let i = 0; i < count; i += 1) {
    const room = SEED_ROOMS[i % SEED_ROOMS.length]
    const isEmpty = rand() < 0.35
    const doorCount = isEmpty
      ? 0
      : Math.max(1, Math.min(room.capacity, Math.round(2 + rand() * (room.capacity - 4))))

    // Normal Wi-Fi devices follow ~1.5 devices/person with tiny realistic jitter (always within <= 1.5 people)
    const wifiNoise = isEmpty ? Math.round(rand()) : Math.round((rand() - 0.5) * 2)
    const wifiDevices = Math.max(0, Math.round(doorCount * 1.5) + wifiNoise)

    // Normal power matches occupancy state
    let totalKw
    let acKw
    if (isEmpty) {
      // Empty healthy rooms are either off (0-0.08 kW standby) or recently reduced (<= 0.9 kW briefly)
      const isOff = rand() < 0.8
      acKw = isOff ? Number((rand() * 0.05).toFixed(3)) : Number((0.4 + rand() * 0.3).toFixed(3))
      totalKw = isOff
        ? Number((acKw + rand() * 0.04).toFixed(3))
        : Number((acKw + 0.15 + rand() * 0.15).toFixed(3))
    } else {
      acKw = Number((1.6 + rand() * 0.6).toFixed(3))
      totalKw = Number((acKw + 0.4 + rand() * 0.45).toFixed(3))
    }

    const wifiEstimatedPeople = Number((wifiDevices / 1.5).toFixed(2))
    const occupancyDiff = Number(Math.abs(doorCount - wifiEstimatedPeople).toFixed(2))
    const timeMinutes = 1080 + (i % 300) // 18:00 - 23:00

    samples.push({
      roomId: room.id,
      time: minutesToTimeString(timeMinutes),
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
