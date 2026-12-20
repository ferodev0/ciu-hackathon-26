// Student Finder logic for Scenarios A (15-min break) and B (5-min break).
// Pure validation + filtering + energy-aware ranking with plain-English reasons.
// Directly compatible with dataService.js, impactService.js, and StudentFinder.jsx.

import { FINDER_CONFIG } from '../simulation/config.js'
import { BUILDING_IDS, getBuildingName } from '../simulation/seedData.js'
import { getRawSimulationState, getRooms } from '../simulation/simulationEngine.js'

function isRoomOpenForStudy(room) {
  if (typeof room.isOpenForStudy === 'boolean') return room.isOpenForStudy
  const kind = room.scheduleNow?.kind ?? room.activeSchedule?.kind
  return kind === 'open study' || kind === 'open-study'
}

/**
 * Validates Student Finder inputs at the service layer.
 */
export function validateFinderInput({ breakMinutes, fromBuildingId = 'b-north' } = {}) {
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
      `Unknown building ID: ${String(fromBuildingId)}. Choose one of: ${BUILDING_IDS.join(', ')}.`,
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
  occupied,
  capacity,
  freeSeats,
  lang = 'en',
}) {
  if (lang === 'tr') {
    const walkPart = `${walkMinutes} dk yürüyüş (${breakMinutes} dk ara için ${maxWalkMinutes} dk limit içinde)`
    const sharePart = alreadyOccupied
      ? `hâlihazırda kullanımda (${occupied}/${capacity}) olduğu için paylaşım enerji tasarrufu sağlar`
      : `şu an boş (${freeSeats} boş koltuk; dolu odalardan sonra sıralandı)`
    return `${walkPart}, ${freeSeats} boş koltuk, ${sharePart}`
  }
  const walkPart = `${walkMinutes} min walk (within ${maxWalkMinutes} min limit for a ${breakMinutes}-min break)`
  const sharePart = alreadyOccupied
    ? `already occupied (${occupied}/${capacity}) so sharing saves energy`
    : `currently empty (${freeSeats} free seats; ranked below occupied rooms)`
  return `${walkPart}, ${freeSeats} free ${freeSeats === 1 ? 'seat' : 'seats'}, ${sharePart}`
}

/**
 * Exam-week night consolidation hint ([If time] #3, suggestion only):
 * Suggests moving from the emptiest low-occupancy open study room to another open room
 * with enough free seats so one fewer room needs to stay powered.
 */
export function buildConsolidationSuggestion(rooms, dayType) {
  if (dayType !== 'exam-week') return null

  const openOccupied = rooms
    .filter((r) => {
      const people = r.occupancy?.people ?? 0
      return isRoomOpenForStudy(r) && r.stage === 'normal' && people > 0 && people < r.capacity
    })
    .sort((a, b) => (a.occupancy?.people ?? 0) - (b.occupancy?.people ?? 0))

  if (openOccupied.length < 2) return null

  const emptiest = openOccupied[0]
  const emptiestPeople = emptiest.occupancy?.people ?? 0
  if (emptiestPeople / emptiest.capacity > 0.3) return null

  const target = openOccupied.slice(1).find((candidate) => {
    const free = candidate.capacity - (candidate.occupancy?.people ?? 0)
    return free >= emptiestPeople
  })

  if (!target) return null

  const targetFree = target.capacity - (target.occupancy?.people ?? 0)
  return {
    fromRoomId: emptiest.id,
    fromRoomName: emptiest.name,
    fromPeople: emptiestPeople,
    toRoomId: target.id,
    toRoomName: target.name,
    toFreeSeats: targetFree,
    message: `Night-mode suggestion (optional): ${emptiest.name} has only ${emptiestPeople} student(s). Moving to ${target.name} (${targetFree} free seats) would allow ${emptiest.name} to power down.`,
  }
}

/**
 * Finds and ranks reachable, open, comfortable rooms with at least one free seat.
 * Returns an array of ranked recommendations (empty list if none qualify).
 */
export function findRooms({ breakMinutes, fromBuildingId = 'b-north', lang = 'en' } = {}, providedRooms = null) {
  const { maxWalkMinutes } = validateFinderInput({ breakMinutes, fromBuildingId })
  const rooms = Array.isArray(providedRooms) ? providedRooms : getRooms()

  const eligible = []

  for (const room of rooms) {
    const walkMinutes = Number(room.walkMinutes?.[fromBuildingId])
    if (!Number.isFinite(walkMinutes)) continue

    // Constraint 1: reachable within half the break (one-way)
    if (walkMinutes > maxWalkMinutes) continue

    // Constraint 2: open for study, normal (comfortable) stage, and at least 1 free seat
    if (!isRoomOpenForStudy(room)) continue
    if (room.stage !== 'normal') continue

    const occupied = Math.max(0, Number(room.occupancy?.people) || 0)
    const freeSeats = Math.max(0, room.capacity - occupied)
    if (freeSeats < 1) continue

    const alreadyOccupied = occupied > 0

    eligible.push({
      roomId: room.id,
      name: room.name,
      building: room.building,
      buildingName: room.buildingName ?? getBuildingName(room.building),
      floor: room.floor,
      type: room.type,
      walkMinutes,
      occupied,
      capacity: room.capacity,
      freeSeats,
      alreadyOccupied,
      stage: room.stage,
      maxWalkMinutes,
      reason: buildRecommendationReason({
        walkMinutes,
        maxWalkMinutes,
        breakMinutes,
        alreadyOccupied,
        occupied,
        capacity: room.capacity,
        freeSeats,
        lang,
      }),
    })
  }

  // Ranking (Section 4.1 C): already occupied first (sharing saves energy),
  // then shorter walking time, then more free seats.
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
export function findRoomsDetailed(
  { breakMinutes, fromBuildingId = 'b-north' } = {},
  providedState = null,
) {
  const { maxWalkMinutes } = validateFinderInput({ breakMinutes, fromBuildingId })
  const state = providedState ?? getRawSimulationState()
  const allRooms = getRooms(state)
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
    consolidationSuggestion: buildConsolidationSuggestion(allRooms, state.dayType),
    simulated: true,
  }
}
