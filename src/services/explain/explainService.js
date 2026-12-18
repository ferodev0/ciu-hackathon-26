/**
 * Plain-English anomaly explanation service.
 * Tries the local Ollama language model via plain fetch (no npm package).
 * If Ollama is unreachable, slow (timeout), or blocked by CORS, falls back
 * cleanly to a deterministic template and labels source as "template".
 */

import { ASSUMPTIONS } from '../config.js'

/**
 * Build a clear, plain-English template explanation from an anomaly and room snapshot.
 */
export function buildTemplateExplanation(anomaly, room) {
  const roomLabel = room ? `${room.name} (${room.buildingName || room.building})` : anomaly.roomName || anomaly.roomId
  const keys = Array.isArray(anomaly.featureKeys) ? anomaly.featureKeys : []
  const topReasons = Array.isArray(anomaly.topFeatures) ? anomaly.topFeatures : []

  if (keys.includes('unexpectedAcEmptyKw')) {
    const acKw = room
      ? room.devices
          .filter((d) => d.type === 'ac')
          .reduce((sum, d) => sum + (Number(d.currentKw) || 0), 0)
      : 0
    return `${roomLabel} appears empty past the ${ASSUMPTIONS.offMinutes}-minute shutoff delay, yet the air conditioning is still drawing ${acKw.toFixed(2)} kW. Please check whether the smart switch missed a shutoff command or a person is still inside. (Template explanation)`
  }

  if (keys.includes('unexpectedEmptyKw')) {
    const totalKw = room ? Number(room.reading?.totalKw) || 0 : 0
    return `The door counter shows ${roomLabel} is empty, but smart-plug power remains high at ${totalKw.toFixed(2)} kW past the shutoff window. Please inspect the room for stuck-on equipment or a missed exit count. (Template explanation)`
  }

  if (keys.includes('occupancyDisagreement')) {
    const doorCount = room ? Number(room.reading?.doorCount) || 0 : 0
    const wifiDevices = room ? Number(room.reading?.wifiDevices) || 0 : 0
    const wifiEst = (wifiDevices / ASSUMPTIONS.wifiDevicesPerPerson).toFixed(1)
    return `Occupancy sensors disagree in ${roomLabel}: the door counter reads ${doorCount}, while ${wifiDevices} anonymous Wi-Fi devices suggest about ${wifiEst} people. No automatic switch-off was triggered; check the room before cutting power. (Template explanation)`
  }

  const summary = topReasons.length > 0 ? topReasons.join('; ') : `anomaly score ${anomaly.score}`
  return `${roomLabel} showed unusual simulated energy behavior (${summary}). Facilities have been flagged to review the room before any manual shutdown. (Template explanation)`
}

/**
 * Request a plain-English explanation for an anomaly.
 * Never throws on network/timeout errors; always returns { text, source }.
 * @param {object} anomaly
 * @param {object | null} room
 * @returns {Promise<{ text: string, source: 'local-model' | 'template' }>}
 */
export async function generateAnomalyExplanation(anomaly, room) {
  const fallbackText = buildTemplateExplanation(anomaly, room)

  if (typeof fetch !== 'function') {
    return { text: fallbackText, source: 'template' }
  }

  const roomLabel = room ? `${room.name} (${room.buildingName || room.building})` : anomaly.roomId
  const featuresText = (anomaly.topFeatures || []).join('; ') || 'unusual power or sensor reading'
  const prompt = [
    'You are an assistant for a campus energy monitoring app.',
    'Write 2 short, plain-English sentences explaining this anomaly to a facilities staff member.',
    'Do not invent numbers. Do not claim power was automatically cut unless stated.',
    `Room: ${roomLabel}`,
    `Anomaly score: ${anomaly.score} (0 to 1, higher is more unusual)`,
    `Key signals: ${featuresText}`,
    `Door counter: ${room?.reading?.doorCount ?? 'unknown'}, anonymous Wi-Fi devices: ${room?.reading?.wifiDevices ?? 'unknown'}`,
    `Total power: ${room?.reading?.totalKw ?? 'unknown'} kW`,
  ].join('\n')

  const controller = typeof AbortController === 'function' ? new AbortController() : null
  const timeoutId = controller
    ? setTimeout(() => controller.abort(), ASSUMPTIONS.ollamaTimeoutMs)
    : null

  try {
    const endpoint = `${ASSUMPTIONS.ollamaUrl.replace(/\/+$/, '')}/api/generate`
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: ASSUMPTIONS.ollamaModel,
        prompt,
        stream: false,
      }),
      signal: controller?.signal,
    })

    if (!response.ok) {
      return { text: fallbackText, source: 'template' }
    }

    const payload = await response.json()
    const text = typeof payload?.response === 'string' ? payload.response.trim() : ''
    if (!text) {
      return { text: fallbackText, source: 'template' }
    }

    return { text, source: 'local-model' }
  } catch {
    return { text: fallbackText, source: 'template' }
  } finally {
    if (timeoutId !== null) {
      clearTimeout(timeoutId)
    }
  }
}
