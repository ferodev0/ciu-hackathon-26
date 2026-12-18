// Staged room control (warn -> reduce -> off) with projector cooldown protection
// and fail-safe behavior (on any internal controller error, devices stay ON).

import {
  CONTROL_THRESHOLDS,
  PROJECTOR_COOLDOWN_MINUTES,
} from '../simulation/config.js'
import { formatClock, timeStringToMinutes } from '../simulation/seedData.js'

/**
 * Validates stage thresholds (for default config and staff settings).
 */
export function validateThresholds(thresholds = CONTROL_THRESHOLDS) {
  const warn = thresholds?.warnMinutes
  const reduce = thresholds?.reduceMinutes
  const off = thresholds?.offMinutes

  for (const val of [warn, reduce, off]) {
    if (
      typeof val !== 'number' ||
      !Number.isInteger(val) ||
      val < CONTROL_THRESHOLDS.minMinutes ||
      val > CONTROL_THRESHOLDS.maxMinutes
    ) {
      throw new Error(
        `Stage thresholds must be whole minutes between ${CONTROL_THRESHOLDS.minMinutes} and ${CONTROL_THRESHOLDS.maxMinutes}.`,
      )
    }
  }

  if (!(warn < reduce && reduce < off)) {
    throw new Error('Stage thresholds must satisfy warnMinutes < reduceMinutes < offMinutes.')
  }

  return { warnMinutes: warn, reduceMinutes: reduce, offMinutes: off }
}

/**
 * Finds the schedule entry currently active for a room, if any.
 * Supports start/end as either minutes-from-midnight numbers or "HH:MM" strings.
 */
export function getActiveScheduleEntry(schedules, roomId, dayType, currentTimeMinutes) {
  if (!Array.isArray(schedules)) return null
  const timeOfDay = ((Math.floor(currentTimeMinutes) % 1440) + 1440) % 1440

  return (
    schedules.find((entry) => {
      if (entry.roomId !== roomId || entry.dayType !== dayType) return false
      const startMin = timeStringToMinutes(entry.start)
      const endMin = timeStringToMinutes(entry.end)
      return timeOfDay >= startMin && timeOfDay < endMin
    }) ?? null
  )
}

function normalOperatingKw(device) {
  return device.type === 'ac'
    ? Number((device.ratedKw * 0.65).toFixed(2))
    : Number((device.ratedKw * 0.95).toFixed(2))
}

/**
 * Fail-safe helper: ensures devices stay ON if controller throws an error.
 */
function keepDevicesOn(devices) {
  if (!Array.isArray(devices)) return []
  return devices.map((device) => ({
    ...device,
    state: 'on',
    currentKw: normalOperatingKw(device),
    shutdownSentAt: null,
    cooldownRemainingMinutes: 0,
    plugCut: false,
  }))
}

function reduceDevice(device) {
  if (device.fault) return { ...device }

  if (device.type === 'light') {
    return {
      ...device,
      state: 'reduced',
      currentKw: Number((device.ratedKw * 0.45).toFixed(2)),
      plugCut: false,
    }
  }
  if (device.type === 'ac') {
    return {
      ...device,
      state: 'reduced',
      currentKw: Number((device.ratedKw * 0.4).toFixed(2)),
      plugCut: false,
    }
  }
  // Projector stays active (not cut) during reduced stage.
  return {
    ...device,
    state: device.state === 'off' ? 'off' : 'reduced',
    currentKw: device.state === 'off' ? 0 : Number((device.ratedKw * 0.75).toFixed(2)),
  }
}

function restoreDeviceOn(device) {
  if (device.fault) return { ...device }
  return {
    ...device,
    state: 'on',
    currentKw: normalOperatingKw(device),
    shutdownSentAt: null,
    cooldownRemainingMinutes: 0,
    plugCut: false,
  }
}

/**
 * Switches off a device in the OFF stage while strictly enforcing:
 * 1) Planted fault simulation (anomalous devices stay unresponsive so Isolation Forest flags them),
 * 2) Projector protection rule: send shutdown command first, wait until power drops to
 *    standby level, and only then cut the smart plug.
 */
function switchOffDevice(device, currentTimeMinutes, cooldownMinutes, actions) {
  if (device.fault) {
    actions.push(
      `${device.name || device.type} did not respond to smart-plug off command (simulated fault).`,
    )
    return { ...device }
  }

  if (device.type === 'projector') {
    if (device.state === 'off' && device.plugCut) {
      return {
        ...device,
        state: 'off',
        currentKw: 0,
        cooldownRemainingMinutes: 0,
        plugCut: true,
      }
    }

    // Step 1: Send shutdown command first; do NOT cut plug yet!
    if (device.shutdownSentAt == null) {
      const coolingKw = Number(Math.max(device.standbyKw + 0.08, device.ratedKw * 0.35).toFixed(2))
      actions.push(
        `Projector: sent shutdown command first; keeping smart plug ON until power reaches standby (${device.standbyKw} kW).`,
      )
      return {
        ...device,
        state: 'cooling',
        currentKw: coolingKw,
        shutdownSentAt: currentTimeMinutes,
        cooldownRemainingMinutes: cooldownMinutes,
        plugCut: false,
      }
    }

    // Step 2: Wait for cooldown until projector reaches standby power level.
    const elapsedCooldown = currentTimeMinutes - device.shutdownSentAt
    if (elapsedCooldown < cooldownMinutes) {
      const remaining = Math.max(1, Math.ceil(cooldownMinutes - elapsedCooldown))
      const coolingKw = Number((device.standbyKw + 0.05).toFixed(2))
      actions.push(
        `Projector cooling down (${remaining} min left, ${coolingKw} kW > standby ${device.standbyKw} kW). Smart plug kept ON.`,
      )
      return {
        ...device,
        state: 'cooling',
        currentKw: coolingKw,
        cooldownRemainingMinutes: remaining,
        plugCut: false,
      }
    }

    // Step 3: Standby power reached — safe to cut smart plug now!
    actions.push(
      `Projector reached standby (${device.standbyKw} kW); smart plug cut (simulated).`,
    )
    return {
      ...device,
      state: 'off',
      currentKw: 0,
      cooldownRemainingMinutes: 0,
      plugCut: true,
    }
  }

  if (device.state !== 'off') {
    actions.push(`Switched off ${device.name || device.type} via smart plug (simulated).`)
  }
  return {
    ...device,
    state: 'off',
    currentKw: device.standbyKw,
    plugCut: true,
  }
}

/**
 * Evaluates staged control for a single room.
 * Guaranteed fail-safe: if any internal error occurs, returns stage "normal" and keeps devices ON.
 */
export function evaluateRoomControl({
  room,
  devices,
  occupancy,
  scheduleEntries,
  activeStay,
  emptyMinutes = 0,
  currentTimeMinutes = 0,
  dayType = 'exam-week',
  thresholds = CONTROL_THRESHOLDS,
  projectorCooldownMinutes = PROJECTOR_COOLDOWN_MINUTES,
  forceError = false,
}) {
  try {
    if (forceError) {
      throw new Error('Simulated controller fault')
    }
    if (!room || !Array.isArray(devices) || !occupancy) {
      throw new Error('Missing room, devices, or occupancy data for staged control.')
    }

    const validThresholds = validateThresholds(thresholds)
    const actions = []
    const activeSchedule = getActiveScheduleEntry(
      scheduleEntries,
      room.id,
      dayType,
      currentTimeMinutes,
    )

    // 1. Scheduled class blocks staged control.
    if (activeSchedule && activeSchedule.kind === 'class') {
      const startLabel = formatClock(timeStringToMinutes(activeSchedule.start))
      const endLabel = formatClock(timeStringToMinutes(activeSchedule.end))
      actions.push(`Paused during scheduled class (${startLabel}-${endLabel}).`)
      return {
        stage: 'normal',
        minutesToNextStage: null,
        actions,
        devices: devices.map(restoreDeviceOn),
        blockedBy: 'scheduled-class',
        failSafeTriggered: false,
        reason: `Scheduled class (${startLabel}-${endLabel}) blocks staged control.`,
      }
    }

    // 2. Active Stay override blocks staged control.
    if (activeStay && activeStay.remainingMinutes > 0) {
      actions.push(`Paused by Stay override (${activeStay.remainingMinutes} min remaining).`)
      return {
        stage: 'normal',
        minutesToNextStage: null,
        actions,
        devices: devices.map(restoreDeviceOn),
        blockedBy: 'stay-override',
        failSafeTriggered: false,
        reason: `Stay override active (${activeStay.remainingMinutes} min remaining). Staged control paused.`,
      }
    }

    // 3. Room is occupied -> normal stage.
    if (occupancy.people > 0) {
      // Keep planted non-power anomaly rooms (like sensor-mismatch) devices untouched if already set
      const updatedDevices =
        room.plantedFault === 'sensor-mismatch'
          ? devices.map((d) => ({ ...d }))
          : devices.map(restoreDeviceOn)
      return {
        stage: 'normal',
        minutesToNextStage: null,
        actions,
        devices: updatedDevices,
        blockedBy: null,
        failSafeTriggered: false,
        reason: `Room occupied (${occupancy.people} people via door counter).`,
      }
    }

    // 4. Room is empty -> staged thresholds (warn -> reduce -> off).
    const minsEmpty = Math.max(0, Number(emptyMinutes) || 0)

    if (minsEmpty < validThresholds.warnMinutes) {
      return {
        stage: 'normal',
        minutesToNextStage: Math.ceil(validThresholds.warnMinutes - minsEmpty),
        actions,
        devices: devices.map((d) => ({ ...d })),
        blockedBy: null,
        failSafeTriggered: false,
        reason: `Room empty for ${minsEmpty} min. Warning starts in ${Math.ceil(validThresholds.warnMinutes - minsEmpty)} min.`,
      }
    }

    if (minsEmpty < validThresholds.reduceMinutes) {
      const minutesToReduce = Math.ceil(validThresholds.reduceMinutes - minsEmpty)
      actions.push(
        `Show warning on Room Panel: press Stay to keep room active (${minutesToReduce} min until reduce).`,
      )
      return {
        stage: 'warning',
        minutesToNextStage: minutesToReduce,
        actions,
        devices: devices.map((d) => ({ ...d })),
        blockedBy: null,
        failSafeTriggered: false,
        reason: `Warning stage: room empty for ${minsEmpty} min. Reducing in ${minutesToReduce} min unless Stay is pressed.`,
      }
    }

    if (minsEmpty < validThresholds.offMinutes) {
      const minutesToOff = Math.ceil(validThresholds.offMinutes - minsEmpty)
      const updatedDevices = devices.map(reduceDevice)
      actions.push(
        `Reduce lights and set AC to eco mode (simulated). Switch-off in ${minutesToOff} min unless Stay is pressed.`,
      )
      return {
        stage: 'reduced',
        minutesToNextStage: minutesToOff,
        actions,
        devices: updatedDevices,
        blockedBy: null,
        failSafeTriggered: false,
        reason: `Reduced stage: lights and AC reduced. Full switch-off in ${minutesToOff} min.`,
      }
    }

    // Stage: OFF (>= offMinutes)
    const updatedDevices = devices.map((device) =>
      switchOffDevice(device, currentTimeMinutes, projectorCooldownMinutes, actions),
    )
    const hasCoolingProjector = updatedDevices.some(
      (d) => d.type === 'projector' && d.state === 'cooling',
    )

    return {
      stage: 'off',
      minutesToNextStage: null,
      actions,
      devices: updatedDevices,
      blockedBy: null,
      failSafeTriggered: false,
      reason: hasCoolingProjector
        ? 'Off stage: lights and AC switched off; projector is cooling down before cutting its smart plug.'
        : 'Off stage: room empty beyond threshold; smart plugs switched off.',
    }
  } catch (error) {
    // FAIL-SAFE: Never leave people in the dark if the controller throws an error.
    return {
      stage: 'normal',
      minutesToNextStage: null,
      actions: ['Fail-safe active: controller error occurred, devices kept on.'],
      devices: keepDevicesOn(devices),
      blockedBy: 'fail-safe',
      failSafeTriggered: true,
      errorMessage: error instanceof Error ? error.message : String(error),
      reason: 'Fail-safe active: controller error occurred, so devices stay on.',
    }
  }
}
