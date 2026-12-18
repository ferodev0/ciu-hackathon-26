// Human "Stay" override validation and active-stay helpers.
// Strictly allows only 15, 30, 60, or 120 minutes — never open-ended.

import { ALLOWED_ROLES, STAY_ALLOWED_MINUTES } from '../simulation/config.js'

/**
 * Validates a Stay override request at the service layer.
 */
export function validateStayRequest({ roomId, minutes, role = 'student' }, validRoomIds) {
  if (typeof roomId !== 'string' || roomId.trim() === '') {
    throw new Error('Room ID is required to request a Stay override.')
  }

  if (Array.isArray(validRoomIds) && !validRoomIds.includes(roomId)) {
    throw new Error(`Unknown room: ${roomId}`)
  }

  if (
    typeof minutes !== 'number' ||
    !Number.isInteger(minutes) ||
    !STAY_ALLOWED_MINUTES.includes(minutes)
  ) {
    throw new Error(
      `Stay duration must be one of: ${STAY_ALLOWED_MINUTES.join(', ')} minutes.`,
    )
  }

  if (role != null && !ALLOWED_ROLES.includes(role)) {
    throw new Error(`Role must be "student" or "staff".`)
  }

  return { roomId, minutes, role: role ?? 'student' }
}

/**
 * Creates a validated StayOverride entity (compatible with dataService.js and dataAdapter.js).
 */
export function createStayOverride(
  { roomId, minutes, startedAtMinutes, role = 'student' },
  validRoomIds,
) {
  const validated = validateStayRequest({ roomId, minutes, role }, validRoomIds)
  if (typeof startedAtMinutes !== 'number' || !Number.isFinite(startedAtMinutes) || startedAtMinutes < 0) {
    throw new Error('Invalid simulation timestamp for Stay override.')
  }

  return {
    roomId: validated.roomId,
    startedAt: startedAtMinutes,
    expiresAt: startedAtMinutes + validated.minutes,
    minutes: validated.minutes,
    requestedByRole: validated.role,
    role: validated.role,
  }
}

/**
 * Returns the active StayOverride for a room at currentTimeMinutes, or null if none/expired.
 * Also sets preExpiryPrompt=true when 5 minutes or fewer remain.
 */
export function getActiveStay(staysByRoom, roomId, currentTimeMinutes) {
  const stay = staysByRoom?.[roomId]
  if (!stay) return null

  const expiresAt = stay.expiresAt ?? stay.startedAt + stay.minutes
  const remainingMinutes = Math.max(0, Math.ceil(expiresAt - currentTimeMinutes))
  if (remainingMinutes <= 0) {
    return null
  }

  return {
    ...stay,
    expiresAt,
    remainingMinutes,
    preExpiryPrompt: remainingMinutes <= 5,
  }
}
