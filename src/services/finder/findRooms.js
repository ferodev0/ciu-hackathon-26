// Student Finder logic for Scenarios A (15-min break) and B (5-min break).
// Pure validation + filtering + energy-aware ranking with plain-English reasons.

import { FINDER_CONFIG } from '../simulation/config.js'
import { BUILDING_IDS, getBuildingName } from '../simulation/seedData.js'
import { getRoomsWithState, getSimulationState } from '../simulation/simulationEngine.js'

/**
 * Validates Student Finder inputs at the service layer.
 */
export function validateFinderInput({ breakMinutes, fromBuildingId }) {
  if (
    typeof breakMinutes !== 'number' ||
    !Number.isInteger(breakMinutes) ||
    breakMinutes < FINDER_CONFIG.minBreakMinutes ||
    breakMinutes > FINDER_CONFIG.maxBreakMinutes
  ) {
    throw new Error(
      `Break length must be a whole number between ${FINDER_CONFIG.minBreakMinutes} and ${FINDER_CONFIG.maxBreakMinutes} minutes.`,
    )
  }

  if (typeof fromBuildingId !== 'string' || !BUILDING_IDS.includes(fromBuildingId)) {
    throw new Error(
      `Unknown building id "${String(fromBuildingId)}". Choose one of: ${BUILDING_IDS.join(', ')}.`,
    )
  }

  const maxWalkMinutes = Math.floor(breakMinutes / FINDER_CONFIG.walkingBreakDivisor)
  return { breakMinutes, fromBuildingId, maxWalkMinutes }
}

/**
 * Builds a plain-English explanation for why a room is recommended and ranked where it is.
 */
function buildRecommendationReason({
  walkMinutes,
  maxWalkMinutes,
  breakMinutes,
  alreadyOccupied,
  occupiedSeats,
  capacity,
  freeSeats,
}) {
  const walkPart = `${walkMinutes} min walk (within ${maxWalkMinutes} min limit for a ${breakMinutes}-min break)`
  const sharePart = alreadyOccupied
    ? `already occupied (${occupiedSeats}/${capacity} seats) so sharing keeps fewer rooms powered`
    : `currently empty (${freeSeats} seats free; ranked below already-occupied rooms)`
  return `${walkPart}; open and comfortable; ${sharePart}; ${freeSeats} free ${freeSeats === 1 ? 'seat' : 'seats'}.`
}

/**
 * Exam-week night consolidation hint ([If time] #3, suggestion only):
 * Suggests moving from the emptiest low-occupancy open study room to another open room
 * that can comfortably hold those students, so one fewer room needs to stay powered.
 */
export function buildConsolidationSuggestion(rooms, dayType) {
  if (dayType !== 'exam-week') return null

  const openOccupied = rooms
    .filter(
      (r) =>
        r.isOpenForStudy &&
        r.stage === 'normal' &&
        r.occupancy.people > 0 &&
        r.occupancy.people < r.capacity,
    )
    .sort((a, b) => a.occupancy.people - b.occupancy.people)

  if (openOccupied.length < 2) return null

  const emptiest = openOccupied[0]
  // Only suggest consolidation when the emptiest room has very few students (<= 30% full)
  if (emptiest.occupancy.people / emptiest.capacity > 0.3) return null

  const target = openOccupied
    .slice(1)
    .find((candidate) => candidate.freeSeats >= emptiest.occupancy.people)

  if (!target) return null

  return {
    fromRoomId: emptiest.id,
    fromRoomName: emptiest.name,
    fromPeople: emptiest.occupancy.people,
    toRoomId: target.id,
    toRoomName: target.name,
    toFreeSeats: target.freeSeats,
    message: `Night-mode suggestion (optional): ${emptiest.name} has only ${emptiest.occupancy.people} student(s). Moving to ${target.name} (${target.freeSeats} free seats) would allow ${emptiest.name} to power down.`,
  }
}

/**
 * Finds and ranks reachable, open, comfortable rooms with at least one free seat.
 * Returns an array of ranked recommendations (empty array if none match).
 */
export function findRooms({ breakMinutes, fromBuildingId }, providedRooms = null) {
  const { maxWalkMinutes } = validateFinderInput({ breakMinutes, fromBuildingId })
  const rooms = Array.isArray(providedRooms) ? providedRooms : getRoomsWithState()

  const eligible = []

  for (const room of rooms) {
    const walkMinutes = room.walkMinutes?.[fromBuildingId]
    if (typeof walkMinutes !== 'number') continue

    // Constraint 1: reachable within half the break (one-way)
    if (walkMinutes > maxWalkMinutes) continue

    // Constraint 2: open for study, normal (comfortable) stage, and at least 1 free seat
    if (!room.isOpenForStudy) continue
    if (room.stage !== 'normal') continue

    const occupiedSeats = room.occupancy?.people ?? 0
    const freeSeats = Math.max(0, room.capacity - occupiedSeats)
    if (freeSeats < 1) continue

    const alreadyOccupied = occupiedSeats > 0

    eligible.push({
      roomId: room.id,
      name: room.name,
      building: room.building,
      buildingName: room.buildingName ?? getBuildingName(room.building),
      floor: room.floor,
      type: room.type,
      capacity: room.capacity,
      occupiedSeats,
      freeSeats,
      alreadyOccupied,
      walkMinutes,
      maxWalkMinutes,
      stage: room.stage,
      reason: buildRecommendationReason({
        walkMinutes,
        maxWalkMinutes,
        breakMinutes,
        alreadyOccupied,
        occupiedSeats,
        capacity: room.capacity,
        freeSeats,
      }),
    })
  }

  // Ranking: already occupied first (sharing saves energy), then shorter walk, then more free seats.
  eligible.sort((a, b) => {
    if (a.alreadyOccupied !== b.alreadyOccupied) {
      return a.alreadyOccupied ? -1 : 1
    }
    if (a.walkMinutes !== b.walkMinutes) {
      return a.walkMinutes - b.walkMinutes
    }
    if (a.freeSeats !== b.freeSeats) {
      return b.freeSeats - a.freeSeats
    }
    return a.name.localeCompare(b.name)
  })

  return eligible
}

/**
 * Detailed wrapper returning ranked rooms plus maxWalkMinutes, an empty-state message,
 * and an optional exam-week consolidation suggestion.
 */
export function findRoomsDetailed({ breakMinutes, fromBuildingId }, providedState = null) {
  const { maxWalkMinutes } = validateFinderInput({ breakMinutes, fromBuildingId })
  const state = providedState ?? getSimulationState()
  const allRooms = getRoomsWithState(state)
  const rooms = findRooms({ breakMinutes, fromBuildingId }, allRooms)
  const fromBuildingName = getBuildingName(fromBuildingId)

  const emptyMessage =
    rooms.length === 0
      ? `No open, comfortable room with a free seat is within a ${maxWalkMinutes}-minute walk (half of your ${breakMinutes}-minute break) from ${fromBuildingName}.`
      : null

  return {
    rooms,
    breakMinutes,
    maxWalkMinutes,
    fromBuildingId,
    fromBuildingName,
    emptyMessage,
    consolidationSuggestion: buildConsolidationSuggestion(allRooms, state.clock.dayType),
    simulated: true,
  }
}
