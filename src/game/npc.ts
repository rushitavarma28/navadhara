import { BUILDINGS, getBuildingDef } from './catalog'
import { AVATAR_META } from './constants'
import type {
  AvatarConfig,
  BuildingCategory,
  CitizenProfile,
  CitizenRequest,
  DerivedStats,
  OccupationKind,
  PlacedBuilding,
} from './types'

/* Deterministic identity generation: the same citizen index + city seed
   always produces the same person, so citizens never change identity
   between reloads. Profiles are also persisted in the save. */

export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hashSeed(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

const FEMALE_NAMES = [
  'Aarohi', 'Meera', 'Priya', 'Ananya', 'Kavita', 'Sunita', 'Divya', 'Nisha',
  'Pooja', 'Ritu', 'Shreya', 'Ishita', 'Tanvi', 'Madhuri', 'Lakshmi', 'Gauri',
  'Rekha', 'Farah', 'Sana', 'Zoya', 'Mary', 'Anjali', 'Simran', 'Harleen',
]
const MALE_NAMES = [
  'Aarav', 'Kabir', 'Rohan', 'Vikram', 'Arjun', 'Ramesh', 'Suresh', 'Imran',
  'Rahul', 'Aditya', 'Kiran', 'Manoj', 'Deepak', 'Nikhil', 'Varun', 'Joseph',
  'Harpreet', 'Sameer', 'Ravi', 'Ashok', 'Vijay', 'Omar', 'Dev', 'Tarun',
]

const TRAITS = ['friendly', 'reserved', 'curious', 'practical', 'outspoken', 'calm', 'worried', 'cheerful', 'shy', 'witty']
const INTERESTS = ['parks', 'technology', 'business', 'education', 'public health', 'public transport', 'festivals', 'street food', 'sports', 'environment', 'roads', 'community life']

interface OccupationTemplate {
  kind: OccupationKind
  titles: string[]
  workTypes: string[]
  interests: string[]
  weight: number
}

const OCCUPATIONS: OccupationTemplate[] = [
  { kind: 'student', titles: ['University student', 'School student', 'Design student'], workTypes: ['school'], interests: ['education', 'technology', 'sports'], weight: 3 },
  { kind: 'shopkeeper', titles: ['Shop owner', 'Kirana shopkeeper', 'Bazaar trader', 'Chai stall owner'], workTypes: ['market', 'chai', 'food', 'mall'], interests: ['business', 'community life', 'street food'], weight: 3 },
  { kind: 'office', titles: ['Office employee', 'Bank clerk', 'Startup employee'], workTypes: ['techpark', 'datacenter', 'commercial', 'mall'], interests: ['business', 'public transport', 'technology'], weight: 3 },
  { kind: 'doctor', titles: ['Doctor', 'Nurse', 'Pharmacist'], workTypes: ['hospital'], interests: ['public health', 'community life'], weight: 1 },
  { kind: 'teacher', titles: ['School teacher', 'Tutor'], workTypes: ['school'], interests: ['education', 'community life', 'parks'], weight: 1 },
  { kind: 'engineer', titles: ['Software engineer', 'Metro engineer', 'Research scientist'], workTypes: ['techpark', 'research', 'datacenter'], interests: ['technology', 'public transport'], weight: 2 },
  { kind: 'worker', titles: ['Factory worker', 'Solar technician', 'Water plant operator'], workTypes: ['manufacturing', 'solar', 'waterplant', 'fusion'], interests: ['business', 'environment'], weight: 2 },
  { kind: 'artist', titles: ['Classical dancer', 'Street musician', 'Textile artist'], workTypes: ['culture', 'stadium', 'gaming'], interests: ['festivals', 'community life', 'parks'], weight: 1 },
  { kind: 'driver', titles: ['Metro operator', 'EV rickshaw driver', 'Delivery rider'], workTypes: ['metro', 'ev', 'market'], interests: ['public transport', 'roads', 'street food'], weight: 2 },
  { kind: 'gardener', titles: ['Municipal gardener', 'Park keeper'], workTypes: ['park', 'grass'], interests: ['parks', 'environment'], weight: 1 },
  { kind: 'constable', titles: ['Police constable', 'Traffic warden'], workTypes: ['police'], interests: ['public health', 'roads'], weight: 1 },
  { kind: 'resident', titles: ['Homemaker', 'Retired clerk', 'Freelance designer', 'Local resident'], workTypes: ['park', 'market', 'chai'], interests: ['community life', 'parks', 'festivals'], weight: 4 },
]

function pickWeighted<T extends { weight: number }>(rng: () => number, list: T[]): T {
  const total = list.reduce((s, x) => s + x.weight, 0)
  let r = rng() * total
  for (const item of list) {
    r -= item.weight
    if (r <= 0) return item
  }
  return list[list.length - 1]
}

function findBuilding(buildings: PlacedBuilding[], typeIds: string[], rng: () => number): PlacedBuilding | undefined {
  const matches = buildings.filter((b) => typeIds.includes(b.typeId))
  if (!matches.length) return undefined
  return matches[Math.floor(rng() * matches.length)]
}

function neighbourhoodOf(b?: PlacedBuilding): string {
  if (!b) return 'Central district'
  const ns = b.z < 10 ? 'North' : b.z > 20 ? 'South' : 'Central'
  const ew = b.x < 10 ? 'West' : b.x > 20 ? 'East' : ''
  const area = ew && ns !== 'Central' ? `${ns}–${ew} district` : ew ? `${ns} ${ew} district` : `${ns} district`
  return area.replace('Central district', 'Central district')
}

export function citizensForPopulation(population: number): number {
  return Math.max(6, Math.min(18, 6 + Math.floor(population / 55)))
}

export function generateCitizen(index: number, seedBase: number, buildings: PlacedBuilding[]): CitizenProfile {
  const rng = mulberry32(hashSeed(`navadhara-citizen-${seedBase}-${index}`))
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rng() * arr.length)]

  const female = rng() < 0.55
  const firstNames = female ? FEMALE_NAMES : MALE_NAMES
  const name = firstNames[Math.floor(rng() * firstNames.length)]
  const ageRoll = rng()
  const ageBand: CitizenProfile['ageBand'] = ageRoll < 0.22 ? 'youth' : ageRoll < 0.82 ? 'adult' : 'elder'
  const ageLabel =
    ageBand === 'youth' ? `${16 + Math.floor(rng() * 9)} years old` : ageBand === 'elder' ? `${61 + Math.floor(rng() * 24)} years old` : `${25 + Math.floor(rng() * 35)} years old`

  const occupation = pickWeighted(rng, OCCUPATIONS)
  const title = occupation.titles[Math.floor(rng() * occupation.titles.length)]

  const traits: string[] = []
  while (traits.length < 2) {
    const t = pick(TRAITS)
    if (!traits.includes(t)) traits.push(t)
  }
  const interests = [...occupation.interests]
  while (interests.length < 3) {
    const t = pick(INTERESTS)
    if (!interests.includes(t)) interests.push(t)
  }

  const outfitPool: AvatarConfig['outfit'][] = ['ethnic', 'ethnic', 'casual', 'street', 'hoodie', 'jacket']
  const appearance: AvatarConfig = {
    name,
    hairstyle: female ? pick(['long', 'ponytail', 'shoulder', 'wavy'] as const) : pick(['short', 'short', 'wavy', 'ponytail'] as const),
    hairColor: pick(AVATAR_META.hairColors).id,
    outfit: pick(outfitPool),
    outfitColor: pick(['#d63b52', '#2477d4', '#1f8a63', '#ff8a3d', '#7a4bff', '#e7eaf2', '#d4a017', '#0e7c86', '#8a3324', '#2e5e4e']),
    accessories: { glasses: rng() < 0.3, earrings: female && rng() < 0.5, wrist: rng() < 0.35 },
    skinTone: Math.floor(rng() * 3),
  }

  const home = findBuilding(buildings, ['apartment', 'tower', 'smart', 'luxury'], rng)
  const work = findBuilding(buildings, occupation.workTypes, rng)
  const favourites: string[] = []
  for (const b of buildings) {
    if (b.id === home?.id || b.id === work?.id) continue
    const cat = getBuildingDef(b.typeId)?.category
    if (cat === 'commercial' || cat === 'culture' || b.typeId === 'park') favourites.push(b.id)
    if (favourites.length >= 3) break
  }

  return {
    id: `citizen-${index}`,
    name,
    ageBand,
    ageLabel,
    occupation: title,
    occupationKind: occupation.kind,
    traits,
    interests,
    neighbourhood: neighbourhoodOf(home),
    homeBuildingId: home?.id,
    workBuildingId: work?.id,
    favouriteBuildingIds: favourites,
    appearance,
    walkSpeed: 1.5 + rng() * 0.9 + (ageBand === 'elder' ? -0.35 : ageBand === 'youth' ? 0.3 : 0),
    routinePhase: rng(),
    relationship: 0,
    conversations: 0,
    topicsDiscussed: [],
    memories: [],
    lastTalkedDay: 0,
    acknowledgedHints: [],
  }
}

export function ensureCitizens(
  existing: CitizenProfile[],
  desired: number,
  seedBase: number,
  buildings: PlacedBuilding[],
): CitizenProfile[] {
  if (existing.length >= desired) return existing
  const out = [...existing]
  for (let i = existing.length; i < desired; i++) out.push(generateCitizen(i, seedBase, buildings))
  return out
}

/* ─────────────────────────────── mood ─────────────────────────────── */

export type CitizenMood = 'enthusiastic' | 'happy' | 'content' | 'neutral' | 'concerned' | 'unhappy'

export function citizenMood(c: CitizenProfile, derived: DerivedStats): CitizenMood {
  const worstCoverage = Math.min(
    derived.waterCoverage,
    derived.energyCoverage,
    derived.healthCoverage > 0 ? derived.healthCoverage : 1,
    derived.educationCoverage > 0 ? derived.educationCoverage : 1,
  )
  let score = c.relationship * 0.35 + (derived.happiness - 50) * 0.55
  if (worstCoverage < 0.55) score -= 16
  if (derived.pollution > 60) score -= 10
  if (c.traits.includes('worried')) score -= 6
  if (c.traits.includes('cheerful')) score += 6
  if (score > 38) return 'enthusiastic'
  if (score > 20) return 'happy'
  if (score > 6) return 'content'
  if (score > -12) return 'neutral'
  if (score > -28) return 'concerned'
  return 'unhappy'
}

export function moodLabel(mood: CitizenMood): string {
  return {
    enthusiastic: 'Enthusiastic',
    happy: 'Happy',
    content: 'Content',
    neutral: 'Neutral',
    concerned: 'Concerned',
    unhappy: 'Unhappy',
  }[mood]
}

/* ─────────────────────────── citizen requests ─────────────────────── */

export interface RequestContext {
  derived: DerivedStats
  buildings: PlacedBuilding[]
  population: number
}

export interface RequestDef {
  checkId: string
  topic: string
  title: string
  body: string
  fixTypeId?: string
  fixCategory?: BuildingCategory
  when: (c: RequestContext, citizen: CitizenProfile) => boolean
  metric: (c: RequestContext) => number
  target: (c: RequestContext, baseline: number) => number
  metricLabel: string
}

const playerTypeCount = (buildings: PlacedBuilding[], typeId: string) =>
  buildings.filter((b) => b.typeId === typeId && b.player !== false).length

export const REQUEST_DEFS: RequestDef[] = [
  {
    checkId: 'need-park',
    topic: 'parks',
    title: 'A park for our lane',
    body: 'Our children play cricket on the road because there is nowhere green to fall down in. Please plant a park near the homes.',
    fixTypeId: 'park',
    fixCategory: 'public',
    when: (c) => c.derived.greenCount < 5,
    metric: (c) => c.derived.greenCount,
    target: (_c, baseline) => baseline + 2,
    metricLabel: 'Green spaces',
  },
  {
    checkId: 'need-water',
    topic: 'water',
    title: 'Steady water, please',
    body: 'The taps sputter every morning. A Jal Shakti plant — or an upgrade — would end the bucket queue.',
    fixTypeId: 'waterplant',
    fixCategory: 'industry',
    when: (c) => c.derived.waterCoverage < 0.92,
    metric: (c) => Math.round(c.derived.waterCoverage * 100),
    target: () => 95,
    metricLabel: 'Water coverage %',
  },
  {
    checkId: 'need-power',
    topic: 'electricity',
    title: 'The lights keep flickering',
    body: 'Evening voltage drops and the lift complains. More solar capacity would smooth the grid.',
    fixTypeId: 'solar',
    fixCategory: 'industry',
    when: (c) => c.derived.energyCoverage < 0.92,
    metric: (c) => Math.round(c.derived.energyCoverage * 100),
    target: () => 95,
    metricLabel: 'Power coverage %',
  },
  {
    checkId: 'need-school',
    topic: 'education',
    title: 'School seats for our children',
    body: 'Admission season is coming and there are no school seats left. A Vidya Academy would change everything for the parents here.',
    fixTypeId: 'school',
    fixCategory: 'public',
    when: (c) => c.population > 140 && c.derived.educationCoverage < 0.65,
    metric: (c) => Math.round(c.derived.educationCoverage * 100),
    target: () => 70,
    metricLabel: 'Education coverage %',
  },
  {
    checkId: 'need-hospital',
    topic: 'healthcare',
    title: 'A hospital within reach',
    body: 'Our little clinic turns people away. A proper Aayush Hospital would save lives in this district.',
    fixTypeId: 'hospital',
    fixCategory: 'public',
    when: (c) => c.population > 140 && c.derived.healthCoverage < 0.65,
    metric: (c) => Math.round(c.derived.healthCoverage * 100),
    target: () => 70,
    metricLabel: 'Healthcare coverage %',
  },
  {
    checkId: 'need-road',
    topic: 'roads',
    title: 'Connect our new buildings',
    body: 'Some of the new buildings touch no road at all — deliveries and ambulances cannot reach them. A road against their walls would fix it.',
    fixTypeId: 'road',
    fixCategory: 'transport',
    when: (c) => c.derived.playerUnconnectedCount >= 1,
    metric: (c) => Math.round(c.derived.playerConnectivity * 100),
    target: () => 90,
    metricLabel: 'Your buildings connected %',
  },
  {
    checkId: 'need-transit',
    topic: 'transport',
    title: 'Better ways to cross the city',
    body: 'An hour to cross the district by road. A metro stop or more EV hubs would give people their evenings back.',
    fixTypeId: 'ev',
    fixCategory: 'transport',
    when: (c) => c.population > 200 && c.derived.transitCoverage < 0.55,
    metric: (c) => Math.round(c.derived.transitCoverage * 100),
    target: () => 60,
    metricLabel: 'Transit coverage %',
  },
  {
    checkId: 'need-trees',
    topic: 'environment',
    title: 'Cleaner air, more shade',
    body: 'The haze eats the sunrise on our side of the district. Neem trees and parks between the homes and factories would help us breathe.',
    fixTypeId: 'neemtree',
    fixCategory: 'public',
    when: (c) => c.derived.pollution > 45,
    metric: (c) => 100 - c.derived.pollution,
    target: () => 60,
    metricLabel: 'Clean-air index',
  },
  {
    checkId: 'need-jobs',
    topic: 'employment',
    title: 'Work close to home',
    body: 'Plenty of willing hands here, not enough work. A new market, workshop or tech floor would employ the whole lane.',
    fixTypeId: 'market',
    fixCategory: 'commercial',
    when: (c) => c.population > 80 && c.derived.employmentRate < 0.6,
    metric: (c) => Math.round(c.derived.employmentRate * 100),
    target: () => 70,
    metricLabel: 'Employment %',
  },
  {
    checkId: 'need-homes',
    topic: 'housing',
    title: 'More homes, less crowding',
    body: 'Families are doubling up in single rooms. Please build more homes before the waiting list becomes a crisis.',
    fixTypeId: 'apartment',
    fixCategory: 'residential',
    when: (c) => c.derived.popCap - c.population < Math.max(25, c.population * 0.18),
    metric: (c) => Math.max(0, Math.round(c.derived.popCap - c.population)),
    target: (c) => Math.max(40, Math.round(c.population * 0.25)),
    metricLabel: 'Free homes',
  },
  {
    checkId: 'need-safety',
    topic: 'safety',
    title: 'Safer evenings',
    body: 'The outer lanes feel unwatched after dark. A police thana nearby would let the evening adda breathe easy.',
    fixTypeId: 'police',
    fixCategory: 'public',
    when: (c) => c.population > 240 && c.derived.safetyCoverage < 0.6,
    metric: (c) => Math.round(c.derived.safetyCoverage * 100),
    target: () => 65,
    metricLabel: 'Safety coverage %',
  },
  {
    checkId: 'need-recycling',
    topic: 'waste',
    title: 'Clear the waste backlog',
    body: 'Bins overflow by noon and the lane smells of it. The recycling works needs a bigger line — or a new one.',
    fixTypeId: 'manufacturing',
    fixCategory: 'industry',
    when: (c) => c.population > 180 && c.derived.wasteCoverage < 0.65,
    metric: (c) => Math.round(c.derived.wasteCoverage * 100),
    target: () => 70,
    metricLabel: 'Waste processing %',
  },
]

const TOPIC_TO_REQUEST: Record<string, string> = {
  parks: 'need-park',
  water: 'need-water',
  electricity: 'need-power',
  education: 'need-school',
  'public health': 'need-hospital',
  roads: 'need-road',
  'public transport': 'need-transit',
  environment: 'need-trees',
  business: 'need-jobs',
  employment: 'need-jobs',
  housing: 'need-homes',
  safety: 'need-safety',
  waste: 'need-recycling',
}

export function pickRequestFor(
  citizen: CitizenProfile,
  ctx: RequestContext,
  openCheckIds: Set<string>,
): RequestDef | null {
  const available = REQUEST_DEFS.filter((d) => !openCheckIds.has(d.checkId) && d.when(ctx, citizen))
  if (!available.length) return null
  for (const interest of citizen.interests) {
    const checkId = TOPIC_TO_REQUEST[interest]
    const hit = available.find((d) => d.checkId === checkId)
    if (hit) return hit
  }
  return available[0]
}

export function requestMetric(def: RequestDef, ctx: RequestContext): number {
  return Math.round(def.metric(ctx) * 10) / 10
}

export function requestFulfilled(req: CitizenRequest, ctx: RequestContext): boolean {
  const def = REQUEST_DEFS.find((d) => d.checkId === req.checkId)
  if (!def) return false
  return def.metric(ctx) >= def.target(ctx, req.baseline)
}

export function makeRequest(def: RequestDef, citizen: CitizenProfile, ctx: RequestContext, day: number): CitizenRequest {
  return {
    id: `req-${def.checkId}-${citizen.id}-${day}`,
    citizenId: citizen.id,
    citizenName: citizen.name,
    checkId: def.checkId,
    title: def.title,
    body: def.body,
    fixTypeId: def.fixTypeId,
    fixCategory: def.fixCategory,
    status: 'offered',
    createdDay: day,
    baseline: def.metric(ctx),
    metricLabel: def.metricLabel,
  }
}

export function playerParkCount(buildings: PlacedBuilding[]): number {
  return playerTypeCount(buildings, 'park')
}

export const BUILDING_NAME = (typeId?: string) => (typeId ? BUILDINGS[typeId]?.name ?? typeId : 'the city')
