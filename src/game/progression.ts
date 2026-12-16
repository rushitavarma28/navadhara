import { BUILDINGS } from './catalog'
import { dayOf } from './sim'
import type { DerivedStats, GameClock, PlacedBuilding, TimelineEvent } from './types'

/* ───────────────────────── planner XP & levels ───────────────────────── */

/** cumulative XP needed to reach a level (level 1 = 0 XP) */
export function xpForLevel(level: number): number {
  const n = Math.max(1, level) - 1
  return 120 * ((n * (n + 1)) / 2)
}

export function levelForXp(xp: number): number {
  let level = 1
  while (xp >= xpForLevel(level + 1)) level++
  return level
}

export function levelProgress(xp: number): { level: number; into: number; needed: number; ratio: number } {
  const level = levelForXp(xp)
  const base = xpForLevel(level)
  const needed = xpForLevel(level + 1) - base
  const into = Math.max(0, xp - base)
  return { level, into, needed, ratio: needed > 0 ? Math.min(1, into / needed) : 1 }
}

export interface UnlockDef {
  id: string
  title: string
  hindi: string
  desc: string
  level: number
  stage?: number
  buildingId?: string
  festivalId?: string
}

export const UNLOCKS: UnlockDef[] = [
  {
    id: 'u-rangoli',
    title: 'Rangoli Plaza',
    hindi: 'रंगोली चौक',
    desc: 'A culture square that brightens its whole street.',
    level: 2,
    stage: 1,
    buildingId: 'rangoli',
  },
  {
    id: 'u-diya',
    title: 'Diya Lamp Row',
    hindi: 'दीया पंक्ति',
    desc: 'Warm solar lamps that make evenings feel safe.',
    level: 2,
    stage: 1,
    buildingId: 'diyalamp',
  },
  {
    id: 'u-makar',
    title: 'Makar Sankranti',
    hindi: 'मकर संक्रांति',
    desc: 'Host the kite festival over the harvest sun.',
    level: 2,
    festivalId: 'makar',
  },
  {
    id: 'u-techexpo',
    title: 'Tech Expo 2099',
    hindi: 'टेक प्रदर्शनी',
    desc: 'Exhibit the city’s future to the world.',
    level: 3,
    festivalId: 'tech-expo',
  },
  {
    id: 'u-arch',
    title: 'Heritage Festival Arch',
    hindi: 'विरासत द्वार',
    desc: 'A toran gateway every celebration passes under.',
    level: 4,
    stage: 2,
    buildingId: 'heritagearch',
  },
  {
    id: 'u-republic',
    title: 'Republic Day',
    hindi: 'गणतंत्र दिवस',
    desc: 'Chakra light-wheels over the boulevards.',
    level: 4,
    festivalId: 'republic',
  },
]

export function unlockTitle(u: UnlockDef): string {
  if (u.buildingId) return BUILDINGS[u.buildingId]?.name ?? u.title
  return u.title
}

/* ─────────────────────────── timeline milestones ─────────────────────── */

export interface MilestoneContext {
  buildings: PlacedBuilding[]
  population: number
  derived: DerivedStats
  clock: GameClock
  timeline: TimelineEvent[]
  stage: number
  stats: { festivalsHosted: number; issuesResolved: number; placed: number }
}

function playerCount(buildings: PlacedBuilding[], typeId?: string, category?: string) {
  return buildings.filter(
    (b) =>
      b.player !== false &&
      (typeId ? b.typeId === typeId : true) &&
      (category ? BUILDINGS[b.typeId]?.category === category : true),
  ).length
}

/**
 * Pure detector: returns timeline events for milestones the city has reached
 * that are not already recorded. Called from the store commit path so every
 * milestone is backed by the real simulation state.
 */
export function detectMilestones(ctx: MilestoneContext): TimelineEvent[] {
  const have = new Set(ctx.timeline.map((t) => t.kind))
  const day = dayOf(ctx.clock)
  const out: TimelineEvent[] = []
  const push = (kind: string, title: string, body: string) => {
    if (have.has(kind)) return
    have.add(kind)
    out.push({ id: `tl-${kind}`, kind, title, body, day, timeHours: ctx.clock.totalHours })
  }

  if (ctx.stats.placed > 0) push('first-building', 'First building raised', 'The first foundation you laid yourself. Navadhara begins to stand.')
  if (playerCount(ctx.buildings, undefined, 'residential') > 0)
    push('first-home', 'First homes built', 'A residential block opens its doors — the first mohalla takes shape.')
  if (ctx.population >= 40) push('first-citizens', 'First residents arrive', 'Families move in. The streets now have regulars, aunties and early-morning walkers.')
  if (playerCount(ctx.buildings, 'waterplant') + playerCount(ctx.buildings, 'solar') + playerCount(ctx.buildings, 'fusion') > 0)
    push('first-service', 'First public service established', 'Your own water or power plant comes online — the city keeps itself alive.')
  if (playerCount(ctx.buildings, undefined, 'commercial') > 0)
    push('first-commerce', 'First commercial district', 'Shutters go up, chai starts steaming. The bazaar is born.')
  if (playerCount(ctx.buildings, 'hospital') > 0) push('first-hospital', 'Aayush Hospital opens', 'Care for every citizen, from first fever to midnight emergency.')
  if (playerCount(ctx.buildings, 'school') > 0) push('first-school', 'Vidya Academy opens', 'Bells ring for the first time — robotics beside classical music.')
  if (playerCount(ctx.buildings, 'metro') > 0) push('first-metro', 'Metro station opens', 'The elevated line hums through Navadhara for the first time.')
  if (playerCount(ctx.buildings, 'park') > 0) push('first-park', 'First park planted', 'A pocket of monsoon green, lotus pond and evening baithak.')
  if (ctx.stats.festivalsHosted > 0) push('first-festival', 'First festival hosted', 'Lights, music and marigold in the streets. The city learns to celebrate.')
  if (ctx.stats.issuesResolved > 0) push('first-issue-resolved', 'First city issue resolved', 'A problem was spotted, understood and fixed. That is city administration.')
  if (ctx.stage >= 2) push('stage-2', 'Stage 2 · The Growing City', 'Founding objectives complete. Commerce, families and taller ambitions arrive.')
  if (ctx.stage >= 3) push('stage-3', 'Stage 3 · The Neon District', 'Malls, metro lines and electric nights.')
  if (ctx.stage >= 4) push('stage-4', 'Stage 4 · The Smart Metropolis', 'Research and culture knit the districts together.')
  if (ctx.stage >= 5) push('stage-5', 'Stage 5 · The Megacity', 'A luminous Indian megacity takes its place on the map.')

  for (const mark of [100, 300, 700, 1300, 2200]) {
    if (ctx.population >= mark)
      push(`pop-${mark}`, `Population ${mark.toLocaleString('en-IN')}`, `Navadhara now shelters ${mark.toLocaleString('en-IN')} citizens.`)
  }
  if (ctx.derived.happiness >= 80) push('happy-80', 'A happy city', 'Citizen happiness reaches 80% — the adda approves.')
  return out
}
