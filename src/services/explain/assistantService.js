/**
 * Local AI question-answering assistant grounded strictly in live simulated data.
 * The deterministic engine (Student Finder, Isolation Forest, Impact, room state)
 * decides all facts and numbers; the small local Ollama model only phrases the answer.
 * Falls back cleanly to the grounded template sentence if Ollama is offline.
 */

import { getLocalizedBuildingName, TRANSLATIONS } from '../../i18n/translations.js'
import { ASSUMPTIONS } from '../config.js'
import { cleanModelText } from './explainService.js'

const assistantCache = new Map()

function parseBreakMinutes(text) {
  const match = text.match(/\b(\d{1,2})\s*(?:-|\s)?(?:min|mins|minute|minutes|dk|dakika|dakikalık|m\b)/i)
  if (match) {
    const n = Number(match[1])
    if (Number.isInteger(n) && n >= 1 && n <= 60) return n
  }
  const bare = text.match(/\b(5|10|15|20|30|45|60)\b/)
  if (bare) return Number(bare[1])
  if (/\b(short|quick|brief|tiny|kısa|kisa)\b/i.test(text)) return 5
  return 15
}

function parseBuildingId(text) {
  const lower = text.toLocaleLowerCase('tr')
  if (
    lower.includes('east') ||
    lower.includes('annex') ||
    lower.includes('pine') ||
    lower.includes('doğu') ||
    lower.includes('dogu') ||
    lower.includes('ek bina')
  ) {
    return 'b-east'
  }
  if (
    lower.includes('central') ||
    lower.includes('atrium') ||
    lower.includes('olive') ||
    lower.includes('merkez') ||
    lower.includes('atriyum')
  ) {
    return 'b-central'
  }
  return 'b-north'
}

function findMentionedRoom(text, rooms) {
  const lower = text.toLowerCase()
  return (
    rooms.find((r) => lower.includes(r.name.toLowerCase())) ||
    rooms.find((r) => {
      const code = r.name.split(' ')[1]
      return code && new RegExp(`\\b${code}\\b`).test(lower)
    }) ||
    null
  )
}

/**
 * Ground a user's natural-language question against live simulation state.
 * Returns { intent, facts, items } where items are compact UI chips (rooms/alerts).
 */
export function groundQuestion({
  question,
  role,
  rooms,
  anomalies,
  findRoomsFn,
  impact,
  clock,
  buildings,
  lang = 'en',
}) {
  const isTr = lang === 'tr'
  const lower = question.toLocaleLowerCase('tr')
  const isStaff = role === 'staff'
  const stages = (TRANSLATIONS[lang] || TRANSLATIONS.en).stages

  // 1. Specific room status lookup
  const mentioned = findMentionedRoom(question, rooms)
  if (
    mentioned &&
    !/\b(best|find|recommend|alternative|en iyi|bul|öner|oner|alternatif)\b/i.test(lower)
  ) {
    const free = Math.max(0, mentioned.capacity - mentioned.occupancy.people)
    const bName = getLocalizedBuildingName(mentioned.building, mentioned.buildingName, lang)
    const stageLabel = stages[mentioned.stage] || mentioned.stage

    if (isTr) {
      const stayNote = mentioned.activeStay
        ? ` Aktif Kal modu var (${mentioned.activeStay.remainingMinutes} dk kaldı).`
        : ''
      const mismatchNote = mentioned.occupancy.mismatch
        ? ` Not: kapı sayacı (${mentioned.occupancy.people}) ile Wi-Fi tahmini (~${Math.round(mentioned.occupancy.wifiEstimatedPeople)}) uyuşmuyor.`
        : ''
      const facts = `${mentioned.name} odası (${bName}, Kat ${mentioned.floor}) şu anda ${stageLabel} aşamasında, ${mentioned.occupancy.people}/${mentioned.capacity} kişi (${free} boş koltuk) bulunuyor ve ${mentioned.totalKw.toFixed(2)} kW tüketiyor.${stayNote}${mismatchNote}`
      return {
        intent: 'room-status',
        facts,
        items: [
          {
            title: `Oda ${mentioned.name}`,
            subtitle: `${bName} · ${stageLabel}`,
            badge: `${free} boş · ${mentioned.totalKw.toFixed(2)} kW`,
          },
        ],
      }
    }

    const stayNote = mentioned.activeStay
      ? ` It has an active Stay override with ${mentioned.activeStay.remainingMinutes} min left.`
      : ''
    const mismatchNote = mentioned.occupancy.mismatch
      ? ` Note: door counter (${mentioned.occupancy.people}) and Wi-Fi estimate (~${Math.round(mentioned.occupancy.wifiEstimatedPeople)}) disagree.`
      : ''
    const facts = `Room ${mentioned.name} (${bName}, floor ${mentioned.floor}) is currently in the ${mentioned.stage} stage with ${mentioned.occupancy.people}/${mentioned.capacity} people (${free} free seats) and drawing ${mentioned.totalKw.toFixed(2)} kW.${stayNote}${mismatchNote}`
    return {
      intent: 'room-status',
      facts,
      items: [
        {
          title: `Room ${mentioned.name}`,
          subtitle: `${bName} · ${mentioned.stage}`,
          badge: `${free} free · ${mentioned.totalKw.toFixed(2)} kW`,
        },
      ],
    }
  }

  // 2. Alerts / anomalies / problems
  if (
    /(alerts?|anomal|problems?|cris[ie]s|issues?|wrong|faults?|stuck|mismatch|broken|flag|alarms?|uyarı|uyari|sorun|kriz|arıza|ariza|hata|uyuşmaz|uyusmaz)/i.test(
      lower,
    )
  ) {
    if (!isStaff) {
      return {
        intent: 'alerts-restricted',
        facts: isTr
          ? 'Ayrıntılı oda uyarıları yalnızca tesis personeline açıktır. Öğrenci olarak en iyi boş çalışma odasını bulmamı veya belirli bir odanın durumunu kontrol etmemi isteyebilirsiniz.'
          : 'Detailed room alerts are visible only to facilities staff. As a student, you can ask me to find the best open study room or check a specific room.',
        items: [],
      }
    }
    const openAlerts = anomalies.filter((a) => a.status === 'open')
    if (openAlerts.length === 0) {
      return {
        intent: 'alerts',
        facts: isTr
          ? `Saat ${clock.time} itibarıyla 0 açık uyarı var (${anomalies.length} onaylanmış). Tüm odalar normal çalışıyor veya zaten incelendi.`
          : `There are currently 0 open alerts at ${clock.time} (${anomalies.length} acknowledged). All rooms are operating normally or already reviewed.`,
        items: [],
      }
    }
    const top = openAlerts[0]
    const names = openAlerts.map((a) => a.roomName).join(', ')
    const facts = isTr
      ? `Saat ${clock.time} itibarıyla ${openAlerts.length} açık simüle uyarı var: ${names}. En öncelikli uyarı ${top.roomName} (%${Math.round(top.score * 100)} güven) — ${top.topFeatures[0] || 'olağan dışı okuma'}.`
      : `There are ${openAlerts.length} open simulated alerts at ${clock.time}: ${names}. The highest-priority alert is ${top.roomName} (confidence ${Math.round(top.score * 100)}%) — ${top.topFeatures[0] || 'unusual reading'}.`
    return {
      intent: 'alerts',
      facts,
      items: openAlerts.slice(0, 3).map((a) => ({
        title: isTr ? `Oda ${a.roomName}` : `Room ${a.roomName}`,
        subtitle: a.topFeatures[0] || (isTr ? 'Olağan dışı okuma' : 'Unusual reading'),
        badge: isTr
          ? `%${Math.round(a.score * 100)} · açık`
          : `${Math.round(a.score * 100)}% · open`,
      })),
    }
  }

  // 3. Power / energy / savings / impact
  if (
    /(power|energy|kwh?|sav(?:e|ing|ings)|co2|electric|usage|consumption|impact|highest|most|waste|güç|guc|enerji|tasarruf|elektrik|tüketim|tuketim|harc|etki|israf|en çok|en cok)/i.test(
      lower,
    )
  ) {
    const totalKw = rooms.reduce((sum, r) => sum + r.totalKw, 0)
    const sorted = [...rooms].sort((a, b) => b.totalKw - a.totalKw)
    const highest = sorted[0]
    const facts = isTr
      ? `Saat ${clock.time} itibarıyla ${rooms.length} simüle odanın toplamı ${totalKw.toFixed(2)} kW tüketiyor; en yüksek tüketim ${highest.totalKw.toFixed(2)} kW ile ${highest.name} odasında. Tahmini günlük tasarruf ${impact.savings.kwhPerDay} kWh (%${impact.savings.percent}, yaklaşık ${impact.savings.co2eKgPerDay} kg CO2e/gün).`
      : `At ${clock.time}, all ${rooms.length} simulated rooms are drawing ${totalKw.toFixed(2)} kW total, with ${highest.name} using the most at ${highest.totalKw.toFixed(2)} kW. Estimated savings are ${impact.savings.kwhPerDay} kWh/day (${impact.savings.percent}%, about ${impact.savings.co2eKgPerDay} kg CO2e/day).`
    return {
      intent: 'energy',
      facts,
      items: isTr
        ? [
            {
              title: 'Anlık kampüs toplamı',
              subtitle: `En yüksek: ${highest.name} (${highest.totalKw.toFixed(2)} kW)`,
              badge: `${totalKw.toFixed(2)} kW`,
            },
            {
              title: 'Tahmini günlük tasarruf',
              subtitle: `≈ ${impact.savings.co2eKgPerDay} kg CO2e/gün önlendi`,
              badge: `${impact.savings.kwhPerDay} kWh (%${impact.savings.percent})`,
            },
          ]
        : [
            {
              title: 'Campus total now',
              subtitle: `Highest: ${highest.name} (${highest.totalKw.toFixed(2)} kW)`,
              badge: `${totalKw.toFixed(2)} kW`,
            },
            {
              title: 'Estimated daily savings',
              subtitle: `≈ ${impact.savings.co2eKgPerDay} kg CO2e/day avoided`,
              badge: `${impact.savings.kwhPerDay} kWh (${impact.savings.percent}%)`,
            },
          ],
    }
  }

  // 4. Privacy
  if (
    /(privacy|private|personal data|mac address|track|tracking|anonymous|gizlili|mahremiyet|kişisel|kisisel|anonim|takip)/i.test(
      lower,
    )
  ) {
    return {
      intent: 'privacy',
      facts: isTr
        ? 'Hiçbir kişisel veri, isim, hesap veya MAC adresi toplanmaz — kapı sayacı yalnızca sayı üretir, Wi-Fi ise oda başına anonim cihaz sayımı yapar. Dil modeli kampüs içindeki bilgisayarda yerel olarak çalışır, dış servise veri gönderilmez.'
        : 'No personal data, names, accounts, or MAC addresses are collected — the door counter is a number and Wi-Fi is an anonymous device count per room. The language model runs locally on a campus machine, so no data is sent to an outside service.',
      items: [],
    }
  }

  // 4b. Rules / Stay / staged control / projector / fail-safe
  if (
    /(stay|extend|shut|turn off|rules?|polic|projectors?|how does|fail-?safe|stages?|warn|kal |kal buton|kademeli|kapatma|nasıl çalış|nasil calis|kural|projeksiyon|aşama|asama)/i.test(
      lower,
    )
  ) {
    const facts = isTr
      ? `Sistem gücü asla aniden kesmez: boş bir oda ${ASSUMPTIONS.warnMinutes}. dakikada uyarır, ${ASSUMPTIONS.reduceMinutes}. dakikada gücü azaltır ve ${ASSUMPTIONS.offMinutes}. dakikada kapatır (projeksiyonlar önce bekleme modunda soğur). İçerideki herkes 15, 30, 60 veya 120 dakika için Kal butonuna basabilir; kontrolcü hata verirse cihazlar açık kalır.`
      : `The system never cuts power instantly: an empty room warns at ${ASSUMPTIONS.warnMinutes} min, reduces at ${ASSUMPTIONS.reduceMinutes} min, and switches off at ${ASSUMPTIONS.offMinutes} min (projectors cool to standby first). Anyone inside can press Stay for 15, 30, 60, or 120 minutes, and if the controller errors, devices stay on.`
    return {
      intent: 'rules',
      facts,
      items: [],
    }
  }

  // 5. Find / best study room
  if (
    !isStaff ||
    /(rooms?|study|seats?|quiet|breaks?|find|best|where|free|empty|close|near|walk|open|recommend|oda|çalışma|calisma|koltuk|ara|bul|en iyi|yakın|yakin|boş|bos|yürü|yuru|öner|oner)/i.test(
      lower,
    )
  ) {
    const breakMinutes = parseBreakMinutes(question)
    const fromBuildingId = parseBuildingId(question)
    const rawBuildingName = buildings.find((b) => b.id === fromBuildingId)?.name || fromBuildingId
    const buildingName = getLocalizedBuildingName(fromBuildingId, rawBuildingName, lang)
    const maxWalk = Math.floor(breakMinutes / 2)
    const matches = findRoomsFn({ breakMinutes, fromBuildingId, lang })

    if (matches.length === 0) {
      return {
        intent: 'finder',
        facts: isTr
          ? `${buildingName} konumundan ${breakMinutes} dakikalık ara için ${maxWalk} dk yürüme mesafesinde boş koltuğu olan açık, konforlu bir çalışma odası yok. Daha uzun bir ara deneyin veya Kuzey Blok ya da Merkez Atriyum’dan arayın.`
          : `No open, comfortable study room with a free seat is within a ${maxWalk}-minute walk of ${buildingName} for a ${breakMinutes}-minute break. Try a longer break or start from North Hall or Central Atrium.`,
        items: [],
      }
    }

    const best = matches[0]
    const bestBuilding = getLocalizedBuildingName(best.building, best.buildingName, lang)
    if (isTr) {
      const extra =
        matches.length > 1
          ? ` (Toplam ${matches.length} ulaşılabilir oda; enerji tasarrufu için önce hâlihazırda kullanılanlar, sonra en kısa yürüyüş süresi sıralandı.)`
          : ''
      const facts = `${buildingName} konumundan ${breakMinutes} dk ara için (en fazla ${maxWalk} dk yürüyüş) en iyi seçenek ${bestBuilding} içindeki ${best.name} — ${best.walkMinutes} dk yürüyüş, ${best.freeSeats} boş koltuk (${best.occupied}/${best.capacity} dolu).${extra}`
      return {
        intent: 'finder',
        facts,
        items: matches.slice(0, 3).map((r, idx) => ({
          title: `${idx === 0 ? '★ ' : ''}Oda ${r.name}`,
          subtitle: `${getLocalizedBuildingName(r.building, r.buildingName, lang)}, Kat ${r.floor}`,
          badge: `${r.walkMinutes} dk · ${r.freeSeats} boş`,
        })),
      }
    }

    const extra =
      matches.length > 1
        ? ` (${matches.length} reachable rooms total, ranked by already-occupied first to save energy, then shortest walk.)`
        : ''
    const facts = `For a ${breakMinutes}-minute break from ${buildingName} (up to ${maxWalk} min walk), the best option is ${best.name} in ${bestBuilding} — ${best.walkMinutes} min walk with ${best.freeSeats} free seats (${best.occupied}/${best.capacity} occupied).${extra}`
    return {
      intent: 'finder',
      facts,
      items: matches.slice(0, 3).map((r, idx) => ({
        title: `${idx === 0 ? '★ ' : ''}Room ${r.name}`,
        subtitle: `${getLocalizedBuildingName(r.building, r.buildingName, lang)}, floor ${r.floor}`,
        badge: `${r.walkMinutes} min · ${r.freeSeats} free`,
      })),
    }
  }

  // 6. Staff general overview
  const totalKw = rooms.reduce((sum, r) => sum + r.totalKw, 0)
  const totalPeople = rooms.reduce((sum, r) => sum + r.occupancy.people, 0)
  const openCount = anomalies.filter((a) => a.status === 'open').length
  const facts = isTr
    ? `Saat ${clock.time} itibarıyla ${rooms.length} simüle odada ${totalPeople} kişi bulunuyor, toplam ${totalKw.toFixed(2)} kW tüketiliyor ve ${openCount} açık uyarı var. Bana uyarılar, güç tüketimi, belirli bir oda veya en iyi çalışma odası hakkında sorabilirsiniz.`
    : `At ${clock.time}, ${totalPeople} people are inside ${rooms.length} simulated rooms drawing ${totalKw.toFixed(2)} kW total, with ${openCount} open alerts. Ask me about alerts, power usage, a specific room, or the best study room.`
  return {
    intent: 'overview',
    facts,
    items: [],
  }
}

/**
 * Phrase grounded facts into a friendly 2-sentence answer using local Ollama.
 * Falls back to the exact grounded facts with source "template" if Ollama is unavailable.
 */
export async function phraseAssistantAnswer({ question, grounded, lang = 'en' }) {
  const fallback = {
    text: grounded.facts,
    source: 'template',
    intent: grounded.intent,
    items: grounded.items,
  }

  if (typeof fetch !== 'function') return fallback

  // Tiny 0.5B-1.5B models frequently echo instructions in Turkish; return the grounded Turkish answer directly
  const isTinyModel = /:(?:0\.5b|1b|1\.5b)\b/i.test(ASSUMPTIONS.ollamaModel || '')
  if (lang === 'tr' && isTinyModel) return fallback

  const cacheKey = `${lang}|${question.trim().toLowerCase()}|${grounded.facts}`
  if (assistantCache.has(cacheKey)) {
    return {
      text: assistantCache.get(cacheKey),
      source: 'local-model',
      intent: grounded.intent,
      items: grounded.items,
    }
  }

  const prompt =
    lang === 'tr'
      ? [
          'Answer the question in 2 short, natural Turkish sentences using ONLY the verified facts below.',
          'Keep every room name and number exact. Output ONLY the Turkish answer.',
          `Question: ${question}`,
          `Verified facts: ${grounded.facts}`,
          'Turkish answer:',
        ].join('\n')
      : [
          'Answer the user question in 2 short, friendly, plain-English sentences using ONLY the verified facts below.',
          'Keep every number and room name exact. Do not invent rooms or numbers. No bullet points, no markdown, no spaces inside decimal numbers.',
          `Question: ${question}`,
          `Verified facts: ${grounded.facts}`,
          'Answer:',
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
        keep_alive: '30m',
        options: {
          num_predict: 110,
          temperature: 0.2,
          stop: ['\n\n'],
        },
      }),
      signal: controller?.signal,
    })

    if (!response.ok) return fallback
    const payload = await response.json()
    const raw = typeof payload?.response === 'string' ? payload.response.trim() : ''
    const text = cleanModelText(raw, 2)
    if (!text || text.length < 20) return fallback

    assistantCache.set(cacheKey, text)
    return {
      text,
      source: 'local-model',
      intent: grounded.intent,
      items: grounded.items,
    }
  } catch {
    return fallback
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId)
  }
}
