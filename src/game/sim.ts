import { GRID, CELL } from './constants'
import { BUILDINGS, tierMultiplier, getBuildingDef } from './catalog'
import { MISSIONS, missionsForStage } from './missions'
import type {
  ActiveFestival,
  BuildingCategory,
  DerivedStats,
  GameClock,
  GameResources,
  GameSave,
  MissionContext,
  MissionDef,
  PlacedBuilding,
  Weather,
} from './types'
import { researchEffects } from './research'
import { citizensForPopulation, ensureCitizens } from './npc'
import { FESTIVAL_MAP, festivalDuration } from './festivals'

export const DEFAULT_AVATAR: GameSave['avatar'] = {
  name: 'Aarohi',
  hairstyle: 'long',
  hairColor: '#121014',
  outfit: 'casual',
  outfitColor: '#2477d4',
  accessories: { glasses: false, earrings: true, wrist: true },
  skinTone: 0,
}

export function cellToWorld(x: number, z: number) {
  return {
    x: (x - GRID / 2 + 0.5) * CELL,
    z: (z - GRID / 2 + 0.5) * CELL,
  }
}

export function worldToCell(x: number, z: number) {
  return {
    x: Math.floor(x / CELL + GRID / 2),
    z: Math.floor(z / CELL + GRID / 2),
  }
}

export function createStarterBuildings(): PlacedBuilding[] {
  const out: PlacedBuilding[] = []
  const roadCells = new Set<string>()
  const addRoad = (x: number, z: number) => {
    if (x < 0 || z < 0 || x >= GRID || z >= GRID) return
    const key = `${x},${z}`
    if (roadCells.has(key)) return
    roadCells.add(key)
    out.push({
      id: `starter-road-${x}-${z}`,
      typeId: 'road',
      x,
      z,
      rotation: 0,
      tier: 1,
      player: false,
      builtAt: 0,
    })
  }
  const cols = [5, 15, 24]
  const rows = [5, 15, 24]
  for (const c of cols) for (let z = 0; z < GRID; z++) addRoad(c, z)
  for (const r of rows) for (let x = 0; x < GRID; x++) addRoad(x, r)

  out.push(
    {
      id: 'starter-water',
      typeId: 'waterplant',
      x: 8,
      z: 8,
      rotation: 0,
      tier: 1,
      player: false,
      builtAt: 0,
    },
    {
      id: 'starter-solar',
      typeId: 'solar',
      x: 20,
      z: 8,
      rotation: 0,
      tier: 1,
      player: false,
      builtAt: 0,
    },
    {
      id: 'starter-chai',
      typeId: 'chai',
      x: 13,
      z: 13,
      rotation: 0,
      tier: 1,
      player: false,
      builtAt: 0,
    },
    {
      id: 'starter-food',
      typeId: 'food',
      x: 10,
      z: 12,
      rotation: 0,
      tier: 1,
      player: false,
      builtAt: 0,
    },
    {
      id: 'starter-chai-2',
      typeId: 'chai',
      x: 12,
      z: 6,
      rotation: 0,
      tier: 1,
      player: false,
      builtAt: 0,
    },
    {
      id: 'starter-market',
      typeId: 'market',
      x: 17,
      z: 8,
      rotation: 0,
      tier: 1,
      player: false,
      builtAt: 0,
    },
    {
      id: 'starter-food-2',
      typeId: 'food',
      x: 17,
      z: 17,
      rotation: 0,
      tier: 1,
      player: false,
      builtAt: 0,
    },
    {
      id: 'starter-grass-1',
      typeId: 'grass',
      x: 14,
      z: 12,
      rotation: 0,
      tier: 1,
      player: false,
      builtAt: 0,
    },
    {
      id: 'starter-grass-2',
      typeId: 'grass',
      x: 14,
      z: 13,
      rotation: 0,
      tier: 1,
      player: false,
      builtAt: 0,
    },
    {
      id: 'starter-grass-3',
      typeId: 'grass',
      x: 13,
      z: 12,
      rotation: 0,
      tier: 1,
      player: false,
      builtAt: 0,
    },
    {
      id: 'starter-apartment',
      typeId: 'apartment',
      x: 7,
      z: 17,
      rotation: 0,
      tier: 1,
      player: false,
      builtAt: 0,
    },
    {
      id: 'starter-apartment-2',
      typeId: 'apartment',
      x: 18,
      z: 1,
      rotation: 0,
      tier: 1,
      player: false,
      builtAt: 0,
    },
    {
      id: 'starter-apartment-3',
      typeId: 'apartment',
      x: 18,
      z: 6,
      rotation: 0,
      tier: 1,
      player: false,
      builtAt: 0,
    },
    {
      id: 'starter-apartment-4',
      typeId: 'apartment',
      x: 20,
      z: 21,
      rotation: 0,
      tier: 1,
      player: false,
      builtAt: 0,
    },
    {
      id: 'starter-park',
      typeId: 'park',
      x: 6,
      z: 6,
      rotation: 0,
      tier: 1,
      player: false,
      builtAt: 0,
    },
    {
      id: 'starter-park-2',
      typeId: 'park',
      x: 2,
      z: 8,
      rotation: 0,
      tier: 1,
      player: false,
      builtAt: 0,
    },
    {
      id: 'starter-park-3',
      typeId: 'park',
      x: 26,
      z: 2,
      rotation: 0,
      tier: 1,
      player: false,
      builtAt: 0,
    },
    {
      id: 'starter-chai-3',
      typeId: 'chai',
      x: 26,
      z: 12,
      rotation: 0,
      tier: 1,
      player: false,
      builtAt: 0,
    },
    {
      id: 'starter-market-2',
      typeId: 'market',
      x: 26,
      z: 16,
      rotation: 0,
      tier: 1,
      player: false,
      builtAt: 0,
    },
  )
  return out
}

export function createNewSave(): GameSave {
  const seedBuildings = createStarterBuildings()
  const createdAt = Date.now()
  return {
    version: 3,
    createdAt,
    lastPlayed: Date.now(),
    buildings: seedBuildings,
    resources: { credits: 4200, materials: 400, tech: 35 },
    population: 12,
    clock: { totalHours: 18.35, speed: 1, paused: false },
    weather: 'clear',
    nextWeatherAt: 30,
    festival: null,
    completedMissions: [],
    stage: 1,
    researched: [],
    tutorialStep: 0,
    tutorialStatus: 'active',
    xp: 0,
    issues: [],
    issueCooldowns: {},
    feedback: [],
    feedbackCooldowns: {},
    timeline: [
      {
        id: 'founded',
        kind: 'founded',
        title: 'Navadhara is founded',
        body: 'Twelve citizens, a quiet district grid and a Chief Planner with a vision.',
        day: 1,
        timeHours: 18.35,
      },
    ],
    eventCooldowns: {},
    seenTips: [],
    founderFestivalTriggered: false,
    calendarTriggered: {},
    citizens: ensureCitizens([], citizensForPopulation(12), createdAt, seedBuildings),
    citizenRequests: [],
    avatar: { ...DEFAULT_AVATAR, accessories: { ...DEFAULT_AVATAR.accessories } },
    stats: {
      placed: 0,
      upgraded: 0,
      demolished: 0,
      visits: 0,
      festivalsHosted: 0,
      stageStartedAt: Date.now(),
      issuesResolved: 0,
      eventsSeen: 0,
      feedbackReceived: 0,
    },
    avatarPos: { x: 2, z: -6 },
    victoryShown: false,
  }
}

export function emptyCategoryCounts(): Record<BuildingCategory, number> {
  return {
    residential: 0,
    commercial: 0,
    industry: 0,
    transport: 0,
    public: 0,
    culture: 0,
  }
}

export function computeDerived(
  buildings: PlacedBuilding[],
  population: number,
  researched: string[],
  festival: ActiveFestival | null,
  clock: GameClock,
  stage: number,
  snackActive = false,
): DerivedStats {
  const fx = researchEffects(researched)
  let energyGen = 10
  let energyUse = 6
  let waterGen = 8
  let waterUse = 4
  let materialsGen = 4
  let techGen = 0
  let jobs = 0
  let popCap = 24
  let income = 40
  let upkeep = 0
  let happySum = 0
  let roadCount = 0
  let buildingCount = 0
  const categoryCounts = emptyCategoryCounts()
  const typeCounts: Record<string, number> = {}

  for (const b of buildings) {
    const def = getBuildingDef(b.typeId)
    if (!def) continue
    if (b.typeId === 'road') {
      roadCount++
      categoryCounts.transport++
      typeCounts.road = (typeCounts.road ?? 0) + 1
      continue
    }
    buildingCount++
    categoryCounts[def.category]++
    typeCounts[def.id] = (typeCounts[def.id] ?? 0) + 1
    const m = tierMultiplier(b.tier)
    const s = def.stats
    energyGen += (s.energyGen ?? 0) * m
    energyUse += (s.energyUse ?? 0) * m
    waterGen += (s.waterGen ?? 0) * m
    waterUse += (s.waterUse ?? 0) * m
    materialsGen += (s.materialsGen ?? 0) * m
    techGen += (s.techGen ?? 0) * m
    jobs += Math.round((s.jobs ?? 0) * (1 + (m - 1) * 0.72))
    popCap += Math.round((s.popCap ?? 0) * m)
    income += (s.income ?? 0) * m
    upkeep += (s.upkeep ?? 0) * m
    happySum += (s.happiness ?? 0) + (s.happiness && b.tier > 1 ? b.tier - 1 : 0)
  }

  const festivalDef = festival ? FESTIVAL_MAP[festival.id] : undefined
  const festivalActive =
    !!festival &&
    clock.totalHours < festival.endsAtHours &&
    clock.totalHours >= festival.endsAtHours - festivalDuration(festival.id) - 0.01

  energyGen *= 1 + fx.energyBoost
  waterGen *= 1 + fx.waterBoost
  materialsGen *= 1 + fx.materialsBoost
  techGen *= 1 + fx.techBoost
  popCap = Math.round(popCap * (1 + fx.popBoost)) + (festivalActive ? 0 : 0)

  const cityEnergyUse = energyUse + population * 0.03
  const cityWaterUse = waterUse + population * 0.05
  const energyCoverage = cityEnergyUse > 0 ? Math.min(1, energyGen / cityEnergyUse) : 1
  const waterCoverage = cityWaterUse > 0 ? Math.min(1, waterGen / cityWaterUse) : 1
  const workforce = population * 0.62
  const employmentRate = workforce > 0.5 ? Math.min(1, jobs / workforce) : 1

  /* festival commerce: bazaars, stalls and tourism lift income by the
     celebration's own commercial draw (plus the baseline +10%) */
  const incomeGross =
    income * (1 + fx.incomeBoost) * (festivalActive ? 1.1 + (festivalDef?.commerceBoost ?? 0) : 1) + population * 0.35
  const expenses = upkeep + 8
  const netIncome = incomeGross - expenses

  /* ── extended city systems: pollution, green cover, services, connectivity ── */
  const roadCells = new Set<string>()
  for (const b of buildings) if (b.typeId === 'road') roadCells.add(`${b.x},${b.z}`)
  let unconnectedCount = 0
  let connectedCount = 0
  let playerUnconnectedCount = 0
  let playerConnectedCount = 0
  for (const b of buildings) {
    if (b.typeId === 'road') continue
    const def = getBuildingDef(b.typeId)
    if (!def) continue
    const [bw, bd] = def.footprint
    let touches = false
    for (let dx = -1; dx <= bw && !touches; dx++) {
      for (let dz = -1; dz <= bd && !touches; dz++) {
        const edge = dx === -1 || dz === -1 || dx === bw || dz === bd
        if (!edge) continue
        if (roadCells.has(`${b.x + dx},${b.z + dz}`)) touches = true
      }
    }
    const isPlayer = b.player !== false
    if (touches) {
      connectedCount++
      if (isPlayer) playerConnectedCount++
    } else {
      unconnectedCount++
      if (isPlayer) playerUnconnectedCount++
    }
  }
  const connectivity = buildingCount > 0 ? connectedCount / buildingCount : 1
  const playerBuildingTotal = playerConnectedCount + playerUnconnectedCount
  const playerConnectivity = playerBuildingTotal > 0 ? playerConnectedCount / playerBuildingTotal : 1

  const greenCount =
    (typeCounts.park ?? 0) +
    (typeCounts.grass ?? 0) +
    (typeCounts.neemtree ?? 0) +
    (typeCounts.palmtree ?? 0) +
    (typeCounts.flowerbed ?? 0)
  const greenCover = buildingCount > 0 ? greenCount / buildingCount : 0

  const pollutionRaw =
    (typeCounts.manufacturing ?? 0) * 11 +
    (typeCounts.datacenter ?? 0) * 4 +
    (typeCounts.fusion ?? 0) * 2 +
    (typeCounts.techpark ?? 0) * 2 +
    population * 0.012 -
    (typeCounts.park ?? 0) * 6 -
    (typeCounts.neemtree ?? 0) * 2 -
    (typeCounts.palmtree ?? 0) * 1.5 -
    (typeCounts.grass ?? 0) * 0.6 -
    (typeCounts.flowerbed ?? 0) * 0.5
  const pollution = Math.max(0, Math.min(100, Math.round(pollutionRaw)))

  const served = (serving: number) => (population > 1 ? Math.min(1, serving / Math.max(1, population)) : 1)
  const transitCoverage = served(
    (typeCounts.metro ?? 0) * 420 + (typeCounts.ev ?? 0) * 160 + (typeCounts.trafficlight ?? 0) * 90,
  )
  const healthCoverage = served((typeCounts.hospital ?? 0) * 380)
  const educationCoverage = served((typeCounts.school ?? 0) * 300)
  const safetyCoverage = served((typeCounts.police ?? 0) * 340)
  const recreationCoverage = served(
    (typeCounts.park ?? 0) * 180 +
      (typeCounts.culture ?? 0) * 320 +
      (typeCounts.stadium ?? 0) * 500 +
      (typeCounts.cinema ?? 0) * 220 +
      (typeCounts.gaming ?? 0) * 160,
  )
  const wasteCoverage = served(
    (typeCounts.manufacturing ?? 0) * 340 + (typeCounts.research ?? 0) * 200 + (typeCounts.waterplant ?? 0) * 120,
  )

  const happyBuilding = Math.max(-10, Math.min(20, happySum))
  const energyPenalty = energyCoverage < 0.99 ? (1 - energyCoverage) * 30 : 0
  const waterPenalty = waterCoverage < 0.99 ? (1 - waterCoverage) * 30 : 0
  const unemploymentPenalty = (1 - employmentRate) * 14
  const congestionPenalty =
    buildingCount > 0 ? Math.min(8, Math.max(0, buildingCount / Math.max(4, roadCount) - 0.7) * 10) : 0
  const overCapacity = population > popCap ? 12 : 0
  const pollutionPenalty = pollution > 55 ? (pollution - 55) * 0.28 : 0
  const connectivityPenalty = playerBuildingTotal >= 4 ? (1 - playerConnectivity) * 7 : 0
  const parkBonus = Math.min(10, (typeCounts.park ?? 0) * 4)

  let happiness =
    42 +
    stage * 1.2 +
    happyBuilding +
    parkBonus +
    energyCoverage * 8 +
    waterCoverage * 8 +
    employmentRate * 8 -
    energyPenalty -
    waterPenalty -
    unemploymentPenalty -
    congestionPenalty -
    overCapacity +
    fx.happinessBoost +
    (researchEffects(researched).techBoost > 0 ? 4 : 0) +
    (snackActive ? 4 : 0) +
    (festivalActive ? (festivalDef?.happinessBonus ?? 10) : 0) -
    pollutionPenalty -
    connectivityPenalty -
    /* pedestrianised festival centres breathe easier in traffic */
    (festivalActive ? -congestionPenalty * (festivalDef?.trafficCalm ?? 0) * 0.5 : 0)
  happiness = Math.max(3, Math.min(100, happiness))

  return {
    energyProd: Math.round(energyGen),
    energyUse: Math.round(cityEnergyUse * 10) / 10,
    waterProd: Math.round(waterGen),
    waterUse: Math.round(cityWaterUse * 10) / 10,
    materialsGen: Math.round(materialsGen * 10) / 10,
    techGen: Math.round(techGen * 10) / 10,
    jobs,
    workforce: Math.round(workforce),
    employmentRate,
    popCap,
    income: Math.round(incomeGross),
    expenses: Math.round(expenses),
    netIncome: Math.round(netIncome),
    energyCoverage,
    waterCoverage,
    happiness: Math.round(happiness * 10) / 10,
    roadCount,
    buildingCount,
    categoryCounts,
    typeCounts,
    residentialCount: categoryCounts.residential,
    commercialCount: categoryCounts.commercial,
    publicHappiness: happyBuilding,
    congested: congestionPenalty > 3,
    pollution,
    greenCover,
    greenCount,
    transitCoverage,
    healthCoverage,
    educationCoverage,
    safetyCoverage,
    recreationCoverage,
    wasteCoverage,
    unconnectedCount,
    connectedCount,
    connectivity,
    playerUnconnectedCount,
    playerConnectedCount,
    playerConnectivity,
  }
}

export function buildMissionContext(save: GameSave, derived: DerivedStats): MissionContext {
  return {
    buildings: save.buildings,
    population: save.population,
    derived,
    resources: save.resources,
    state: {
      completedMissions: save.completedMissions,
      researched: save.researched,
      stats: save.stats,
      festival: save.festival,
      clock: save.clock,
    },
  }
}

export interface MissionEvaluation {
  completedNow: MissionDef[]
  completed: string[]
  stage: number
  stageUp: boolean
  stageUpFrom?: number
  victory: boolean
  reward: { credits: number; materials: number; tech: number }
  xp: number
}

/** XP a mission is worth when its def does not pin an explicit amount. */
export function missionXp(m: MissionDef): number {
  if (m.xp) return m.xp
  return Math.round(40 + (m.reward.credits ?? 0) / 25 + (m.reward.materials ?? 0) / 2 + (m.reward.tech ?? 0))
}

export function evaluateMissions(save: GameSave, derived: DerivedStats): MissionEvaluation {
  const ctx = buildMissionContext(save, derived)
  const completed = [...save.completedMissions]
  const completedNow: MissionDef[] = []
  let reward = { credits: 0, materials: 0, tech: 0 }
  let xp = 0
  for (const m of missionsForStage(save.stage)) {
    if (completed.includes(m.id)) continue
    if (m.metric(ctx) >= m.target) {
      completed.push(m.id)
      completedNow.push(m)
      reward.credits += m.reward.credits ?? 0
      reward.materials += m.reward.materials ?? 0
      reward.tech += m.reward.tech ?? 0
      xp += missionXp(m)
    }
  }
  let stage = save.stage
  let stageUp = false
  let stageUpFrom: number | undefined
  let victory = false
  const stageDone = missionsForStage(stage).every((m) => completed.includes(m.id))
  if (stageDone) {
    if (stage < 5) {
      stageUpFrom = stage
      stage += 1
      stageUp = true
      xp += 150
      reward.credits += 750
      reward.materials += 80
    } else {
      victory = true
    }
  }
  return { completedNow, completed, stage, stageUp, stageUpFrom, victory, reward, xp }
}

export function missionsRemaining(stage: number, completed: string[]) {
  return MISSIONS.filter((m) => m.stage === stage && !completed.includes(m.id))
}

export function isNight(clock: GameClock) {
  const h = clock.totalHours % 24
  return h < 6 || h >= 19
}

export function dayOf(clock: GameClock) {
  return Math.floor(clock.totalHours / 24) + 1
}

export function hourOf(clock: GameClock) {
  return clock.totalHours % 24
}

export function formatClock(clock: GameClock) {
  const h = hourOf(clock)
  const hr = Math.floor(h)
  const min = Math.floor((h - hr) * 60)
  return `${String(hr).padStart(2, '0')}:${String(min).padStart(2, '0')}`
}

/** 0 = full night, 1 = full daylight */
export function dayLight(clock: GameClock) {
  const h = hourOf(clock)
  const smooth = (a: number, b: number, t: number) => {
    const x = Math.max(0, Math.min(1, (t - a) / (b - a)))
    return x * x * (3 - 2 * x)
  }
  if (h < 5) return 0
  if (h < 7) return smooth(5, 7, h)
  if (h < 17) return 1
  if (h < 19) return 1 - smooth(17, 19, h)
  if (h < 20.5) return 0
  return 0
}

export function chooseWeather(current: Weather, totalHours: number): Weather {
  const r = Math.random()
  if (current === 'rain') {
    if (r < 0.55) return 'cloudy'
    return 'clear'
  }
  if (r < 0.52) return 'clear'
  if (r < 0.82) return 'cloudy'
  return 'rain'
}

export function nextWeatherTime(totalHours: number) {
  return totalHours + 5 + Math.random() * 8
}

export function totalBuildingsOfCategory(buildings: PlacedBuilding[], category: BuildingCategory) {
  return buildings.filter((b) => b.typeId !== 'road' && BUILDINGS[b.typeId]?.category === category).length
}
