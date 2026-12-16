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
  /** planner level (XP progression) required in addition to stage */
  unlockLevel?: number
  /** whether this building works best touching the road network */
  needsRoad?: boolean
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

export type TutorialStatus = 'active' | 'skipped' | 'completed'

export type IssueSeverity = 'low' | 'moderate' | 'critical'
export type IssueStatus = 'active' | 'investigating' | 'resolved'

export interface CityIssue {
  id: string
  defId: string
  title: string
  severity: IssueSeverity
  category: string
  area: string
  desc: string
  cause: string
  suggestions: string[]
  consequences: string
  /** building type to open in the build menu when planning a fix */
  fixTypeId?: string
  fixCategory?: BuildingCategory
  status: IssueStatus
  detectedAtHours: number
  metric: number
  target: number
  metricLabel: string
  xpReward: number
  creditReward: number
  resolvedAtHours?: number
}

export type FeedbackSentiment = 'positive' | 'request' | 'complaint'

export interface CitizenFeedback {
  id: string
  who: string
  role: string
  text: string
  sentiment: FeedbackSentiment
  day: number
  timeHours: number
  relatedIssueId?: string
}

export type OccupationKind =
  | 'student'
  | 'shopkeeper'
  | 'office'
  | 'doctor'
  | 'teacher'
  | 'engineer'
  | 'worker'
  | 'artist'
  | 'driver'
  | 'resident'
  | 'gardener'
  | 'constable'

export interface CitizenProfile {
  id: string
  name: string
  ageBand: 'youth' | 'adult' | 'elder'
  ageLabel: string
  occupation: string
  occupationKind: OccupationKind
  traits: string[]
  interests: string[]
  neighbourhood: string
  /** grid building ids the routine is anchored to (re-resolved if demolished) */
  homeBuildingId?: string
  workBuildingId?: string
  favouriteBuildingIds: string[]
  appearance: AvatarConfig
  walkSpeed: number
  routinePhase: number
  /** lightweight persistent memory: relationship, topics, concise notes */
  relationship: number
  conversations: number
  topicsDiscussed: string[]
  memories: string[]
  lastTalkedDay: number
  acknowledgedHints: string[]
}

export type CitizenRequestStatus = 'offered' | 'accepted' | 'saved' | 'dismissed' | 'fulfilled' | 'acknowledged'

export interface CitizenRequest {
  id: string
  citizenId: string
  citizenName: string
  checkId: string
  title: string
  body: string
  fixTypeId?: string
  fixCategory?: BuildingCategory
  status: CitizenRequestStatus
  createdDay: number
  baseline: number
  metricLabel: string
}

export interface ChatMessage {
  role: 'player' | 'citizen' | 'system'
  text: string
  source?: 'ai' | 'simulated'
}

export interface TimelineEvent {
  id: string
  kind: string
  title: string
  body: string
  day: number
  timeHours: number
}

export interface ActiveFestival {
  id: string
  endsAtHours: number
  /** how the festival started — drives completion rewards */
  source?: 'hosted' | 'milestone' | 'random' | 'calendar'
  rewarded?: boolean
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
  /** 0–100, higher is dirtier air */
  pollution: number
  /** share of buildings that are green (parks, trees, lawns…) */
  greenCover: number
  greenCount: number
  /** 0–1 service coverages derived from actual buildings vs population */
  transitCoverage: number
  healthCoverage: number
  educationCoverage: number
  safetyCoverage: number
  recreationCoverage: number
  wasteCoverage: number
  /** buildings whose footprint touches no road tile */
  unconnectedCount: number
  connectedCount: number
  connectivity: number
  /** player-built connectivity (starter blocks predate the road rules) */
  playerUnconnectedCount: number
  playerConnectedCount: number
  playerConnectivity: number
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
  tutorialStatus: TutorialStatus
  xp: number
  issues: CityIssue[]
  issueCooldowns: Record<string, number>
  feedback: CitizenFeedback[]
  feedbackCooldowns: Record<string, number>
  timeline: TimelineEvent[]
  eventCooldowns: Record<string, number>
  seenTips: string[]
  founderFestivalTriggered: boolean
  /** calendar observances already celebrated, keyed `${festivalId}-${year}` */
  calendarTriggered: Record<string, boolean>
  citizens: CitizenProfile[]
  citizenRequests: CitizenRequest[]
  avatar: AvatarConfig
  stats: {
    placed: number
    upgraded: number
    demolished: number
    visits: number
    festivalsHosted: number
    stageStartedAt: number
    issuesResolved: number
    eventsSeen: number
    feedbackReceived: number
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
  /** optional OpenAI-compatible chat endpoint for AI citizen replies (empty = built-in simulation) */
  aiEndpoint: string
  aiModel: string
  aiApiKey: string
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
  /** planner XP awarded on completion (defaults to a value derived from rewards) */
  xp?: number
  /** marks population-milestone missions so the HUD can sync to their target */
  kind?: 'population'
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

export type FestivalPattern =
  | 'lanterns'
  | 'colors'
  | 'garba'
  | 'tricolour'
  | 'rain'
  | 'tech'
  | 'kites'
  | 'diyas'
  | 'marigold'
  | 'pandal'
  | 'crescent'
  | 'standards'
  | 'trees'
  | 'candles'
  | 'eggs'
  | 'rings'
  | 'harvest'
  | 'peacock'
  | 'effigy'
  | 'fireworks'

export type FestivalTradition =
  | 'Hindu'
  | 'Muslim'
  | 'Christian'
  | 'Sikh'
  | 'National'
  | 'Civic'
  | 'Seasonal & Tech'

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
  pattern: FestivalPattern
  /** palette used by the 3D decoration layer */
  colors: string[]
  durationHours?: number
  /** planner level needed to host (in addition to affordability) */
  unlockLevel?: number
  /** milestone-only festivals cannot be paid-hosted */
  milestoneOnly?: boolean
  /** tourism credits paid out when the celebration concludes */
  completionCredits?: number
  tradition?: FestivalTradition
  /**
   * Calendar observance. Fixed festivals use month/day. Lunar or
   * computus-based festivals carry a per-year table (annually
   * updateable here) with month/day as the fallback approximation.
   */
  calendar?: {
    month: number
    day: number
    byYear?: Record<number, [number, number]>
    approx?: boolean
  }
  /** extra fraction of income while active (bazaars, stalls, tourism) */
  commerceBoost?: number
  /** happiness points while active */
  happinessBonus?: number
  /** 0..1 share of citizens drawn to celebration spaces */
  crowdDraw?: number
  /** 0..1 how much street traffic calms (pedestrianised centres etc.) */
  trafficCalm?: number
}
