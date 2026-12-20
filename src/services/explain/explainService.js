/**
 * Plain-English anomaly explanation service.
 * Tries the local Ollama language model via plain fetch (no npm package).
 * If Ollama is unreachable, slow (timeout), or blocked by CORS, falls back
 * cleanly to a deterministic template and labels source as "template".
 */

import { getLocalizedBuildingName } from '../../i18n/translations.js'
import { ASSUMPTIONS } from '../config.js'

/**
 * Build a clear template explanation from an anomaly and room snapshot in English or Turkish.
 */
export function buildTemplateExplanation(anomaly, room, lang = 'en') {
  const buildingLabel = room
    ? getLocalizedBuildingName(room.building, room.buildingName || room.building, lang)
    : ''
  const roomLabel = room
    ? `${room.name} (${buildingLabel})`
    : anomaly.roomName || anomaly.roomId
  const keys = Array.isArray(anomaly.featureKeys) ? anomaly.featureKeys : []
  const topReasons = Array.isArray(anomaly.topFeatures) ? anomaly.topFeatures : []

  if (lang === 'tr') {
    if (keys.includes('unexpectedAcEmptyKw')) {
      const acKw = room
        ? room.devices
            .filter((d) => d.type === 'ac')
            .reduce((sum, d) => sum + (Number(d.currentKw) || 0), 0)
        : 0
      return `${roomLabel} ${ASSUMPTIONS.offMinutes} dakikalık kapatma süresini aşmasına rağmen boş görünüyor, ancak klima hâlâ ${acKw.toFixed(2)} kW tüketiyor. Akıllı anahtarın kapatma komutunu kaçırıp kaçırmadığını veya içeride hâlâ biri olup olmadığını kontrol edin. (Şablon açıklaması)`
    }

    if (keys.includes('unexpectedEmptyKw')) {
      const totalKw = room ? Number(room.reading?.totalKw) || 0 : 0
      return `Kapı sayacı ${roomLabel} odasının boş olduğunu gösteriyor, ancak kapatma süresi geçmesine rağmen akıllı priz gücü ${totalKw.toFixed(2)} kW ile yüksek kalıyor. Açık kalan ekipman veya kaçırılan çıkış sayımı için odayı kontrol edin. (Şablon açıklaması)`
    }

    if (keys.includes('occupancyDisagreement')) {
      const doorCount = room ? Number(room.reading?.doorCount) || 0 : 0
      const wifiDevices = room ? Number(room.reading?.wifiDevices) || 0 : 0
      const wifiEst = (wifiDevices / ASSUMPTIONS.wifiDevicesPerPerson).toFixed(1)
      return `${roomLabel} odasında doluluk sensörleri uyuşmuyor: kapı sayacı ${doorCount} gösterirken, ${wifiDevices} anonim Wi-Fi cihazı yaklaşık ${wifiEst} kişiye işaret ediyor. Otomatik kapatma tetiklenmedi; gücü kesmeden önce odayı kontrol edin. (Şablon açıklaması)`
    }

    const summary = topReasons.length > 0 ? topReasons.join('; ') : `anomali skoru ${anomaly.score}`
    return `${roomLabel} olağan dışı simüle enerji davranışı gösterdi (${summary}). Elle kapatma öncesinde tesis ekibine inceleme uyarısı iletildi. (Şablon açıklaması)`
  }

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

// Cache successful local-model responses and deduplicate concurrent calls per alert snapshot
const modelCache = new Map()
const inFlight = new Map()

/**
 * Strip leading list markers and keep up to maxSentences complete sentences
 * so a small local model never displays a cut-off sentence fragment.
 */
export function cleanModelText(raw, maxSentences = 2) {
  const normalized = raw
    .replace(/\r?\n+/g, ' ')
    .replace(/^\s*(?:[-*]|\d+[.)]|plain-english alert:|answer:|alert:|rewrite:)\s+/i, '')
    .replace(/\s+/g, ' ')
    .replace(/(\d+)\.\s+(\d+)/g, '$1.$2')
    .trim()

  // Split only on punctuation followed by whitespace (never inside decimal numbers like 2.38)
  const parts = normalized.split(/(?<=[.!?])\s+/).filter(Boolean)
  const complete = parts.filter((part) => /[.!?]$/.test(part))
  if (complete.length === 0) {
    return normalized
  }
  return complete.slice(0, maxSentences).join(' ').trim()
}

/**
 * Request a plain-English explanation for an anomaly.
 * Never throws on network/timeout errors; always returns { text, source }.
 * @param {object} anomaly
 * @param {object | null} room
 * @returns {Promise<{ text: string, source: 'local-model' | 'template' }>}
 */
export async function generateAnomalyExplanation(anomaly, room, lang = 'en') {
  const fallbackText = buildTemplateExplanation(anomaly, room, lang)

  if (typeof fetch !== 'function') {
    return { text: fallbackText, source: 'template' }
  }

  const cacheKey = `${lang}:${anomaly.id}:${anomaly.score}:${(anomaly.featureKeys || []).join(',')}`
  if (modelCache.has(cacheKey)) {
    return { text: modelCache.get(cacheKey), source: 'local-model' }
  }
  if (inFlight.has(cacheKey)) {
    return inFlight.get(cacheKey)
  }

  // Clean Turkish template directly when using tiny local models that struggle with Turkish rewriting
  const isTinyModel = /:(?:0\.5b|1b|1\.5b)\b/i.test(ASSUMPTIONS.ollamaModel || '')
  if (lang === 'tr' && isTinyModel) {
    return { text: fallbackText, source: 'template' }
  }

  const factsWithoutTag = fallbackText
    .replace(/\s*\((?:Template explanation|Şablon açıklaması)\)\s*$/i, '')
    .trim()
  const prompt =
    lang === 'tr'
      ? [
          'Summarize the alert below in 2 clear, natural Turkish sentences for campus facilities staff.',
          'Keep every room name and number exact. Output ONLY the 2 Turkish sentences, nothing else.',
          `Alert: ${factsWithoutTag}`,
          'Turkish summary:',
        ].join('\n')
      : [
          'Rewrite this building alert in 2 friendly, plain-English sentences for a campus staff member.',
          'Sentence 1: say what looks wrong using the exact numbers given. Sentence 2: say what to check.',
          'No jargon, no bullet points, no numbering, and do not put spaces inside decimal numbers.',
          `Alert: ${factsWithoutTag}`,
          'Plain-English alert:',
        ].join('\n')

  const task = (async () => {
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
          keep_alive: '30m',
          options: {
            num_predict: 120,
            temperature: 0.2,
            stop: ['\n\n'],
          },
        }),
        signal: controller?.signal,
      })

      if (!response.ok) {
        return { text: fallbackText, source: 'template' }
      }

      const payload = await response.json()
      const rawText = typeof payload?.response === 'string' ? payload.response.trim() : ''
      const text = cleanModelText(rawText, 2)
      if (!text || text.length < 20) {
        return { text: fallbackText, source: 'template' }
      }

      modelCache.set(cacheKey, text)
      return { text, source: 'local-model' }
    } catch {
      return { text: fallbackText, source: 'template' }
    } finally {
      if (timeoutId !== null) {
        clearTimeout(timeoutId)
      }
      inFlight.delete(cacheKey)
    }
  })()

  inFlight.set(cacheKey, task)
  return task
}
