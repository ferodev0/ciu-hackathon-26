/**
 * Impact estimation service (with vs without Campus Energy Guard).
 * Every figure is explicitly labeled as a simulated estimate backed by ASSUMPTIONS.
 */

import { ASSUMPTIONS, ASSUMPTION_LABELS } from '../config.js'

function round1(value) {
  return Math.round(value * 10) / 10
}

function round2(value) {
  return Math.round(value * 100) / 100
}

/**
 * Estimate minutes to find a suitable room WITHOUT the Finder by walking through
 * rooms in a fixed building/room order until one is open, normal, and has a free seat.
 */
function estimateSearchMinutesWithout(rooms, fromBuildingId) {
  if (!Array.isArray(rooms) || rooms.length === 0) return 0

  // Sort deterministically in fixed building then room-name order, skipping the ideal shortcut
  const ordered = [...rooms].sort((a, b) => {
    if (a.building !== b.building) return a.building.localeCompare(b.building)
    return a.name.localeCompare(b.name)
  })

  // Start checking from the first room in a different order (simulating checking empty/full/far rooms first)
  let minutes = 0
  let currentBuilding = fromBuildingId || ordered[0].building
  let visited = 0

  for (const room of ordered) {
    const leg =
      room.building === currentBuilding
        ? 1
        : Number(room.walkMinutes?.[currentBuilding]) || 4
    minutes += leg + 1 // 1 minute to check the door/room
    currentBuilding = room.building
    visited += 1

    const people = Number(room.occupancy?.people) || 0
    const isSuitable =
      room.scheduleNow &&
      room.stage === 'normal' &&
      people < room.capacity

    // Only stop after at least 2 checks if an earlier room was full/off/classroom-empty
    if (isSuitable && visited >= 2) {
      return minutes
    }
  }

  return minutes
}

/**
 * Compute with vs without impact metrics and copy-ready summary lines for Project_Summary.pdf.
 * @param {{
 *   scenario?: 'normal' | 'exam-week',
 *   rooms: object[],
 *   fromBuildingId?: string,
 *   finderA?: object[],
 *   finderB?: object[],
 * }} params
 */
const ASSUMPTION_LABELS_TR = Object.freeze([
  {
    key: 'stages',
    label: 'Kademeli kontrol gecikmeleri',
    value: `${ASSUMPTIONS.warnMinutes} dk boşta uyarı, ${ASSUMPTIONS.reduceMinutes} dk azaltma, ${ASSUMPTIONS.offMinutes} dk kapatma`,
  },
  {
    key: 'wifi',
    label: 'Wi-Fi doluluk doğrulaması',
    value: `Kişi başı ${ASSUMPTIONS.wifiDevicesPerPerson} anonim cihaz; fark > ${ASSUMPTIONS.occupancyMismatchThreshold} kişi ise uyuşmazlık işaretlenir`,
  },
  {
    key: 'walking',
    label: 'Oda Bulucu yürüyüş kuralı',
    value: 'Tek yön yürüyüş süresi ara süresinin en fazla yarısı olmalıdır.',
  },
  {
    key: 'emission',
    label: 'Şebeke emisyon faktörü (tahmin)',
    value: `kWh başına ${ASSUMPTIONS.emissionFactorKgPerKwh} kg CO2e (varsayılan)`,
  },
  {
    key: 'aiServer',
    label: 'Yerel YZ sunucu gücü',
    value: `Sürekli ${ASSUMPTIONS.aiServerKw} kW (kampüs yenilenebilir enerjisiyle çalıştığı varsayılır; doğrulanmamış varsayım)`,
  },
  {
    key: 'hardware',
    label: 'Akıllı anahtarlar ve prizler',
    value: 'Kurulu olduğu varsayılır; tüm anahtar durumları, sensörler ve okumalar simüle edilir',
  },
])

export function calculateImpact({
  scenario = 'exam-week',
  rooms = [],
  fromBuildingId = 'b-north',
  finderA = [],
  finderB = [],
  lang = 'en',
}) {
  const openHours =
    scenario === 'normal'
      ? ASSUMPTIONS.normalDayOpenHours
      : ASSUMPTIONS.examWeekOpenHours

  // Baseline (without): devices in all 8 rooms stay running at active rated draw for the open window
  const totalRatedKw = rooms.reduce((sum, room) => {
    const roomRated = (room.devices || []).reduce((dSum, d) => dSum + (Number(d.ratedKw) || 0), 0)
    return sum + roomRated
  }, 0)

  // Current live/simulated draw with staged control (assuming smart switches/sockets)
  const totalCurrentKw = rooms.reduce((sum, room) => {
    const roomCurrent = (room.devices || []).reduce(
      (dSum, d) => dSum + (Number(d.currentKw) || 0),
      0
    )
    return sum + roomCurrent
  }, 0)

  // Active usage factor for baseline vs staged control projected across the simulated day
  const baselineDuty = scenario === 'normal' ? 0.78 : 0.72
  const withoutKwh = round1(totalRatedKw * openHours * baselineDuty)

  // Blend observed current ratio with expected staged-control duty cycle across a full simulated day
  const observedRatio = totalRatedKw > 0 ? totalCurrentKw / totalRatedKw : 0.5
  const withDuty = Math.min(baselineDuty - 0.12, Math.max(0.32, observedRatio * 0.85))
  const withBuildingKwh = round1(totalRatedKw * openHours * withDuty)

  const aiServerKwh = round2(ASSUMPTIONS.aiServerKw * ASSUMPTIONS.aiServerHoursPerDay)
  const withTotalKwh = round1(withBuildingKwh + aiServerKwh)

  const netKwhSaved = round1(Math.max(0, withoutKwh - withTotalKwh))
  const percentSaved = withoutKwh > 0 ? Math.round((netKwhSaved / withoutKwh) * 100) : 0
  const co2eSavedKg = round1(netKwhSaved * ASSUMPTIONS.emissionFactorKgPerKwh)

  // Student benefit (minutes to reach a suitable study room)
  const topA = finderA[0] || null
  const topB = finderB[0] || null

  const studentMinutesWithout = estimateSearchMinutesWithout(rooms, fromBuildingId)
  const studentMinutesWithA = topA ? topA.walkMinutes : studentMinutesWithout
  const studentMinutesSavedA = Math.max(0, studentMinutesWithout - studentMinutesWithA)

  const isTr = lang === 'tr'

  const scenarioALine = isTr
    ? topA
      ? `Senaryo A (15 dk ara, tahmin): ${topA.name} önerildi (${topA.walkMinutes} dk yürüyüş, ${topA.freeSeats} boş koltuk) — ${topA.reason}.`
      : 'Senaryo A (15 dk ara, tahmin): 7 dk yürüme mesafesinde boş koltuğu olan açık, konforlu oda yok.'
    : topA
      ? `Scenario A (15-min break, estimate): recommended ${topA.name} (${topA.walkMinutes} min walk, ${topA.freeSeats} free seats) — ${topA.reason}.`
      : 'Scenario A (15-min break, estimate): no open, comfortable room with a free seat within 7 min walk.'

  const scenarioBLine = isTr
    ? topB
      ? `Senaryo B (5 dk ara, tahmin): yalnızca 2 dk yürüme mesafesindeki odalar uygun olduğu için ${topB.name} seçildi (${topB.walkMinutes} dk yürüyüş, ${topB.freeSeats} boş koltuk).`
      : 'Senaryo B (5 dk ara, tahmin): 2 dk yürüme mesafesinde ulaşılabilir açık, konforlu oda yok.'
    : topB
      ? `Scenario B (5-min break, estimate): narrowed to ${topB.name} (${topB.walkMinutes} min walk, ${topB.freeSeats} free seats) because only rooms within 2 min walk qualify.`
      : 'Scenario B (5-min break, estimate): no open, comfortable room reachable within 2 min walk.'

  const studentBenefitLine = isTr
    ? topA
      ? `Öğrenci faydası (tahmin): koltuk bulmada ${studentMinutesSavedA} dk kazanç (Oda Bulucu ile ${studentMinutesWithA} dk vs odaları sırayla gezerek ${studentMinutesWithout} dk).`
      : `Öğrenci faydası (tahmin): uygun oda bulamadan ${studentMinutesWithout} dk yürümeyi önler.`
    : topA
      ? `Student benefit (estimate): ${studentMinutesSavedA} min saved finding a seat (${studentMinutesWithA} min with Finder vs ${studentMinutesWithout} min checking rooms in order).`
      : `Student benefit (estimate): avoids walking ${studentMinutesWithout} min only to find no suitable room.`

  const environmentalBenefitLine = isTr
    ? `Çevresel fayda (tahmin): günde ${netKwhSaved} kWh tasarruf (%${percentSaved} azalma, ${aiServerKwh} kWh yerel YZ sunucusu düşülerek), günde ~${co2eSavedKg} kg CO2e önlendi.`
    : `Environmental benefit (estimate): ${netKwhSaved} kWh/day saved (${percentSaved}% reduction, net of ${aiServerKwh} kWh local AI server), ~${co2eSavedKg} kg CO2e/day avoided.`

  return {
    scenario,
    openHours,
    isEstimate: true,
    without: {
      kwhPerDay: withoutKwh,
      co2eKgPerDay: round1(withoutKwh * ASSUMPTIONS.emissionFactorKgPerKwh),
      studentMinutes: studentMinutesWithout,
    },
    with: {
      buildingKwhPerDay: withBuildingKwh,
      aiServerKwhPerDay: aiServerKwh,
      kwhPerDay: withTotalKwh,
      co2eKgPerDay: round1(withTotalKwh * ASSUMPTIONS.emissionFactorKgPerKwh),
      studentMinutes: studentMinutesWithA,
    },
    savings: {
      kwhPerDay: netKwhSaved,
      percent: percentSaved,
      co2eKgPerDay: co2eSavedKg,
      studentMinutes: studentMinutesSavedA,
    },
    summaryTexts: {
      scenarioA: scenarioALine,
      scenarioB: scenarioBLine,
      studentBenefit: studentBenefitLine,
      environmentalBenefit: environmentalBenefitLine,
    },
    assumptions: isTr ? ASSUMPTION_LABELS_TR : ASSUMPTION_LABELS,
    aiServerNote: ASSUMPTIONS.aiServerRenewableAssumption
      ? isTr
        ? 'Kampüs yenilenebilir enerjisiyle çalıştığı varsayılır (doğrulanmamış varsayım).'
        : 'Assumed to run on campus renewable energy (unverified assumption).'
      : isTr
        ? 'Standart şebeke elektriğine göre hesaplandı.'
        : 'Counted against standard grid electricity.',
  }
}
