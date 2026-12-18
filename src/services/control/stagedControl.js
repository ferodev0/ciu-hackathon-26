// Staged room control (warn -> reduce -> off) with projector cooldown protection
// and fail-safe behavior (on any internal controller error, devices stay ON).

import {
  CONTROL_THRESHOLDS,
  PROJECTOR_COOLDOWN_MINUTES,
} from '../simulation/config.js'
import { timeStringToMinutes } from '../simulation/seedData.js'

/**
 * Validates stage thresholds (for default config and staff settings).
 */
export function validateThresholds(thresholds = CONTROL_THRESHOLDS) {
  const warn = thresholds?.warnMinutes
  const reduce = thresholds?.reduceMinutes
  const off = thresholds?.offMinutes

  const values = [warn, reduce, off]
  for (const val of values) {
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

/**
 * Fail-safe helper: ensures all non-faulted devices stay ON if controller fails.
 */
function keepDevicesOn(devices) {
  if (!Array.isArray(devices)) return []
  return devices.map((device) => ({
    ...device,
    state: 'on',
    currentKw: device.ratedKw,
    shutdownSentAt: null,
    cooldownRemainingMinutes: 0,
    plugCut: false,
  }))
}

/**
 * Computes reduced power for a device (lights dimmed to 50%, AC set back to 55%).
 * Projectors are not cut during the reduced stage.
 */
function reduceDevice(device) {
  if (device.fault) {
    return { ...device }
  }
  if (device.type === 'light') {
    return {
      ...device,
      state: 'reduced',
      currentKw: Number((device.ratedKw * 0.5).toFixed(3)),
      plugCut: false,
    }
  }
  if (device.type === 'ac') {
    return {
      ...device,
      state: 'reduced',
      currentKw: Number((device.ratedKw * 0.55).toFixed(3)),
      plugCut: false,
    }
  }
  // Projector stays active (or gently dimmed) during reduced stage; never cut yet.
  return {
    ...device,
    state: device.state === 'off' ? 'off' : 'reduced',
    currentKw: device.state === 'off' ? 0 : Number((device.ratedKw * 0.8).toFixed(3)),
  }
}

/**
 * Restores a device to normal ON state (e.g., when room is occupied, in class, or Stay is active).
 */
function restoreDeviceOn(device) {
  if (device.fault) {
    return { ...device }
  }
  return {
    ...device,
    state: 'on',
    currentKw: device.ratedKw,
    shutdownSentAt: null,
    cooldownRemainingMinutes: 0,
    plugCut: false,
  }
}

/**
 * Switches off a device in the OFF stage while strictly honoring:
 * 1) Hardware fault simulation (planted anomalies stay visible to the anomaly detector),
 * 2) Projector protection rule: send shutdown command first, wait until power drops to
 *    standby level, and only then cut the smart plug.
 */
function switchOffDevice(device, currentTimeMinutes, cooldownMinutes, actions) {
  // Planted anomaly faults keep the device stuck ON despite smart-plug command.
  if (device.fault) {
    actions.push({
      type: 'fault-unresponsive',
      deviceId: device.id,
      deviceType: device.type,
      message: `${device.name} did not respond to smart-plug off command (simulated fault).`,
    })
    return { ...device, state: 'on', currentKw: device.ratedKw, plugCut: false }
  }

  if (device.type === 'projector') {
    // Already cut safely after reaching standby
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
      const coolingKw = Number(Math.max(device.standbyKw + 0.08, device.ratedKw * 0.35).toFixed(3))
      actions.push({
        type: 'projector-shutdown',
        deviceId: device.id,
        message: `Sent shutdown command to ${device.name}. Keeping smart plug ON until power drops to standby (${device.standbyKw} kW).`,
      })
      return {
        ...device,
        state: 'cooling',
        currentKw: coolingKw,
        shutdownSentAt: currentTimeMinutes,
        cooldownRemainingMinutes: cooldownMinutes,
        plugCut: false,
      }
    }

    // Step 2: Check whether projector has cooled down to standby power level.
    const elapsedCooldown = currentTimeMinutes - device.shutdownSentAt
    if (elapsedCooldown < cooldownMinutes) {
      const remaining = Math.max(1, Math.ceil(cooldownMinutes - elapsedCooldown))
      const coolingKw = Number((device.standbyKw + 0.05).toFixed(3))
      actions.push({
        type: 'projector-cooling',
        deviceId: device.id,
        message: `${device.name} cooling down (${remaining} min left, ${coolingKw} kW > standby ${device.standbyKw} kW). Smart plug kept ON.`,
      })
      return {
        ...device,
        state: 'cooling',
        currentKw: coolingKw,
        cooldownRemainingMinutes: remaining,
        plugCut: false,
      }
    }

    // Step 3: Power has fallen to standby level — safe to cut smart plug now!
    // First confirm standby level, then cut plug.
    if (device.currentKw > device.standbyKw) {
      // Transition to standby on the tick cooldown reaches 0, then cut on standby verification.
      const atStandby = {
        ...device,
        state: 'standby',
        currentKw: device.standbyKw,
        cooldownRemainingMinutes: 0,
        plugCut: false,
      }
      actions.push({
        type: 'projector-standby-reached',
        deviceId: device.id,
        message: `${device.name} reached standby power (${device.standbyKw} kW).`,
      })
      actions.push({
        type: 'projector-cut-plug',
        deviceId: device.id,
        message: `Cut smart plug for ${device.name} after standby power confirmed.`,
      })
      return {
        ...atStandby,
        state: 'off',
        currentKw: 0,
        plugCut: true,
      }
    }

    actions.push({
      type: 'projector-cut-plug',
      deviceId: device.id,
      message: `Cut smart plug for ${device.name} at standby level.`,
    })
    return {
      ...device,
      state: 'off',
      currentKw: 0,
      cooldownRemainingMinutes: 0,
      plugCut: true,
    }
  }

  // Standard lights and AC: cut smart plug directly in OFF stage.
  if (device.state !== 'off') {
    actions.push({
      type: 'plug-off',
      deviceId: device.id,
      deviceType: device.type,
      message: `Switched off ${device.name} via smart plug (simulated).`,
    })
  }
  return {
    ...device,
    state: 'off',
    currentKw: 0,
    plugCut: true,
  }
}

/**
 * Evaluates staged control for a single room.
 * Guaranteed fail-safe: if any internal error happens, returns stage "normal" and keeps devices ON.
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
      const updatedDevices = devices.map(restoreDeviceOn)
      return {
        stage: 'normal',
        minutesToNextStage: null,
        actions,
        devices: updatedDevices,
        blockedBy: 'scheduled-class',
        failSafeTriggered: false,
        reason: `Scheduled class (${activeSchedule.start}-${activeSchedule.end}) blocks staged control.`,
      }
    }

    // 2. Active Stay override blocks staged control.
    if (activeStay && activeStay.remainingMinutes > 0) {
      const updatedDevices = devices.map(restoreDeviceOn)
      return {
        stage: 'normal',
        minutesToNextStage: activeStay.remainingMinutes,
        actions,
        devices: updatedDevices,
        blockedBy: 'stay-override',
        failSafeTriggered: false,
        reason: `Stay override active (${activeStay.remainingMinutes} min remaining). Staged control paused.`,
      }
    }

    // 3. Room is occupied -> normal stage.
    if (occupancy.people > 0) {
      const updatedDevices = devices.map(restoreDeviceOn)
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

    // 4. Room is empty -> apply staged thresholds (warn -> reduce -> off).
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
      actions.push({
        type: 'warn',
        message: `Room empty for ${minsEmpty} min. Press Stay to keep devices on; power reduction starts in ${minutesToReduce} min.`,
      })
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
      actions.push({
        type: 'reduce',
        message: `Reduced lighting and AC power after ${minsEmpty} empty minutes. Switch-off in ${minutesToOff} min unless Stay is pressed.`,
      })
      return {
        stage: 'reduced',
        minutesToNextStage: minutesToOff,
        actions,
        devices: updatedDevices,
        blockedBy: null,
        failSafeTriggered: false,
        reason: `Reduced stage: lights and AC dimmed/set back. Full switch-off in ${minutesToOff} min.`,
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
      minutesToNextStage: 0,
      actions,
      devices: updatedDevices,
      blockedBy: null,
      failSafeTriggered: false,
      reason: hasCoolingProjector
        ? 'Off stage: lights and AC cut; projector is cooling down before cutting its smart plug.'
        : 'Off stage: room empty beyond threshold; smart plugs switched off.',
    }
  } catch (error) {
    // FAIL-SAFE: Never leave people in the dark if the controller throws an error.
    return {
      stage: 'normal',
      minutesToNextStage: null,
      actions: [
        {
          type: 'fail-safe',
          message: 'Controller error occurred — fail-safe kept all devices ON.',
        },
      ],
      devices: keepDevicesOn(devices),
      blockedBy: 'fail-safe',
      failSafeTriggered: true,
      errorMessage: error instanceof Error ? error.message : String(error),
      reason: 'Fail-safe active: controller error occurred, so devices stay on.',
    }
  }
}
