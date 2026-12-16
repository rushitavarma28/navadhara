import { pickRequestFor, type RequestContext, type RequestDef } from './npc'
import type { ChatMessage, CitizenProfile, DerivedStats, Settings } from './types'

export interface DialogueCityCtx {
  derived: DerivedStats
  population: number
  stage: number
  playerName: string
  festivalName?: string
  festivalDesc?: string
  activeIssues: { title: string; severity: string; area: string }[]
  recentMilestones: string[]
  weather: string
}

export interface DialogueResult {
  text: string
  topics: string[]
  relationshipDelta: number
  requestDef: RequestDef | null
  source: 'simulated' | 'ai'
}

const pct = (n: number) => `${Math.round(n * 100)}%`

interface Condition {
  label: string
  good: number
  line: (d: DerivedStats) => string
}

function conditions(d: DerivedStats, pop: number): Condition[] {
  const list: Condition[] = [
    { label: 'water supply', good: d.waterCoverage, line: () => `Water coverage is at ${pct(d.waterCoverage)} — taps ${d.waterCoverage >= 0.95 ? 'run steady now' : 'still sputter some mornings'}.` },
    { label: 'electricity', good: d.energyCoverage, line: () => `Power coverage is ${pct(d.energyCoverage)}${d.energyCoverage >= 0.95 ? ', the street lights hold all evening' : ', evenings still flicker a little'} honestly.` },
    { label: 'employment', good: d.employmentRate, line: () => `Jobs are ${pct(d.employmentRate)} where they should be higher — ${d.employmentRate >= 0.7 ? 'thankfully work is finding people' : 'too many of us are still looking'}.` },
    { label: 'road connectivity', good: d.playerConnectivity, line: () => `Roads reach ${pct(d.playerConnectivity)} of the new buildings — ${d.playerUnconnectedCount > 0 ? `${d.playerUnconnectedCount} still stand without a road touching them` : 'every new block is reachable now'}.` },
    { label: 'air quality', good: 1 - d.pollution / 100, line: () => (d.pollution > 55 ? `The air index is ${d.pollution} — the haze is real on this side of town.` : `Air quality is holding at a pollution index of ${d.pollution}, which is livable.`) },
    { label: 'green cover', good: Math.min(1, d.greenCount / 8), line: () => `We have ${d.greenCount} green spaces — ${d.greenCount >= 6 ? 'shade is finally normal on our walks' : 'we could still use more shade'}.` },
  ]
  if (pop > 140) {
    list.push({ label: 'healthcare', good: d.healthCoverage, line: () => `Healthcare coverage is ${pct(d.healthCoverage)} — ${d.healthCoverage >= 0.65 ? 'the hospital queue actually moves' : 'the clinic still turns people away'}.` })
    list.push({ label: 'education', good: d.educationCoverage, line: () => `School coverage is ${pct(d.educationCoverage)}${d.educationCoverage >= 0.65 ? ', and admissions are calmer this year' : ', so parents are anxious about seats'}.` })
  }
  if (pop > 200) {
    list.push({ label: 'public transport', good: d.transitCoverage, line: () => `Transit coverage is ${pct(d.transitCoverage)} — ${d.transitCoverage >= 0.55 ? 'crossing the city is bearable now' : 'crossing the city still eats an hour'}.` })
  }
  return list
}

function worstCondition(ctx: DialogueCityCtx): Condition {
  return [...conditions(ctx.derived, ctx.population)].sort((a, b) => a.good - b.good)[0]
}
function bestCondition(ctx: DialogueCityCtx): Condition {
  return [...conditions(ctx.derived, ctx.population)].sort((a, b) => b.good - a.good)[0]
}

function flavour(citizen: CitizenProfile, text: string, ctx: DialogueCityCtx): string {
  let out = text
  if (citizen.traits.includes('reserved')) {
    const sentences = out.split(/(?<=[.!?])\s+/).filter(Boolean)
    out = sentences.slice(0, 1).join(' ')
    if (!/[.!?]$/.test(out)) out += '.'
  }
  if (citizen.traits.includes('outspoken') && !out.startsWith('Honestly')) out = `Honestly? ${out.charAt(0).toLowerCase()}${out.slice(1)}`
  if (citizen.traits.includes('curious') && !out.trimEnd().endsWith('?')) out = `${out.replace(/[.!]+$/, '')} — don't you think?`
  if (citizen.traits.includes('worried') && ctx.derived.happiness < 55) out = `${out} I just hope the council keeps up.`
  if (citizen.traits.includes('cheerful') && ctx.derived.happiness >= 60 && !out.includes('!')) out = out.replace(/\.$/, '!')
  return out
}

const GENERIC_QUESTIONS: Record<string, string> = {
  parks: 'Do you get time to visit the parks?',
  technology: 'What do you make of all the new tech around us?',
  business: 'Is business picking up on your street?',
  education: 'How are the schools shaping up, in your view?',
  'public health': 'How is healthcare for families here?',
  'public transport': 'How do you find getting across the city?',
  festivals: 'Do you enjoy the city festivals?',
  'street food': 'Have you tried the new stalls near the market?',
  sports: 'Where do people play around here?',
  environment: 'How does the air feel to you these days?',
  roads: 'How are the roads treating you?',
  'community life': 'How is life in the mohalla?',
}

function topicReply(topic: string, citizen: CitizenProfile, ctx: DialogueCityCtx): string | null {
  const d = ctx.derived
  switch (topic) {
    case 'water':
      return `Water is the thing everyone talks about at the tap. We're at ${pct(d.waterCoverage)} coverage — ${d.waterCoverage >= 0.95 ? 'morning pressure is fine these days, genuinely' : 'the tanker uncle is still a celebrity on our lane'}.`
    case 'electricity':
      return `Electricity? Coverage is ${pct(d.energyCoverage)}. ${d.energyCoverage >= 0.95 ? 'Lights hold all evening now; nobody plans around blackouts anymore' : 'On bad evenings the whole block dims at once, you can time your dinner by it'}.`
    case 'roads':
    case 'traffic':
      return d.congested
        ? 'The roads near the centre jam solid at peak hour. More road tiles — or a metro that stops nearby — would give us our evenings back.'
        : `Roads are holding up better lately — ${pct(d.playerConnectivity)} of our new buildings actually touch a road. Congestion is manageable for now.`
    case 'parks':
      return `I love the green corners we have — ${d.greenCount} parks, lawns and trees counted. ${d.greenCount >= 6 ? 'Shade is normal on an afternoon walk now' : 'But honestly, we need more of them woven through the dense blocks'}.`
    case 'hospital':
      return d.typeCounts.hospital
        ? `Healthcare is at ${pct(d.healthCoverage)} coverage with the hospital we built. ${d.healthCoverage >= 0.65 ? 'The queue moves and the ambulance reaches in time' : 'Still, one hospital for this many people means long waits'} — capacity is the story.`
        : `There's no hospital in Navadhara yet, so the little clinic carries everything. Coverage is ${pct(d.healthCoverage)} — please, that is my one big request.`
    case 'school':
      return d.typeCounts.school
        ? `The school is a blessing — coverage is ${pct(d.educationCoverage)}. ${d.educationCoverage >= 0.65 ? 'Admissions are calmer this year' : 'Seats are still tight for the younger ones'}.`
        : `No school in reach yet, so children here study far away or not at all. Education coverage is ${pct(d.educationCoverage)} — families feel that daily.`
    case 'jobs':
      return `Work is at ${pct(d.employmentRate)} employment. ${d.employmentRate >= 0.7 ? 'Shops and workshops are hiring; young people stay' : 'Too many of us look for work beyond the district — jobs close to home would change lives'}.`
    case 'business':
      return `Commerce employs ${d.jobs} people across ${d.commercialCount} commercial places. ${d.commercialCount >= 3 ? 'The bazaar streets finally have a pulse all day' : 'We need more shops and stalls to make the streets earn'}.`
    case 'transport':
      return `Transit coverage is ${pct(d.transitCoverage)}. ${d.transitCoverage >= 0.55 ? 'The metro and EV hubs have genuinely shortened the city' : 'Without a station nearby, crossing town still eats an hour of the day'}.`
    case 'pollution':
      return d.pollution > 55
        ? `The pollution index is ${d.pollution}. You can taste the haze near the works — trees between the factories and homes would help more than speeches.`
        : `Air is at a pollution index of ${d.pollution}, which is livable. Keeping factories at the edge and planting green buffers is working so far.`
    case 'safety':
      return d.typeCounts.police
        ? `Safety coverage is ${pct(d.safetyCoverage)} with the thana watching the wards. ${d.safetyCoverage >= 0.6 ? 'Evenings feel looked-after' : 'The outer lanes could still use a patrol'}.`
        : `There is no police thana yet, so outer lanes feel unwatched after dark. Safety coverage is ${pct(d.safetyCoverage)}.`
    case 'home':
      return `Housing is the tightest thing: ${Math.round(ctx.population)} citizens in ${d.popCap} capacity. ${d.popCap - ctx.population < 40 ? 'We are nearly full — families are doubling up' : 'There is still breathing room, but watch it'}.`
    case 'money':
      return `Net income is ₹${d.netIncome} a tick — ${d.netIncome >= 0 ? 'the treasury is balanced, which shows in the services' : 'the city spends more than it earns right now; commerce would steady the books'}.`
    case 'festival':
      return ctx.festivalName
        ? `The ${ctx.festivalName} mood is everywhere — ${ctx.festivalDesc ? ctx.festivalDesc.split(/[.!]/)[0].toLowerCase() + '. ' : ''}Come by the celebration spots; you will see me there.`
        : 'No festival on right now, but when one comes the whole district pours into the streets. Host one soon — the city needs a reason to dress up.'
    case 'food':
      return `Food is where this city shows off — ${d.commercialCount} markets, food halls and chai ghars. My weakness is a cutting chai after the evening round.`
    case 'future':
      return `Technology is arriving street by street — ${d.techGen} tech points generated a tick. We are at Stage ${ctx.stage} of becoming.`
    default:
      return null
  }
}

const TOPIC_PATTERNS: { topic: string; re: RegExp }[] = [
  { topic: 'water', re: /\b(water|tap|taps|thirst|bucket|tanker)\b/ },
  { topic: 'electricity', re: /\b(power|electric|light|lamp|blackout|voltage|grid)\b/ },
  { topic: 'roads', re: /\b(road|roads|traffic|jam|congestion|street|streets|lane)\b/ },
  { topic: 'parks', re: /\b(park|parks|green|tree|trees|garden|shade|lawn|bench)\b/ },
  { topic: 'hospital', re: /\b(hospital|doctor|clinic|health|medical|ambulance|sick|illness)\b/ },
  { topic: 'school', re: /\b(school|schools|education|study|studies|student|teacher|library|classroom|children|kids)\b/ },
  { topic: 'jobs', re: /\b(job|jobs|work|employment|unemploy|hiring)\b/ },
  { topic: 'business', re: /\b(business|shop|shops|market|bazaar|commerce|trade|stall)\b/ },
  { topic: 'transport', re: /\b(transport|metro|bus|rickshaw|ev hub|commut)\b/ },
  { topic: 'pollution', re: /\b(pollution|polluted|air|haze|smog|factory|factories)\b/ },
  { topic: 'safety', re: /\b(safe|safety|police|thana|crime|patrol)\b/ },
  { topic: 'home', re: /\b(home|house|housing|flat|rent|crowded|capacity|apartment)\b/ },
  { topic: 'money', re: /\b(money|tax|budget|treasury|earn|spend|credits)\b/ },
  { topic: 'festival', re: /\b(festival|celebrat\w*|diwali|holi|navratri|fair|mela)\b/ },
  { topic: 'food', re: /\b(food|chai|eat|dosa|biryani|snack|hungry)\b/ },
  { topic: 'future', re: /\b(future|technology|tech|smart|robot|research)\b/ },
]

export function detectTopics(text: string): string[] {
  const t = text.toLowerCase()
  return TOPIC_PATTERNS.filter((p) => p.re.test(t)).map((p) => p.topic)
}

export function generateReply(
  citizen: CitizenProfile,
  _history: ChatMessage[],
  playerText: string,
  ctx: DialogueCityCtx,
  reqCtx: RequestContext,
  openCheckIds: Set<string>,
): DialogueResult {
  const text = playerText.trim()
  const lower = text.toLowerCase()
  const topics = detectTopics(text)
  const done = (reply: string, extra: Partial<DialogueResult> = {}): DialogueResult => ({
    text: flavour(citizen, reply, ctx),
    topics,
    relationshipDelta: 1,
    requestDef: null,
    source: 'simulated',
    ...extra,
  })

  if (/\b(stupid|idiot|hate you|shut up|useless)\b/.test(lower)) {
    return done(`That was unkind, ${ctx.playerName}. I live here too — complain about the roads instead, at least.`, { relationshipDelta: -6 })
  }
  if (/\b(thank|thanks|shukriya|dhanyavad|great job|well done)\b/.test(lower)) {
    return done(`Anytime. It's good to be heard once in a while.`, { relationshipDelta: 2 })
  }
  if (/\b(bye|goodbye|see you|got to go)\b/.test(lower)) {
    return done(`Take care out there. Come say namaste again when you pass my way.`)
  }
  if (/\b(hi|hello|hey|namaste|namaskar)\b/.test(lower) && text.length < 40) {
    if (citizen.conversations > 0 && citizen.topicsDiscussed.length) {
      return done(`Namaste again, ${ctx.playerName}. Last time we spoke about ${citizen.topicsDiscussed[0]} — anything changed on that front?`)
    }
    return done(`Namaste! ${citizen.name}, ${citizen.occupation.toLowerCase()} from the ${citizen.neighbourhood}. How is the city looking from your side today?`)
  }
  if (/\b(your name|who are you|introduce yourself|about yourself)\b/.test(lower)) {
    return done(`I'm ${citizen.name}, ${citizen.ageLabel}. ${citizen.occupation} — ${citizen.traits.join(' and ')}, mostly. I live in the ${citizen.neighbourhood} and spend my days around ${citizen.interests[0]} and ${citizen.interests[1] ?? 'the mohalla'}.`)
  }
  if (/\b(how old|your age)\b/.test(lower)) return done(`I'm ${citizen.ageLabel}. Old enough to have opinions about this city's roads, young enough to still walk them.`)
  const identityOnly = topics.every((t) => t === 'home' || t === 'jobs')
  if (identityOnly && /\b(where do you live|where is your home|your neighbourhood|your neighborhood)\b/.test(lower)) {
    return done(`I live in the ${citizen.neighbourhood}. ${citizen.homeBuildingId ? 'My building is one of the residential blocks there — follow the smell of pressure cooker at lunch hour' : 'We are still waiting for more homes in our patch'}.`)
  }
  if (identityOnly && /\b(where do you work|your job|what do you do|your occupation)\b/.test(lower)) {
    return citizen.workBuildingId
      ? done(`I'm a ${citizen.occupation.toLowerCase()}. Most of my day happens around my workplace in the district — that's where you'll find me when the routine runs on time.`)
      : done(`I'm a ${citizen.occupation.toLowerCase()} — between home and whoever needs a hand that day. The city keeps finding uses for me.`)
  }
  if (/\b(my name|who am i)\b/.test(lower)) {
    return done(`You are ${ctx.playerName}, the Chief Planner. Half the lane knows it — your name is on every foundation stone and every complaint register.`)
  }
  if (/\b(improve|suggest|request|should build|should do|what.*missing|your concern)\b/.test(lower) || (/\bneed\b/.test(lower) && /\b(you|city|we)\b/.test(lower))) {
    const def = pickRequestFor(citizen, reqCtx, openCheckIds)
    if (def) {
      return done(`Since you ask — ${def.body} If you take it up, I'll spread the word on our lane.`, {
        requestDef: def,
        relationshipDelta: 2,
        topics: topics.includes(def.topic) ? topics : [...topics, def.topic],
      })
    }
    const worst = worstCondition(ctx)
    return done(`Honestly, the ${worst.label} needs the most attention right now. ${worst.line(ctx.derived)} Everything else can breathe a little.`)
  }
  if (/\b(happy|like living|how is (the city|life)|settling|treating you)\b/.test(lower)) {
    const best = bestCondition(ctx)
    const worst = worstCondition(ctx)
    const lead = ctx.population < 60
      ? 'It still feels like a big village becoming a city.'
      : `We're ${Math.round(ctx.population)} citizens now, and it shows on the streets.`
    return done(`${lead} ${best.line(ctx.derived)} The ${worst.label} is where we feel it though — ${worst.line(ctx.derived)}`)
  }
  if (/\b(new|recent|built|improvement|changed|progress)\b/.test(lower)) {
    if (ctx.recentMilestones.length) return done(`You mean like ${ctx.recentMilestones[0].toLowerCase()}? People noticed. Small things quietly become the city.`)
    return done(`Things change slowly here, but they change. The newest blocks are already part of my daily route.`)
  }
  for (const topic of topics) {
    const reply = topicReply(topic, citizen, ctx)
    if (reply) {
      const own = citizen.interests.some((i) => i.toLowerCase().includes(topic))
      return done(reply, { relationshipDelta: own ? 2 : 1 })
    }
  }
  const worst = worstCondition(ctx)
  const lastTopic = citizen.topicsDiscussed[citizen.topicsDiscussed.length - 1]
  const question = GENERIC_QUESTIONS[citizen.interests[0]] ?? 'How is your day going?'
  const memoryBit = lastTopic ? `We talked about ${lastTopic} last time — I still think about it passing your new buildings. ` : ''
  const festivalBit = ctx.festivalName ? `The ${ctx.festivalName} lights make even the ordinary lanes feel dressed up. ` : ''
  return done(`${memoryBit}${festivalBit}From where I stand, the ${worst.label} is the live topic: ${worst.line(ctx.derived)} ${question}`)
}

/* Optional AI provider: only contacted when the player has configured an
   OpenAI-compatible endpoint in Settings. Falls back to the simulated
   engine above, and the UI labels which source answered. */
export async function fetchAiReply(args: {
  settings: Settings
  citizen: CitizenProfile
  history: ChatMessage[]
  ctx: DialogueCityCtx
}): Promise<string | null> {
  const { settings, citizen, history, ctx } = args
  const endpoint = settings.aiEndpoint.trim()
  if (!endpoint) return null
  const url = endpoint.endsWith('/chat/completions') ? endpoint : `${endpoint.replace(/\/$/, '')}/chat/completions`
  const system = [
    'You are a citizen of Navadhara, a futuristic Indian city-builder game. Reply in character, briefly (1-3 sentences), grounded ONLY in the facts below. Never invent buildings or events that are not listed.',
    `Citizen: ${citizen.name}, ${citizen.ageLabel}, ${citizen.occupation}, traits ${citizen.traits.join(', ')}, interests ${citizen.interests.join(', ')}, lives in ${citizen.neighbourhood}. Relationship ${Math.round(citizen.relationship)}/100. Memories: ${citizen.memories.join('; ') || 'none'}.`,
    `City facts: population ${Math.round(ctx.population)}, stage ${ctx.stage}, happiness ${Math.round(ctx.derived.happiness)}%, water ${Math.round(ctx.derived.waterCoverage * 100)}%, power ${Math.round(ctx.derived.energyCoverage * 100)}%, employment ${Math.round(ctx.derived.employmentRate * 100)}%, pollution ${ctx.derived.pollution}, green spaces ${ctx.derived.greenCount}, issues: ${ctx.activeIssues.map((i) => `${i.title} (${i.severity}, ${i.area})`).join('; ') || 'none'}, festival: ${ctx.festivalName ?? 'none'}, recent milestones: ${ctx.recentMilestones.join('; ') || 'none'}.`,
    `The player is ${ctx.playerName}, the Chief Planner. Stay in personality.`,
  ].join('\n')
  const messages = [
    { role: 'system', content: system },
    ...history.slice(-10).map((m) => ({ role: m.role === 'player' ? 'user' : 'assistant', content: m.text })),
  ]
  const ctrl = new AbortController()
  const timer = globalThis.setTimeout(() => ctrl.abort(), 9000)
  try {
    const res = await fetch(url, {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(settings.aiApiKey.trim() ? { Authorization: `Bearer ${settings.aiApiKey.trim()}` } : {}),
      },
      body: JSON.stringify({ model: settings.aiModel.trim() || 'gpt-4o-mini', messages, temperature: 0.8, max_tokens: 240 }),
    })
    if (!res.ok) return null
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] }
    const out = data.choices?.[0]?.message?.content?.trim()
    return out ? out.slice(0, 900) : null
  } catch {
    return null
  } finally {
    globalThis.clearTimeout(timer)
  }
}
