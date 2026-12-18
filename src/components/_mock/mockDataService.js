// TEMPORARY MOCK of src/services/dataService.js (Section 4.1 E).
// Same function names and arguments as the real service. Delete this file and
// point dataAdapter.js at the real service once Ferhat's stub/real module lands.
// All data here is fake and simulated.

export const ALLOWED_STAY = [15, 30, 60, 120]
export const ALLOWED_SPEEDS = [1, 5, 15, 30]
export const ASSUMPTIONS = {
  warnMinutes: 10,
  reduceMinutes: 15,
  offMinutes: 20,
  devicesPerPerson: 1.5,
  mismatchThreshold: 2,
  emissionFactorKgPerKwh: 0.45,
  aiServerKwhPerDay: 0.4,
  walkRule: 'One-way walk must be at most half of the break',
}

const BUILDINGS = ['A', 'B', 'C']
const WALK = { A: { A: 1, B: 4, C: 7 }, B: { A: 4, B: 1, C: 3 }, C: { A: 7, B: 3, C: 1 } }

const ROOMS = [
  { id: 'a101', name: 'A101', building: 'A', floor: 1, capacity: 40, type: 'classroom', people: 0, leavesAt: 1130, wifi: 0, kw: [0.3, 1.2, 0.35] },
  { id: 'a102', name: 'A102', building: 'A', floor: 1, capacity: 30, type: 'study room', people: 18, leavesAt: 1170, wifi: 27, kw: [0.2, 0.9, 0] },
  { id: 'a103', name: 'A103', building: 'A', floor: 1, capacity: 24, type: 'study room', people: 24, leavesAt: 9999, wifi: 36, kw: [0.15, 0.8, 0] },
  { id: 'b201', name: 'B201', building: 'B', floor: 2, capacity: 36, type: 'study room', people: 11, leavesAt: 1200, wifi: 17, kw: [0.25, 1.0, 0] },
  { id: 'b202', name: 'B202', building: 'B', floor: 2, capacity: 50, type: 'classroom', people: 0, leavesAt: 1100, wifi: 0, kw: [0.4, 1.6, 0.4] },
  { id: 'b203', name: 'B203', building: 'B', floor: 2, capacity: 28, type: 'classroom', people: 6, leavesAt: 1150, wifi: 9, kw: [0.2, 0.9, 0.3] },
  { id: 'c301', name: 'C301', building: 'C', floor: 3, capacity: 32, type: 'study room', people: 9, leavesAt: 9999, wifi: 22, kw: [0.2, 0.9, 0] },
  { id: 'c302', name: 'C302', building: 'C', floor: 3, capacity: 20, type: 'study room', people: 0, leavesAt: 1120, wifi: 0, kw: [0.15, 0.7, 0] },
]

const state = {
  clock: 1140, // 19:00, exam-week evening
  running: false,
  speed: 5,
  stays: {}, // roomId -> end minute
  acked: {},
  notes: [],
}

const fmt = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const find = (id) => ROOMS.find((r) => r.id === id)

function peopleNow(r) {
  return state.clock >= r.leavesAt ? 0 : r.people
}

function stageFor(r) {
  const stayEnd = state.stays[r.id]
  if (stayEnd && stayEnd > state.clock) return { stage: 'normal', next: null, stay: stayEnd }
  if (peopleNow(r) > 0) return { stage: 'normal', next: null }
  const empty = state.clock - r.leavesAt
  const a = ASSUMPTIONS
  if (empty < a.warnMinutes) return { stage: 'normal', next: a.warnMinutes - empty }
  if (empty < a.reduceMinutes) return { stage: 'warning', next: a.reduceMinutes - empty }
  if (empty < a.offMinutes) return { stage: 'reduced', next: a.offMinutes - empty }
  return { stage: 'off', next: null }
}

function describe(r) {
  const { stage, next, stay } = stageFor(r)
  const people = peopleNow(r)
  const factor = stage === 'off' ? 0 : stage === 'reduced' ? 0.4 : 1
  const names = ['light', 'ac', 'projector']
  const devices = r.kw
    .map((kw, i) => ({ type: names[i], ratedKw: kw }))
    .filter((d) => d.ratedKw > 0)
    .map((d) => {
      const on = people > 0 || stage !== 'off'
      const currentKw = stage === 'off' ? (d.type === 'projector' ? 0.005 : 0) : +(d.ratedKw * (people > 0 ? 1 : factor)).toFixed(2)
      return { type: d.type, state: stage === 'off' ? 'off' : stage === 'reduced' ? 'reduced' : 'on', currentKw: on ? currentKw : 0 }
    })
  const wifiPeople = Math.round(r.wifi / ASSUMPTIONS.devicesPerPerson)
  const mismatch = Math.abs(wifiPeople - people) > ASSUMPTIONS.mismatchThreshold
  // planted anomaly 3: c301 door counter and Wi-Fi disagree
  return {
    id: r.id, name: r.name, building: r.building, floor: r.floor, capacity: r.capacity, type: r.type,
    people, wifiPeople, source: 'door counter', mismatch: r.id === 'c301' ? true : mismatch,
    stage, minutesToNextStage: next, stayUntil: stay ? fmt(stay) : null,
    totalKw: +devices.reduce((s, d) => s + d.currentKw, 0).toFixed(2), devices,
    open: true,
  }
}

export function getSimulation() {
  return { clock: state.clock, time: fmt(state.clock), running: state.running, speed: state.speed }
}
export function setSimulation({ running, speed }) {
  if (speed !== undefined && !ALLOWED_SPEEDS.includes(speed)) throw new Error('Speed must be 1, 5, 15 or 30.')
  if (running !== undefined) state.running = !!running
  if (speed !== undefined) state.speed = speed
  return getSimulation()
}
export function advanceSimulation(minutes) {
  if (!Number.isFinite(minutes) || minutes < 0) throw new Error('Minutes must be zero or more.')
  state.clock += minutes
  return getSimulation()
}
export function getRooms() { return ROOMS.map(describe) }
export function getOccupancyEstimate(roomId) {
  const r = find(roomId)
  if (!r) throw new Error('Unknown room.')
  const d = describe(r)
  return { people: d.people, source: d.source, mismatch: d.mismatch }
}
export function evaluateRoom(roomId) {
  const r = find(roomId)
  if (!r) return { stage: 'normal', minutesToNextStage: null, actions: [] }
  const d = describe(r)
  return { stage: d.stage, minutesToNextStage: d.minutesToNextStage, actions: [] }
}
export function requestStay({ roomId, minutes, role }) {
  if (!['student', 'staff'].includes(role)) throw new Error('Role not allowed.')
  if (!find(roomId)) throw new Error('Unknown room.')
  if (!ALLOWED_STAY.includes(minutes)) throw new Error('Stay must be 15, 30, 60 or 120 minutes.')
  state.stays[roomId] = state.clock + minutes
  return { roomId, until: fmt(state.stays[roomId]) }
}

const ANOMALIES = [
  { id: 'an1', roomId: 'b202', time: '18:42', score: 0.78, topFeatures: ['ac power', 'door count'], text: 'Air conditioning in B202 draws 1.6 kW while the door counter shows nobody inside. It may have been left on after class.' },
  { id: 'an2', roomId: 'c302', time: '18:55', score: 0.71, topFeatures: ['plug power', 'door count'], text: 'The plug in C302 uses much more power than usual for an empty room. A device may have been left running.' },
  { id: 'an3', roomId: 'c301', time: '19:05', score: 0.66, topFeatures: ['wifi devices', 'door count'], text: 'In C301 the Wi-Fi device count suggests far more people than the door counter shows. One of the two counters may be faulty.' },
]
export function scoreAnomalies() {
  return ANOMALIES.map((a) => ({
    id: a.id, roomId: a.roomId, roomName: find(a.roomId).name, time: a.time, score: a.score,
    topFeatures: a.topFeatures, status: state.acked[a.id] ? 'acknowledged' : 'open', notified: true,
  }))
}
export function acknowledgeAnomaly({ id, role }) {
  if (role !== 'staff') throw new Error('Only staff can acknowledge alerts.')
  if (!ANOMALIES.find((a) => a.id === id)) throw new Error('Unknown alert.')
  state.acked[id] = true
  return { id, status: 'acknowledged' }
}
export async function explainAnomaly(id) {
  const a = ANOMALIES.find((x) => x.id === id)
  if (!a) throw new Error('Unknown alert.')
  await new Promise((r) => setTimeout(r, 300))
  return { text: a.text, source: 'template' } // mock never calls the local model
}

export function findRooms({ breakMinutes, fromBuildingId = 'A' }) {
  if (!Number.isInteger(breakMinutes) || breakMinutes < 1 || breakMinutes > 60) throw new Error('Break must be a whole number from 1 to 60.')
  if (!BUILDINGS.includes(fromBuildingId)) throw new Error('Unknown building.')
  const maxWalk = Math.floor(breakMinutes / 2)
  return getRooms()
    .map((r) => ({ ...r, walk: WALK[fromBuildingId][r.building], free: r.capacity - r.people }))
    .filter((r) => r.open && r.stage === 'normal' && r.free > 0 && r.walk <= maxWalk)
    .sort((a, b) => (b.people > 0) - (a.people > 0) || a.walk - b.walk)
    .map((r) => ({
      roomId: r.id, name: r.name, building: r.building, walkMinutes: r.walk, freeSeats: r.free, occupied: r.people > 0,
      reason: `${r.walk} min walk (limit ${maxWalk}), ${r.free} free seats, comfortable now${r.people > 0 ? ', already in use so fewer rooms stay on' : ''}.`,
    }))
}

export function getImpact({ scenario = 'A' }) {
  const withKwh = 96.4
  const withoutKwh = 142.0
  const net = +(withoutKwh - withKwh - ASSUMPTIONS.aiServerKwhPerDay).toFixed(1)
  const student = scenario === 'B' ? { without: 6, with: 2, break: 5 } : { without: 11, with: 4, break: 15 }
  return {
    scenario,
    kwh: { without: withoutKwh, with: withKwh, saved: net },
    co2eKg: +(net * ASSUMPTIONS.emissionFactorKgPerKwh).toFixed(1),
    studentMinutes: student,
    assumptions: ASSUMPTIONS,
  }
}
