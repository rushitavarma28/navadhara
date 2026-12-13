export type Screen = 'boot' | 'title' | 'creator' | 'intro' | 'game'
export type CameraMode = 'orbit' | 'avatar'
export type GraphicsQuality = 'low' | 'medium' | 'high'
export type Weather = 'clear' | 'cloudy' | 'rain'
export type BuildingCategory =
  | 'residential'
  | 'commercial'
  | 'industry'
  | 'transport'
  | 'public'
  | 'culture'

export type BuildingVariant =
  | 'apartment'
  | 'tower'
  | 'luxury'
  | 'smart'
  | 'chai'
  | 'food'
  | 'market'
  | 'mall'
  | 'cinema'
  | 'rooftop'
  | 'techpark'
  | 'datacenter'
  | 'research'
  | 'solar'
  | 'fusion'
  | 'waterplant'
  | 'manufacturing'
  | 'road'
  | 'metro'
  | 'ev'
  | 'hospital'
  | 'school'
  | 'park'
  | 'police'
  | 'stadium'
  | 'culture'
  | 'gaming'
  | 'grass'
  | 'tree'
  | 'palm'
  | 'flowerbed'
  | 'trafficlight'

export interface BuildingStats {
  income?: number
  upkeep?: number
  energyUse?: number
  energyGen?: number
  waterUse?: number
  waterGen?: number
  materialsGen?: number
  techGen?: number
  jobs?: number
  popCap?: number
  happiness?: number
}

export interface BuildingPalette {
  body: string
  glass: string
  neon: string
  accent: string
}

export interface BuildingDef {
  id: string
  name: string
  hindi: string
  category: BuildingCategory
  variant: BuildingVariant
  footprint: [number, number]
  costCredits: number
  costMaterials: number
  stage: number
  sign: string
  signEn: string
  desc: string
  stats: BuildingStats
  colors: BuildingPalette
  height: number
  /** extra floors added per upgrade tier */
  tierNames?: [string, string, string]
  animatedBillboard?: boolean
  /** When true the avatar can walk over this tile (e.g. lawn grass). */
  walkable?: boolean
  /** How high the walkable surface sits (world units the avatar is lifted). */
  walkTop?: number
}

export interface PlacedBuilding {
  id: string
  typeId: string
  /** top-left grid coordinate */
  x: number
  z: number
  rotation: 0 | 1 | 2 | 3
  tier: number
  player: boolean
  builtAt: number
}

export interface AvatarConfig {
  name: string
  hairstyle: 'long' | 'ponytail' | 'shoulder' | 'wavy' | 'short'
  hairColor: string
  outfit: 'casual' | 'street' | 'ethnic' | 'hoodie' | 'jacket'
  outfitColor: string
  accessories: { glasses: boolean; earrings: boolean; wrist: boolean }
  skinTone: number
}

export interface GameResources {
  credits: number
  materials: number
  tech: number
}

export interface GameClock {
  totalHours: number
  speed: 1 | 2 | 4
  paused: boolean
}

export interface Notification {
  id: string
  kind: 'info' | 'success' | 'warning' | 'event' | 'mission'
  title: string
  body: string
  time: number
}

export interface ActiveFestival {
  id: string
  endsAtHours: number
}

export interface DerivedStats {
  energyProd: number
  energyUse: number
  waterProd: number
  waterUse: number
  materialsGen: number
  techGen: number
  jobs: number
  workforce: number
  employmentRate: number
  popCap: number
  income: number
  expenses: number
  netIncome: number
  energyCoverage: number
  waterCoverage: number
  happiness: number
  roadCount: number
  buildingCount: number
  categoryCounts: Record<BuildingCategory, number>
  typeCounts: Record<string, number>
  residentialCount: number
  commercialCount: number
  publicHappiness: number
  congested: boolean
}

export interface GameSave {
  version: number
  createdAt: number
  lastPlayed: number
  buildings: PlacedBuilding[]
  resources: GameResources
  population: number
  clock: GameClock
  weather: Weather
  nextWeatherAt: number
  festival: ActiveFestival | null
  completedMissions: string[]
  stage: number
  researched: string[]
  tutorialStep: number
  avatar: AvatarConfig
  stats: {
    placed: number
    upgraded: number
    demolished: number
    visits: number
    festivalsHosted: number
    stageStartedAt: number
  }
  avatarPos: { x: number; z: number }
  victoryShown: boolean
}

export interface Settings {
  graphics: GraphicsQuality
  musicVolume: number
  sfxVolume: number
  autoWeather: boolean
  showGrid: boolean
}

export interface MissionDef {
  id: string
  stage: number
  title: string
  hindi: string
  desc: string
  target: number
  suffix: string
  metric: (s: MissionContext) => number
  reward: { credits?: number; materials?: number; tech?: number }
}

export interface MissionContext {
  buildings: PlacedBuilding[]
  population: number
  derived: DerivedStats
  resources: GameResources
  state: {
    completedMissions: string[]
    researched: string[]
    stats: GameSave['stats']
    festival: ActiveFestival | null
    clock: GameClock
  }
}

export interface ResearchDef {
  id: string
  name: string
  hindi: string
  desc: string
  cost: number
  stage: number
  effect:
    | 'energyBoost'
    | 'waterBoost'
    | 'incomeBoost'
    | 'happinessBoost'
    | 'popBoost'
    | 'materialsBoost'
    | 'techBoost'
  value: number
}

export interface FestivalDef {
  id: string
  name: string
  hindi: string
  subtitle: string
  desc: string
  cost: number
  neon: string
  glow: string
  icon: string
}
