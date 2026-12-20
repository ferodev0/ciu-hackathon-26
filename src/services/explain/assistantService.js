/**
 * Local AI question-answering assistant grounded strictly in live simulated data.
 * The deterministic engine (Student Finder, Isolation Forest, Impact, room state)
 * decides all facts and numbers; the small local Ollama model only phrases the answer.
 * Falls back cleanly to the grounded template sentence if Ollama is offline.
 */

import { ASSUMPTIONS } from '../config.js'
import { cleanModelText } from './explainService.js'
import { markOllamaDown, ollamaAvailable } from './ollamaState.js'

const assistantCache = new Map()

function parseBreakMinutes(text) {
  const match = text.match(/\b(\d{1,2})\s*(?:-|\s)?(?:min|mins|minute|minutes|m\b)/i)
  if (match) {
    const n = Number(match[1])
    if (Number.isInteger(n) && n >= 1 && n <= 60) return n
  }
  const bare = text.match(/\b(5|10|15|20|30|45|60)\b/)
  if (bare) return Number(bare[1])
  if (/\b(short|quick|brief|tiny)\b/i.test(text)) return 5
  return 15
}

function parseBuildingId(text) {
  const lower = text.toLowerCase()
  if (lower.includes('east') || lower.includes('annex') || lower.includes('pine')) return 'b-east'
  if (lower.includes('central') || lower.includes('atrium') || lower.includes('olive')) return 'b-central'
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
export function groundQuestion({ question, role, rooms, anomalies, findRoomsFn, impact, clock, buildings }) {
  const lower = question.toLowerCase()
  const isStaff = role === 'staff'

  // 1. Specific room status lookup
  const mentioned = findMentionedRoom(question, rooms)
  if (mentioned && !/\b(best|find|recommend|alternative)\b/i.test(lower)) {
    const free = Math.max(0, mentioned.capacity - mentioned.occupancy.people)
    const stayNote = mentioned.activeStay
      ? ` It has an active Stay override with ${mentioned.activeStay.remainingMinutes} min left.`
      : ''
    const mismatchNote = mentioned.occupancy.mismatch
      ? ` Note: door counter (${mentioned.occupancy.people}) and Wi-Fi estimate (~${Math.round(mentioned.occupancy.wifiEstimatedPeople)}) disagree.`
      : ''
    const facts = `Room ${mentioned.name} (${mentioned.buildingName}, floor ${mentioned.floor}) is currently in the ${mentioned.stage} stage with ${mentioned.occupancy.people}/${mentioned.capacity} people (${free} free seats) and drawing ${mentioned.totalKw.toFixed(2)} kW.${stayNote}${mismatchNote}`
    return {
      intent: 'room-status',
      facts,
      items: [
        {
          title: `Room ${mentioned.name}`,
          subtitle: `${mentioned.buildingName} · ${mentioned.stage}`,
          badge: `${free} free · ${mentioned.totalKw.toFixed(2)} kW`,
        },
      ],
    }
  }

  // 2. Alerts / anomalies / problems
  if (/\b(alerts?|anomal|problems?|cris[ie]s|issues?|wrong|faults?|stuck|mismatch|broken|flag|alarms?)/i.test(lower)) {
    if (!isStaff) {
      return {
        intent: 'alerts-restricted',
        facts:
          'Detailed room alerts are visible only to facilities staff. As a student, you can ask me to find the best open study room or check a specific room.',
        items: [],
      }
    }
    const openAlerts = anomalies.filter((a) => a.status === 'open')
    if (openAlerts.length === 0) {
      return {
        intent: 'alerts',
        facts: `There are currently 0 open alerts at ${clock.time} (${anomalies.length} acknowledged). All rooms are operating normally or already reviewed.`,
        items: [],
      }
    }
    const top = openAlerts[0]
    const names = openAlerts.map((a) => a.roomName).join(', ')
    const facts = `There are ${openAlerts.length} open simulated alerts at ${clock.time}: ${names}. The highest-priority alert is ${top.roomName} (confidence ${Math.round(top.score * 100)}%) — ${top.topFeatures[0] || 'unusual reading'}.`
    return {
      intent: 'alerts',
      facts,
      items: openAlerts.slice(0, 3).map((a) => ({
        title: `Room ${a.roomName}`,
        subtitle: a.topFeatures[0] || 'Unusual reading',
        badge: `${Math.round(a.score * 100)}% · open`,
      })),
    }
  }

  // 3. Power / energy / savings / impact
  if (/\b(power|energy|kwh?|sav(?:e|ing|ings)|co2|electric|usage|consumption|impact|highest|most|waste)/i.test(lower)) {
    const totalKw = rooms.reduce((sum, r) => sum + r.totalKw, 0)
    const sorted = [...rooms].sort((a, b) => b.totalKw - a.totalKw)
    const highest = sorted[0]
    const facts = `At ${clock.time}, all ${rooms.length} simulated rooms are drawing ${totalKw.toFixed(2)} kW total, with ${highest.name} using the most at ${highest.totalKw.toFixed(2)} kW. Estimated savings are ${impact.savings.kwhPerDay} kWh/day (${impact.savings.percent}%, about ${impact.savings.co2eKgPerDay} kg CO2e/day).`
    return {
      intent: 'energy',
      facts,
      items: [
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
  if (/\b(privacy|private|personal data|mac address|track|tracking|anonymous)\b/i.test(lower)) {
    return {
      intent: 'privacy',
      facts:
        'No personal data, names, accounts, or MAC addresses are collected — the door counter is a number and Wi-Fi is an anonymous device count per room. The language model runs locally on a campus machine, so no data is sent to an outside service.',
      items: [],
    }
  }

  // 4b. Rules / Stay / staged control / projector / fail-safe
  if (/\b(stay|extend|shut|turn off|rules?|polic|projectors?|how does|privacy|fail-?safe|stages?|warn)/i.test(lower)) {
    const facts = `The system never cuts power instantly: an empty room warns at ${ASSUMPTIONS.warnMinutes} min, reduces at ${ASSUMPTIONS.reduceMinutes} min, and switches off at ${ASSUMPTIONS.offMinutes} min (projectors cool to standby first). Anyone inside can press Stay for 15, 30, 60, or 120 minutes, and if the controller errors, devices stay on.`
    return {
      intent: 'rules',
      facts,
      items: [],
    }
  }

  // 5. Find / best study room (also default for student questions mentioning study/seat/break)
  if (
    !isStaff ||
    /\b(rooms?|study|seats?|quiet|breaks?|find|best|where|free|empty|close|near|walk|open|recommend)/i.test(lower)
  ) {
    const breakMinutes = parseBreakMinutes(question)
    const fromBuildingId = parseBuildingId(question)
    const buildingName = buildings.find((b) => b.id === fromBuildingId)?.name || fromBuildingId
    const maxWalk = Math.floor(breakMinutes / 2)
    const matches = findRoomsFn({ breakMinutes, fromBuildingId })

    if (matches.length === 0) {
      return {
        intent: 'finder',
        facts: `No open, comfortable study room with a free seat is within a ${maxWalk}-minute walk of ${buildingName} for a ${breakMinutes}-minute break. Try a longer break or start from North Hall or Central Atrium.`,
        items: [],
      }
    }

    const best = matches[0]
    const extra = matches.length > 1 ? ` (${matches.length} reachable rooms total, ranked by already-occupied first to save energy, then shortest walk.)` : ''
    const facts = `For a ${breakMinutes}-minute break from ${buildingName} (up to ${maxWalk} min walk), the best option is ${best.name} in ${best.buildingName} — ${best.walkMinutes} min walk with ${best.freeSeats} free seats (${best.occupied}/${best.capacity} occupied).${extra}`
    return {
      intent: 'finder',
      facts,
      items: matches.slice(0, 3).map((r, idx) => ({
        title: `${idx === 0 ? '★ ' : ''}Room ${r.name}`,
        subtitle: `${r.buildingName}, floor ${r.floor}`,
        badge: `${r.walkMinutes} min · ${r.freeSeats} free`,
      })),
    }
  }

  // 6. Staff general overview
  const totalKw = rooms.reduce((sum, r) => sum + r.totalKw, 0)
  const totalPeople = rooms.reduce((sum, r) => sum + r.occupancy.people, 0)
  const openCount = anomalies.filter((a) => a.status === 'open').length
  const facts = `At ${clock.time}, ${totalPeople} people are inside ${rooms.length} simulated rooms drawing ${totalKw.toFixed(2)} kW total, with ${openCount} open alerts. Ask me about alerts, power usage, a specific room, or the best study room.`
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
export async function phraseAssistantAnswer({ question, grounded }) {
  const fallback = {
    text: grounded.facts,
    source: 'template',
    intent: grounded.intent,
    items: grounded.items,
  }

  if (typeof fetch !== 'function' || !ollamaAvailable()) return fallback

  const cacheKey = `${question.trim().toLowerCase()}|${grounded.facts}`
  if (assistantCache.has(cacheKey)) {
    return {
      text: assistantCache.get(cacheKey),
      source: 'local-model',
      intent: grounded.intent,
      items: grounded.items,
    }
  }

  const prompt = [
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
    markOllamaDown()
    return fallback
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId)
  }
}
