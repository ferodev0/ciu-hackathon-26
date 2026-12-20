/**
 * Room anomaly detection service using our own deterministic Isolation Forest.
 * Trained once at startup on synthetically generated normal room readings (fixed seed).
 */

import { ASSUMPTIONS } from '../config.js'
import { IsolationForest, createSeededRng } from './isolationForest.js'

const FEATURE_META = [
  {
    key: 'unexpectedEmptyKw',
    format: (raw, lang = 'en') =>
      lang === 'tr'
        ? `Kapatma süresi sonrası beklenmeyen güç (${raw.toFixed(2)} kW)`
        : `Unexpected power after shutoff window (${raw.toFixed(2)} kW)`,
  },
  {
    key: 'unexpectedAcEmptyKw',
    format: (raw, lang = 'en') =>
      lang === 'tr'
        ? `Boş odada klima çalışıyor (${raw.toFixed(2)} kW)`
        : `Air conditioning running in an empty room (${raw.toFixed(2)} kW)`,
  },
  {
    key: 'occupancyDisagreement',
    format: (raw, lang = 'en') =>
      lang === 'tr'
        ? `Kapı sayacı ile Wi-Fi sayımı uyuşmazlığı (${raw.toFixed(1)} kişi)`
        : `Door counter vs Wi-Fi count mismatch (${raw.toFixed(1)} people)`,
  },
  {
    key: 'excessKwRatio',
    format: (raw, lang = 'en') =>
      lang === 'tr'
        ? `Oda durumuna göre beklenenden yüksek güç (+%${Math.round(raw * 100)})`
        : `Power draw higher than expected for room state (+${Math.round(raw * 100)}%)`,
  },
]

/**
 * Extract raw numeric features from a room snapshot.
 */
export function extractRoomFeatures(room) {
  const devices = Array.isArray(room.devices) ? room.devices : []
  const reading = room.reading || { doorCount: 0, wifiDevices: 0, totalKw: 0 }

  const doorCount = Math.max(0, Number(reading.doorCount) || 0)
  const wifiDevices = Math.max(0, Number(reading.wifiDevices) || 0)
  const totalKw = Math.max(0, Number(reading.totalKw) || 0)

  const ratedKw = Math.max(
    0.5,
    devices.reduce((sum, d) => sum + (Number(d.ratedKw) || 0), 0)
  )
  const acKw = devices
    .filter((d) => d.type === 'ac')
    .reduce((sum, d) => sum + (Number(d.currentKw) || 0), 0)

  const emptyMinutes = Math.max(0, Number(room.emptyMinutes) || 0)
  const hasActiveStay = Boolean(room.activeStay)
  const hasScheduledClass = room.scheduleNow?.kind === 'class'

  const hasCoolingDevice = devices.some((d) => d.state === 'cooling')

  // Rooms in the normal staged-control grace/cooldown window (or covered by class/Stay) are not treated as stuck-on
  const pastShutoffWindow =
    doorCount === 0 &&
    emptyMinutes > ASSUMPTIONS.offMinutes + 2 &&
    !hasActiveStay &&
    !hasScheduledClass &&
    !hasCoolingDevice

  const standbyAllowance = devices.reduce((sum, d) => sum + (Number(d.standbyKw) || 0), 0) + 0.08
  const unexpectedEmptyKw = pastShutoffWindow ? Math.max(0, totalKw - standbyAllowance) : 0
  const unexpectedAcEmptyKw = pastShutoffWindow ? Math.max(0, acKw - 0.08) : 0

  const wifiEstimatedPeople = wifiDevices / ASSUMPTIONS.wifiDevicesPerPerson
  const occupancyDisagreement = Math.abs(doorCount - wifiEstimatedPeople)

  // Expected normal ceiling for total power ratio based on room stage:
  // warning (warn..reduce) keeps devices ON; reduced (reduce..off) lowers them; cooling is brief cooldown
  const expectedCeiling =
    doorCount > 0 || hasScheduledClass || hasActiveStay
      ? 0.95
      : emptyMinutes < ASSUMPTIONS.reduceMinutes
        ? 0.9
        : emptyMinutes < ASSUMPTIONS.offMinutes
          ? 0.6
          : hasCoolingDevice || emptyMinutes <= ASSUMPTIONS.offMinutes + 2
            ? 0.25
            : 0.08

  const totalKwRatio = totalKw / ratedKw
  const excessKwRatio = Math.max(0, totalKwRatio - expectedCeiling)

  return [
    unexpectedEmptyKw,
    unexpectedAcEmptyKw,
    occupancyDisagreement,
    excessKwRatio,
  ]
}

/**
 * Generate deterministic normal-behavior feature vectors for training.
 */
function generateNormalTrainingData(seed, count = 400) {
  const rng = createSeededRng(seed + 101)
  const rows = []

  for (let i = 0; i < count; i += 1) {
    // Symmetric small jitter centered at 0 so exact-normal readings (0 deviation) sit at the center, not a corner
    const tinyEmptyKw = (rng() - 0.5) * 0.08
    const tinyAcKw = (rng() - 0.5) * 0.04
    const disagreement = (rng() - 0.5) * 2.4 // within ±1.2 people anonymous Wi-Fi noise
    const excessRatio = (rng() - 0.5) * 0.12
    rows.push([tinyEmptyKw, tinyAcKw, disagreement, excessRatio])
  }

  return rows
}

function computeStats(rows) {
  const cols = rows[0].length
  const mean = new Array(cols).fill(0)
  const std = new Array(cols).fill(0)

  for (const row of rows) {
    for (let c = 0; c < cols; c += 1) mean[c] += row[c]
  }
  for (let c = 0; c < cols; c += 1) mean[c] /= rows.length

  for (const row of rows) {
    for (let c = 0; c < cols; c += 1) {
      const diff = row[c] - mean[c]
      std[c] += diff * diff
    }
  }
  for (let c = 0; c < cols; c += 1) {
    std[c] = Math.max(Math.sqrt(std[c] / rows.length), 0.1)
  }

  return { mean, std }
}

function standardize(vector, stats) {
  return vector.map((val, idx) => (val - stats.mean[idx]) / stats.std[idx])
}

let cachedModel = null

function getTrainedModel(seed = ASSUMPTIONS.randomSeed) {
  if (cachedModel && cachedModel.seed === seed) {
    return cachedModel
  }
  const trainingRaw = generateNormalTrainingData(seed)
  const stats = computeStats(trainingRaw)
  const trainingScaled = trainingRaw.map((row) => standardize(row, stats))

  const forest = new IsolationForest({
    numTrees: 150,
    sampleSize: 128,
    seed,
  })
  forest.fit(trainingScaled)

  cachedModel = { seed, forest, stats }
  return cachedModel
}

/**
 * Score a single room and return its anomaly score and top contributing features.
 */
export function scoreRoom(room, seed = ASSUMPTIONS.randomSeed, lang = 'en') {
  const { forest, stats } = getTrainedModel(seed)
  const raw = extractRoomFeatures(room)
  const scaled = standardize(raw, stats)
  const score = Number(forest.score(scaled).toFixed(3))

  const ranked = FEATURE_META.map((meta, idx) => ({
    key: meta.key,
    label: meta.format(raw[idx], lang),
    raw: raw[idx],
    z: scaled[idx],
  }))
    .filter((item) => item.z > 1.8 && item.raw > 0.05)
    .sort((a, b) => b.z - a.z)
    .slice(0, 3)

  return {
    roomId: room.id,
    score,
    isAnomaly: score >= ASSUMPTIONS.anomalyScoreThreshold,
    topFeatures: ranked.map((item) => item.label),
    featureKeys: ranked.map((item) => item.key),
  }
}

/**
 * Score all rooms and return anomaly records for flagged rooms (preserving existing
 * acknowledged status and explanations when already recorded).
 */
export function detectAnomalies(rooms, currentTime, existingAnomalies = [], lang = 'en') {
  const byRoom = new Map(existingAnomalies.map((item) => [item.roomId, item]))
  const results = []

  for (const room of rooms) {
    const evaluation = scoreRoom(room, ASSUMPTIONS.randomSeed, lang)
    if (!evaluation.isAnomaly) continue

    const previous = byRoom.get(room.id)
    results.push({
      id: previous?.id || `anom-${room.id}`,
      roomId: room.id,
      roomName: room.name,
      time: previous?.time || currentTime,
      score: evaluation.score,
      topFeatures: evaluation.topFeatures,
      featureKeys: evaluation.featureKeys,
      explanation: previous?.explanation || '',
      explanationSource: previous?.explanationSource || 'template',
      status: previous?.status === 'acknowledged' ? 'acknowledged' : 'open',
      notified:
        lang === 'tr'
          ? 'Tesis ekibine bildirildi (simülasyon)'
          : 'Facilities notified (simulated)',
    })
  }

  return results.sort((a, b) => b.score - a.score)
}
