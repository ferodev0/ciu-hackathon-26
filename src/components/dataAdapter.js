// The ONLY file screens import data from. It isolates the return shapes of
// src/services/dataService.js, so if the service changes only this file changes.
import * as svc from '../services/dataService.js'

export const STAY_OPTIONS = [15, 30, 60, 120] // must match the service's allowed list

const fmtClock = (total) => {
  const m = ((Math.floor(total) % 1440) + 1440) % 1440
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}
const stayEnd = (s) => (s ? fmtClock(s.startedAt + s.minutes) : null)

// Every function returns { ok: true, data } or { ok: false, error } so screens
// can show errors inside the page (no browser dialogs, no thrown errors in UI).
async function wrap(fn) {
  try {
    return { ok: true, data: await fn() }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Something went wrong.' }
  }
}

const toRoom = (r) => ({
  id: r.id,
  name: r.name,
  building: r.building,
  buildingName: r.buildingName,
  floor: r.floor,
  capacity: r.capacity,
  type: r.type,
  people: r.occupancy.people,
  wifiPeople: Math.round(r.occupancy.wifiEstimatedPeople),
  source: r.occupancy.source,
  mismatch: r.occupancy.mismatch,
  stage: r.stage,
  minutesToNextStage: r.minutesToNextStage,
  stayUntil: stayEnd(r.activeStay),
  scheduleKind: r.scheduleNow?.kind ?? null,
  totalKw: r.totalKw,
  devices: r.devices.map((d) => ({ id: d.id, type: d.type, state: d.state, currentKw: d.currentKw })),
})

export const listRooms = () => wrap(() => svc.getRooms().map(toRoom))
export const listBuildings = () => svc.getBuildings() // [{ id, name }]
export const getClock = () => svc.getSimulationState() // { time, running, speed, allowedSpeeds, dayType }
export const setSim = (opts) => wrap(() => svc.setSimulation(opts))
export const tick = (minutes) => wrap(() => svc.advanceSimulation(minutes))
export const resetSim = () => wrap(() => svc.resetSimulation())
export const stay = (roomId, minutes, role) =>
  wrap(() => {
    const room = svc.requestStay({ roomId, minutes, role })
    return { until: stayEnd(room.activeStay) }
  })
export const listAlerts = (lang = 'en') => wrap(() => svc.scoreAnomalies({ lang }))
export const ack = (id, role) => wrap(() => svc.acknowledgeAnomaly({ id, role }))
export const explain = (id, lang = 'en') => wrap(() => svc.explainAnomaly(id, { lang })) // { text, source: 'local-model' | 'template' }
export const searchRooms = (breakMinutes, fromBuildingId, lang = 'en') =>
  wrap(() => svc.findRooms({ breakMinutes, fromBuildingId, lang }))
export const nextBestRoom = (breakMinutes, fromBuildingId, lang = 'en') =>
  wrap(() => svc.findNextBestRoom({ breakMinutes, fromBuildingId, lang }))
export const impact = (scenario, lang = 'en') => wrap(() => svc.getImpact({ scenario, lang })) // scenario: 'normal' | 'exam-week' (optional)
export const assumptions = () => svc.getAssumptions() // { values, labels }
