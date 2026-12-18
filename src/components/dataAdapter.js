// The ONLY file screens import data from. It isolates the return shapes of the
// data service, so when Ferhat documents the real shapes only this file changes.
//
// Right now it reads the temporary mock. When src/services/dataService.js lands:
//   1. change the import below to '../services/dataService.js'
//   2. delete src/components/_mock/
import * as svc from './_mock/mockDataService.js'

export const STAY_OPTIONS = [15, 30, 60, 120]
export const SPEED_OPTIONS = [1, 5, 15, 30]
export const BUILDINGS = ['A', 'B', 'C']

// Every function returns { ok: true, data } or { ok: false, error } so screens
// can show errors inside the page (no browser dialogs, no thrown errors in UI).
async function wrap(fn) {
  try {
    return { ok: true, data: await fn() }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Something went wrong.' }
  }
}

export const listRooms = () => wrap(() => svc.getRooms())
export const getRoom = (id) => wrap(() => svc.getRooms().find((r) => r.id === id))
export const getClock = () => svc.getSimulation() // { time, running, speed }  [shape to confirm with Ferhat]
export const setSim = (opts) => wrap(() => svc.setSimulation(opts))
export const tick = (minutes) => wrap(() => svc.advanceSimulation(minutes))
export const stay = (roomId, minutes, role) => wrap(() => svc.requestStay({ roomId, minutes, role }))
export const listAlerts = () => wrap(() => svc.scoreAnomalies())
export const ack = (id, role) => wrap(() => svc.acknowledgeAnomaly({ id, role }))
export const explain = (id) => wrap(() => svc.explainAnomaly(id)) // { text, source: 'local-model' | 'template' }
export const searchRooms = (breakMinutes, fromBuildingId) => wrap(() => svc.findRooms({ breakMinutes, fromBuildingId }))
export const impact = (scenario) => wrap(() => svc.getImpact({ scenario }))
