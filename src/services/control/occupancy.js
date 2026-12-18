// Occupancy estimation from door counter with simple anonymous Wi-Fi cross-check.
// No personal data or MAC addresses are collected.
// A mismatch is an anomaly feature only and never causes a switch-off by itself.

import { OCCUPANCY_CONFIG } from '../simulation/config.js'

/**
 * Estimates room occupancy from a door counter reading and cross-checks
 * it against the anonymous Wi-Fi device count (wifiDevices / devicesPerPerson).
 */
export function estimateOccupancy(readingOrRoom, config = OCCUPANCY_CONFIG) {
  if (!readingOrRoom || typeof readingOrRoom !== 'object') {
    throw new Error('Invalid reading provided for occupancy estimation.')
  }

  const doorCount = Math.max(0, Math.round(Number(readingOrRoom.doorCount ?? 0)))
  const wifiDevices = Math.max(0, Math.round(Number(readingOrRoom.wifiDevices ?? 0)))

  if (!Number.isFinite(doorCount) || !Number.isFinite(wifiDevices)) {
    throw new Error('Door counter and Wi-Fi device counts must be valid numbers.')
  }

  const devicesPerPerson =
    config.wifiDevicesPerPerson ?? config.devicesPerPerson ?? OCCUPANCY_CONFIG.devicesPerPerson
  const tolerance =
    config.occupancyMismatchThreshold ??
    config.mismatchTolerancePeople ??
    OCCUPANCY_CONFIG.mismatchTolerancePeople

  const rawWifiPeople = wifiDevices / devicesPerPerson
  const wifiEstimatedPeople = Number(rawWifiPeople.toFixed(1))
  const diffPeople = Number(Math.abs(doorCount - rawWifiPeople).toFixed(1))
  const mismatch = diffPeople > tolerance

  return {
    people: doorCount,
    source: 'door counter (Wi-Fi cross-checked)',
    doorCount,
    wifiDevices,
    wifiEstimatedPeople,
    diffPeople,
    mismatch,
    mismatchNote: mismatch
      ? `Door counter (${doorCount}) and anonymous Wi-Fi estimate (${wifiEstimatedPeople} from ${wifiDevices} devices) differ by ${diffPeople} people (tolerance: ${tolerance}).`
      : null,
  }
}

/**
 * Looks up a room in simulation state and returns its occupancy estimate.
 * Throws on unknown roomId.
 */
export function getOccupancyEstimateFromState(state, roomId) {
  if (!state || !Array.isArray(state.rooms)) {
    throw new Error('Simulation state is not initialized.')
  }

  const room = state.rooms.find((r) => r.id === roomId)
  if (!room) {
    throw new Error(`Unknown room: ${roomId}`)
  }

  const sourceReading = state.readingsByRoom?.[roomId] ?? room
  return estimateOccupancy(sourceReading, state.assumptions ?? OCCUPANCY_CONFIG)
}
