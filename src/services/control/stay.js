// Human "Stay" override validation and active-stay helpers.
// Strictly allows only 15, 30, 60, or 120 minutes — never open-ended.

import { ALLOWED_ROLES, STAY_ALLOWED_MINUTES } from '../simulation/config.js'

/**
 * Validates a Stay override request at the service layer.
 */
export function validateStayRequest({ roomId, minutes, role = 'student' }, validRoomIds) {
  if (typeof roomId !== 'string' || roomId.trim() === '') {
    throw new Error('Room id is required to request a Stay override.')
  }

  if (Array.isArray(validRoomIds) && !validRoomIds.includes(roomId)) {
    throw new Error(`Unknown room id: "${roomId}".`)
  }

  if (typeof minutes !== 'number' || !Number.isInteger(minutes) || !STAY_ALLOWED_MINUTES.includes(minutes)) {
    throw new Error(
      `Invalid Stay duration (${String(minutes)}). Choose one of: ${STAY_ALLOWED_MINUTES.join(', ')} minutes.`,
    )
  }

  if (role != null && !ALLOWED_ROLES.includes(role)) {
    throw new Error(`Invalid role "${String(role)}". Allowed roles: ${ALLOWED_ROLES.join(', ')}.`)
  }

  return { roomId, minutes, role: role ?? 'student' }
}

/**
 * Creates a validated StayOverride entity.
 */
export function createStayOverride({ roomId, minutes, startedAtMinutes, role = 'student' }, validRoomIds) {
  const validated = validateStayRequest({ roomId, minutes, role }, validRoomIds)
  if (typeof startedAtMinutes !== 'number' || !Number.isFinite(startedAtMinutes) || startedAtMinutes < 0) {
    throw new Error('Invalid simulation timestamp for Stay override.')
  }

  return {
    roomId: validated.roomId,
    startedAt: startedAtMinutes,
    expiresAt: startedAtMinutes + validated.minutes,
    minutes: validated.minutes,
    role: validated.role,
  }
}

/**
 * Returns the active StayOverride for a room at currentTimeMinutes, or null if none/expired.
 * Also sets preExpiryPrompt=true when 5 minutes or fewer remain.
 */
export function getActiveStay(stayOverridesByRoom, roomId, currentTimeMinutes) {
  const stay = stayOverridesByRoom?.[roomId]
  if (!stay) return null

  const remainingMinutes = Math.max(0, Math.ceil(stay.expiresAt - currentTimeMinutes))
  if (remainingMinutes <= 0) {
    return null
  }

  return {
    ...stay,
    remainingMinutes,
    preExpiryPrompt: remainingMinutes <= 5,
  }
}
