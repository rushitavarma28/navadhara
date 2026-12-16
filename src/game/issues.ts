import { getBuildingDef } from './catalog'
import type {
  BuildingCategory,
  CitizenFeedback,
  CityIssue,
  DerivedStats,
  GameResources,
  IssueSeverity,
  PlacedBuilding,
} from './types'

export interface CitySignalContext {
  derived: DerivedStats
  population: number
  buildings: PlacedBuilding[]
  resources: GameResources
  stage: number
  clockHours: number
  weather: string
  festivalActive: boolean
}

export interface IssueSignal {
  defId: string
  severity: IssueSeverity
  metric: number
  target: number
  metricLabel: string
  area: string
}

export interface IssueDef {
  id: string
  title: string
  category: string
  desc: string
  cause: string
  suggestions: string[]
  consequences: string
  fixTypeId?: string
  fixCategory?: BuildingCategory
  xp: number
  credits: number
  detect: (c: CitySignalContext) => Omit<IssueSignal, 'defId'> | null
}

const sevRank: Record<IssueSeverity, number> = { low: 1, moderate: 2, critical: 3 }

function quadrantOf(c: CitySignalContext): string {
  const roadCells = new Set<string>()
  for (const b of c.buildings) if (b.typeId === 'road') roadCells.add(`${b.x},${b.z}`)
  const far = c.buildings.find((b) => {
    if (b.typeId === 'road' || b.player === false) return false
    const def = getBuildingDef(b.typeId)
    if (!def) return false
    const [w, d] = def.footprint
    for (let dx = -1; dx <= w; dx++)
      for (let dz = -1; dz <= d; dz++)
        if (roadCells.has(`${b.x + dx},${b.z + dz}`)) return false
    return true
  })
  if (!far) return 'Citywide'
  const ns = far.z < 10 ? 'North' : far.z > 20 ? 'South' : ''
  const ew = far.x < 10 ? 'West' : far.x > 20 ? 'East' : ''
  return `${ns}${ns && ew ? '–' : ''}${ew || (ns ? '' : 'Central')} district`.trim()
}

export const ISSUE_DEFS: IssueDef[] = [
  {
    id: 'water-shortage',
    title: 'Water Shortage',
    category: 'Utilities',
    desc: 'Taps run thin in the morning and queues form at the public standposts.',
    cause: 'Water production no longer keeps up with homes, shops and population growth.',
    suggestions: ['Build or upgrade a Jal Shakti Plant', 'Check the city overview for live water coverage'],
    consequences: 'Happiness and population growth fall while coverage stays below demand.',
    fixTypeId: 'waterplant',
    fixCategory: 'industry',
    xp: 70,
    credits: 300,
    detect: (c) => {
      const cov = c.derived.waterCoverage
      if (cov >= 0.92 || c.derived.buildingCount < 5) return null
      return {
        severity: cov < 0.7 ? 'critical' : cov < 0.85 ? 'moderate' : 'low',
        metric: Math.round(cov * 100),
        target: 95,
        metricLabel: 'Water coverage %',
        area: 'Citywide',
      }
    },
  },
  {
    id: 'power-deficit',
    title: 'Power Deficit',
    category: 'Utilities',
    desc: 'Lifts stall and street lights flicker — the grid cannot carry the city’s load.',
    cause: 'Energy demand from buildings and citizens has overtaken generation.',
    suggestions: ['Build a Surya Solar Grid', 'Upgrade existing power assets', 'Research Grid Intelligence'],
    consequences: 'Brownouts cut happiness and drive residents away.',
    fixTypeId: 'solar',
    fixCategory: 'industry',
    xp: 70,
    credits: 300,
    detect: (c) => {
      const cov = c.derived.energyCoverage
      if (cov >= 0.92 || c.derived.buildingCount < 5) return null
      return {
        severity: cov < 0.7 ? 'critical' : cov < 0.85 ? 'moderate' : 'low',
        metric: Math.round(cov * 100),
        target: 95,
        metricLabel: 'Power coverage %',
        area: 'Citywide',
      }
    },
  },
  {
    id: 'road-disconnect',
    title: 'Buildings Off the Road Network',
    category: 'Infrastructure',
    desc: 'Some of your blocks cannot be reached by vehicles, deliveries or ambulances — they touch no road.',
    cause: 'Buildings were placed away from the road network, so they never connected.',
    suggestions: ['Lay roads against the footprint of unconnected buildings', 'Select a building to check its road contact', 'Use the minimap to spot isolated blocks'],
    consequences: 'Unconnected blocks drag city happiness and connectivity down.',
    fixTypeId: 'road',
    fixCategory: 'transport',
    xp: 60,
    credits: 250,
    detect: (c) => {
      if (c.derived.playerUnconnectedCount < 2) return null
      const conn = c.derived.playerConnectivity
      if (conn >= 0.85) return null
      return {
        severity: conn < 0.55 ? 'critical' : conn < 0.7 ? 'moderate' : 'low',
        metric: Math.round(conn * 100),
        target: 85,
        metricLabel: 'Connected buildings %',
        area: quadrantOf(c),
      }
    },
  },
  {
    id: 'traffic-congestion',
    title: 'Traffic Congestion',
    category: 'Infrastructure',
    desc: 'Peak-hour queues gridlock the rings; deliveries take twice as long.',
    cause: 'Too many buildings are served by too few road tiles.',
    suggestions: ['Lay more roads through dense blocks', 'Add a metro station or EV hub to pull cars off the street', 'Add traffic signals at busy junctions'],
    consequences: 'Congestion lowers happiness and income efficiency.',
    fixTypeId: 'road',
    fixCategory: 'transport',
    xp: 65,
    credits: 280,
    detect: (c) => {
      if (!c.derived.congested) return null
      const ratio = c.derived.buildingCount / Math.max(4, c.derived.roadCount)
      return {
        severity: ratio > 1.6 ? 'critical' : ratio > 1.15 ? 'moderate' : 'low',
        metric: c.derived.roadCount,
        target: Math.ceil(c.derived.buildingCount * 1.2),
        metricLabel: 'Road tiles',
        area: 'Central district',
      }
    },
  },
  {
    id: 'transit-gap',
    title: 'Insufficient Public Transport',
    category: 'Infrastructure',
    desc: 'Residents depend on cars and two-wheelers because transit barely reaches them.',
    cause: 'Population has outgrown the metro and EV network.',
    suggestions: ['Build a Dhara Metro Station (Stage 3)', 'Scatter Volt Point EV hubs through dense areas'],
    consequences: 'Traffic worsens and low-income residents are cut off from jobs.',
    fixTypeId: 'ev',
    fixCategory: 'transport',
    xp: 70,
    credits: 320,
    detect: (c) => {
      if (c.population < 250 || c.stage < 2) return null
      const cov = c.derived.transitCoverage
      if (cov >= 0.55) return null
      return {
        severity: cov < 0.25 ? 'critical' : cov < 0.4 ? 'moderate' : 'low',
        metric: Math.round(cov * 100),
        target: 60,
        metricLabel: 'Transit coverage %',
        area: 'Citywide',
      }
    },
  },
  {
    id: 'healthcare-gap',
    title: 'Healthcare Shortfall',
    category: 'Social',
    desc: 'Clinic queues stretch around the block and ambulances cross the city.',
    cause: 'There is no hospital capacity for the current population.',
    suggestions: ['Build an Aayush Hospital (Stage 2)', 'Upgrade the hospital as the city grows'],
    consequences: 'Sick days mount, happiness falls and families avoid moving in.',
    fixTypeId: 'hospital',
    fixCategory: 'public',
    xp: 80,
    credits: 350,
    detect: (c) => {
      if (c.population < 180 || c.stage < 2) return null
      const cov = c.derived.healthCoverage
      if (cov >= 0.65) return null
      return {
        severity: cov < 0.2 ? 'critical' : cov < 0.45 ? 'moderate' : 'low',
        metric: Math.round(cov * 100),
        target: 70,
        metricLabel: 'Healthcare coverage %',
        area: 'Citywide',
      }
    },
  },
  {
    id: 'education-gap',
    title: 'School Places Shortage',
    category: 'Social',
    desc: 'Parents are asking where their children will study next term.',
    cause: 'School capacity has not kept pace with families arriving.',
    suggestions: ['Build a Vidya Academy', 'Upgrade it for more classrooms'],
    consequences: 'Young families leave and happiness sags.',
    fixTypeId: 'school',
    fixCategory: 'public',
    xp: 75,
    credits: 320,
    detect: (c) => {
      if (c.population < 180 || c.stage < 2) return null
      const cov = c.derived.educationCoverage
      if (cov >= 0.65) return null
      return {
        severity: cov < 0.2 ? 'critical' : cov < 0.45 ? 'moderate' : 'low',
        metric: Math.round(cov * 100),
        target: 70,
        metricLabel: 'Education coverage %',
        area: 'Citywide',
      }
    },
  },
  {
    id: 'safety-gap',
    title: 'Public Safety Concerns',
    category: 'Social',
    desc: 'Residents say the outer lanes feel unwatched after dark.',
    cause: 'Police coverage does not extend across the growing district.',
    suggestions: ['Open a Cyber Police Thana (Stage 2)', 'Light busy streets with Diya Lamp Rows'],
    consequences: 'Fear of crime suppresses happiness and evening commerce.',
    fixTypeId: 'police',
    fixCategory: 'public',
    xp: 70,
    credits: 300,
    detect: (c) => {
      if (c.population < 280 || c.stage < 2) return null
      const cov = c.derived.safetyCoverage
      if (cov >= 0.6) return null
      return {
        severity: cov < 0.2 ? 'moderate' : 'low',
        metric: Math.round(cov * 100),
        target: 65,
        metricLabel: 'Safety coverage %',
        area: 'Outer districts',
      }
    },
  },
  {
    id: 'unemployment',
    title: 'Unemployment Rising',
    category: 'Economic',
    desc: 'Too many workers, too few jobs. Tea stalls gossip about the layoffs.',
    cause: 'Homes have grown faster than workplaces and shops.',
    suggestions: ['Build commercial blocks — chai, food halls, markets', 'Add industry or a tech park for bulk jobs', 'Upgrade job-rich buildings'],
    consequences: 'Idle hands lower happiness and tax income.',
    fixTypeId: 'market',
    fixCategory: 'commercial',
    xp: 75,
    credits: 350,
    detect: (c) => {
      if (c.population < 80) return null
      const rate = c.derived.employmentRate
      if (rate >= 0.6) return null
      return {
        severity: rate < 0.32 ? 'critical' : rate < 0.48 ? 'moderate' : 'low',
        metric: Math.round(rate * 100),
        target: 70,
        metricLabel: 'Employment %',
        area: 'Citywide',
      }
    },
  },
  {
    id: 'low-happiness',
    title: 'Citizens Are Unhappy',
    category: 'Social',
    desc: 'The city feels flat — complaints at the RWA office, empty parks.',
    cause: 'A mix of shortages, weak services and too little recreation.',
    suggestions: ['Fix power and water coverage first', 'Add parks, culture or a festival', 'Create jobs close to homes'],
    consequences: 'People leave, income falls and later stages stall.',
    fixTypeId: 'park',
    fixCategory: 'public',
    xp: 70,
    credits: 300,
    detect: (c) => {
      if (c.population < 60 || c.derived.happiness >= 48) return null
      const h = c.derived.happiness
      return {
        severity: h < 30 ? 'critical' : h < 40 ? 'moderate' : 'low',
        metric: Math.round(h),
        target: 60,
        metricLabel: 'Happiness %',
        area: 'Citywide',
      }
    },
  },
  {
    id: 'budget-deficit',
    title: 'Budget in Deficit',
    category: 'Economic',
    desc: 'The bahi-khaata is red — upkeep is eating more than the city earns.',
    cause: 'Many high-upkeep buildings without enough commercial income behind them.',
    suggestions: ['Build commercial income blocks', 'Research income upgrades', 'Hold a festival — tourism pays'],
    consequences: 'Credits drain until construction stalls.',
    fixTypeId: 'market',
    fixCategory: 'commercial',
    xp: 65,
    credits: 280,
    detect: (c) => {
      if (c.derived.buildingCount < 8 || c.derived.netIncome >= 0) return null
      const deficit = -c.derived.netIncome
      return {
        severity: deficit > 120 ? 'critical' : deficit > 50 ? 'moderate' : 'low',
        metric: c.derived.income,
        target: Math.max(1, c.derived.expenses),
        metricLabel: 'Income vs expenses ₹',
        area: 'City treasury',
      }
    },
  },
  {
    id: 'pollution-high',
    title: 'Pollution & Air Quality Alert',
    category: 'Environmental',
    desc: 'A visible haze hangs over the industrial wards; morning walks come with masks.',
    cause: 'Manufacturing and heavy power use outnumber parks and trees.',
    suggestions: ['Plant parks, neem and palms near industry', 'Prefer solar and fusion over dirty capacity', 'Spread green cover through dense blocks'],
    consequences: 'Health and happiness suffer until the air clears.',
    fixTypeId: 'park',
    fixCategory: 'public',
    xp: 80,
    credits: 350,
    detect: (c) => {
      const p = c.derived.pollution
      if (p <= 45) return null
      return {
        severity: p > 75 ? 'critical' : p > 60 ? 'moderate' : 'low',
        metric: 100 - p,
        target: 65,
        metricLabel: 'Clean-air index',
        area: 'Industrial wards',
      }
    },
  },
  {
    id: 'waste-backlog',
    title: 'Waste Collection Backlog',
    category: 'Environmental',
    desc: 'Garbage piles at lane ends; residents blame the missing recycling run.',
    cause: 'Population waste has outgrown processing and recycling capacity.',
    suggestions: ['Build a Make in 2099 Works — its recycling line processes city waste', 'Upgrade it for more throughput'],
    consequences: 'Dirty lanes drag happiness and invite the pollution issue next.',
    fixTypeId: 'manufacturing',
    fixCategory: 'industry',
    xp: 70,
    credits: 300,
    detect: (c) => {
      if (c.population < 200 || c.stage < 2) return null
      const cov = c.derived.wasteCoverage
      if (cov >= 0.65) return null
      return {
        severity: cov < 0.25 ? 'critical' : cov < 0.45 ? 'moderate' : 'low',
        metric: Math.round(cov * 100),
        target: 70,
        metricLabel: 'Waste processing %',
        area: 'Citywide',
      }
    },
  },
  {
    id: 'overcrowding',
    title: 'Homes are Overcrowded',
    category: 'Social',
    desc: 'Families double up in single rooms; waiting lists grow at every block.',
    cause: 'Population is nearly at — or beyond — housing capacity.',
    suggestions: ['Build residential blocks near roads and services', 'Upgrade homes for more capacity'],
    consequences: 'Overcrowding crushes happiness and stalls growth.',
    fixTypeId: 'apartment',
    fixCategory: 'residential',
    xp: 70,
    credits: 320,
    detect: (c) => {
      const free = c.derived.popCap - c.population
      const needed = Math.max(20, Math.round(c.population * 0.15))
      if (free >= needed) return null
      return {
        severity: free < 0 ? 'critical' : free < needed / 2 ? 'moderate' : 'low',
        metric: Math.max(0, Math.round(free)),
        target: needed,
        metricLabel: 'Free homes',
        area: 'Residential wards',
      }
    },
  },
  {
    id: 'green-shortage',
    title: 'Too Little Green Cover',
    category: 'Environmental',
    desc: 'Concrete to the horizon — the city has nowhere to breathe.',
    cause: 'Parks and trees have not kept up with building density.',
    suggestions: ['Plant parks and neem trees in dense blocks', 'Add lawns and flower beds along streets'],
    consequences: 'Hotter streets, worse air and lower happiness.',
    fixTypeId: 'neemtree',
    fixCategory: 'public',
    xp: 55,
    credits: 220,
    detect: (c) => {
      const needed = Math.max(4, Math.round(c.population / 70))
      if (c.derived.greenCount >= needed || c.population < 120) return null
      return {
        severity: c.derived.greenCount < needed / 2 ? 'moderate' : 'low',
        metric: c.derived.greenCount,
        target: needed,
        metricLabel: 'Green spaces',
        area: 'Citywide',
      }
    },
  },
  {
    id: 'materials-crunch',
    title: 'Construction Materials Crunch',
    category: 'Economic',
    desc: 'Builders queue at the depot — material output cannot feed the crane boom.',
    cause: 'Manufacturing and recycling output lag behind construction demand.',
    suggestions: ['Build a Make in 2099 Works', 'Research Circular City (Stage 4)', 'Demolish derelict blocks to reclaim material'],
    consequences: 'Ambitious projects stall at the materials gate.',
    fixTypeId: 'manufacturing',
    fixCategory: 'industry',
    xp: 60,
    credits: 260,
    detect: (c) => {
      if (c.derived.buildingCount < 10 || c.resources.materials > 120) return null
      if (c.derived.materialsGen >= 18) return null
      return {
        severity: c.derived.materialsGen < 9 ? 'moderate' : 'low',
        metric: Math.round(c.derived.materialsGen),
        target: 18,
        metricLabel: 'Materials output',
        area: 'Citywide',
      }
    },
  },
]

export const ISSUE_DEF_MAP: Record<string, IssueDef> = Object.fromEntries(ISSUE_DEFS.map((d) => [d.id, d]))

export function evaluateIssueSignals(ctx: CitySignalContext): IssueSignal[] {
  const out: IssueSignal[] = []
  for (const def of ISSUE_DEFS) {
    const s = def.detect(ctx)
    if (s) out.push({ defId: def.id, ...s })
  }
  return out.sort((a, b) => sevRank[b.severity] - sevRank[a.severity])
}

export interface ReconcileResult {
  issues: CityIssue[]
  created: CityIssue[]
  resolved: CityIssue[]
  escalated: CityIssue[]
  creditsReward: number
  xpReward: number
  cooldowns: Record<string, number>
}

let issueSeq = 0
function newIssueId() {
  issueSeq++
  return `issue-${Date.now().toString(36)}-${issueSeq}`
}

export const ISSUE_COOLDOWN_HOURS = 10

/**
 * Reconcile live issues against the signals derived from the actual city.
 * Resolution happens only when the underlying condition is genuinely gone.
 */
export function reconcileIssues(args: {
  existing: CityIssue[]
  signals: IssueSignal[]
  cooldowns: Record<string, number>
  clockHours: number
}): ReconcileResult {
  const { signals, clockHours } = args
  const signalMap = new Map(signals.map((s) => [s.defId, s]))
  const cooldowns = { ...args.cooldowns }
  const created: CityIssue[] = []
  const resolved: CityIssue[] = []
  const escalated: CityIssue[] = []
  let creditsReward = 0
  let xpReward = 0

  const issues = args.existing.map((issue) => {
    const signal = signalMap.get(issue.defId)
    if (issue.status === 'resolved') return issue
    if (!signal) {
      const def = ISSUE_DEF_MAP[issue.defId]
      const mult = issue.severity === 'critical' ? 1.5 : issue.severity === 'moderate' ? 1 : 0.7
      const done: CityIssue = { ...issue, status: 'resolved', resolvedAtHours: clockHours }
      resolved.push(done)
      cooldowns[issue.defId] = clockHours
      if (def) {
        xpReward += Math.round(def.xp * mult)
        creditsReward += Math.round(def.credits * mult)
      }
      return done
    }
    const def = ISSUE_DEF_MAP[issue.defId]
    const updated: CityIssue = {
      ...issue,
      severity: signal.severity,
      metric: Math.round(signal.metric),
      target: signal.target,
      metricLabel: signal.metricLabel,
      area: signal.area,
      fixTypeId: def?.fixTypeId,
      fixCategory: def?.fixCategory,
    }
    if (sevRank[signal.severity] > sevRank[issue.severity]) escalated.push(updated)
    return updated
  })

  const activeDefIds = new Set(issues.filter((i) => i.status !== 'resolved').map((i) => i.defId))
  for (const signal of signals) {
    if (activeDefIds.has(signal.defId)) continue
    const last = cooldowns[signal.defId]
    if (last !== undefined && clockHours - last < ISSUE_COOLDOWN_HOURS) continue
    const def = ISSUE_DEF_MAP[signal.defId]
    if (!def) continue
    const issue: CityIssue = {
      id: newIssueId(),
      defId: def.id,
      title: def.title,
      severity: signal.severity,
      category: def.category,
      area: signal.area,
      desc: def.desc,
      cause: def.cause,
      suggestions: def.suggestions,
      consequences: def.consequences,
      fixTypeId: def.fixTypeId,
      fixCategory: def.fixCategory,
      status: 'active',
      detectedAtHours: clockHours,
      metric: Math.round(signal.metric),
      target: signal.target,
      metricLabel: signal.metricLabel,
      xpReward: def.xp,
      creditReward: def.credits,
    }
    issues.push(issue)
    created.push(issue)
    activeDefIds.add(def.id)
  }

  // keep the save bounded: retain recent resolutions, drop the oldest
  const sorted = [...issues].sort((a, b) => b.detectedAtHours - a.detectedAtHours)
  const kept = sorted.slice(0, 40)
  return { issues: kept, created, resolved, escalated, creditsReward, xpReward, cooldowns }
}

export function activeIssues(issues: CityIssue[]): CityIssue[] {
  return issues.filter((i) => i.status !== 'resolved')
}

export function criticalIssueCount(issues: CityIssue[]): number {
  return issues.filter((i) => i.status !== 'resolved' && i.severity === 'critical').length
}

/* ─────────────────────────── citizen feedback ────────────────────────── */

interface FeedbackTemplate {
  key: string
  sentiment: CitizenFeedback['sentiment']
  who: string
  role: string
  when: (c: CitySignalContext) => boolean
  text: (c: CitySignalContext) => string
}

export const FEEDBACK_TEMPLATES: FeedbackTemplate[] = [
  {
    key: 'fb-water',
    sentiment: 'complaint',
    who: 'Sunita Devi',
    role: 'Resident, Ward 4',
    when: (c) => c.derived.waterCoverage < 0.85 && c.population > 40,
    text: () => 'Water pressure drops every morning. The tanker uncle has become a celebrity on our lane.',
  },
  {
    key: 'fb-power',
    sentiment: 'complaint',
    who: 'Kabir Sheikh',
    role: 'Night-shift nurse',
    when: (c) => c.derived.energyCoverage < 0.85 && c.population > 40,
    text: () => 'The lift stopped between floors again last night. Please fix the grid before someone gets stuck properly.',
  },
  {
    key: 'fb-roads',
    sentiment: 'complaint',
    who: 'Ramesh Yadav',
    role: 'Delivery rider',
    when: (c) => c.derived.playerUnconnectedCount >= 2,
    text: (c) => `${c.derived.playerUnconnectedCount} of the new buildings touch no road at all. My scooter is not a climbing goat.`,
  },
  {
    key: 'fb-traffic',
    sentiment: 'complaint',
    who: 'Ananya Iyer',
    role: 'Schoolteacher',
    when: (c) => c.derived.congested,
    text: () => 'The school bus took forty minutes to cross eight lanes. More roads, please — or a metro that actually stops here.',
  },
  {
    key: 'fb-jobs',
    sentiment: 'request',
    who: 'Imran Pathan',
    role: 'New graduate',
    when: (c) => c.population > 90 && c.derived.employmentRate < 0.55,
    text: () => 'We are plenty of willing hands here. Shops, workshops, anything — give us work close to home.',
  },
  {
    key: 'fb-park',
    sentiment: 'request',
    who: 'Kamala Bai',
    role: 'Morning walker',
    when: (c) => c.population > 120 && c.derived.greenCount < 5,
    text: () => 'The children play cricket on the road because there is no park to fall down in. A little green, beta?',
  },
  {
    key: 'fb-school',
    sentiment: 'request',
    who: 'Joseph Mathew',
    role: 'Parent of three',
    when: (c) => c.population > 180 && c.derived.educationCoverage < 0.5,
    text: () => 'Admission season is here and there are no school seats. Build a Vidya Academy before the rush.',
  },
  {
    key: 'fb-health',
    sentiment: 'request',
    who: 'Dr. Farah Noor',
    role: 'Clinic volunteer',
    when: (c) => c.population > 180 && c.derived.healthCoverage < 0.5,
    text: () => 'Our small clinic turns people away. A full hospital would save lives in this district.',
  },
  {
    key: 'fb-pollution',
    sentiment: 'complaint',
    who: 'Tara Menon',
    role: 'Terrace gardener',
    when: (c) => c.derived.pollution > 55,
    text: () => 'The haze eats the sunrise now. Plant something between us and the factories, please.',
  },
  {
    key: 'fb-happy',
    sentiment: 'positive',
    who: 'Nikhil Verma',
    role: 'Chai stall owner',
    when: (c) => c.derived.happiness >= 72,
    text: () => 'Business is good and the lane is smiling. Whatever the council is doing — more of it!',
  },
  {
    key: 'fb-festival',
    sentiment: 'positive',
    who: 'Meera Kulkarni',
    role: 'Garba regular',
    when: (c) => c.festivalActive,
    text: () => 'The whole city is out dancing. This is the Navadhara I tell my cousins about.',
  },
  {
    key: 'fb-transit',
    sentiment: 'request',
    who: 'Suresh Rana',
    role: 'Office worker',
    when: (c) => c.population > 250 && c.derived.transitCoverage < 0.4,
    text: () => 'An hour to cross the district by bus. A metro stop here would change our lives.',
  },
  {
    key: 'fb-crowded',
    sentiment: 'complaint',
    who: 'Preeti Sharma',
    role: 'Resident, Sky Residences',
    when: (c) => c.derived.popCap - c.population < Math.max(15, c.population * 0.12),
    text: () => 'Three families share my floor’s landing now. We need more homes, not more competition for them.',
  },
  {
    key: 'fb-clean',
    sentiment: 'positive',
    who: 'Walter D’Souza',
    role: 'Retired sailor',
    when: (c) => c.derived.wasteCoverage >= 0.7 && c.population > 200,
    text: () => 'Lanes are swept, bins are emptied. The recycling works actually works.',
  },
]

export function pickFeedback(c: CitySignalContext, cooldowns: Record<string, number>): FeedbackTemplate | null {
  const eligible = FEEDBACK_TEMPLATES.filter(
    (t) => t.when(c) && c.clockHours - (cooldowns[t.key] ?? -999) >= 14,
  )
  if (!eligible.length) return null
  // deterministic rotation weighted toward complaints the player has not acted on
  return eligible[Math.floor(Math.random() * eligible.length)]
}

export function feedbackFromTemplate(t: FeedbackTemplate, c: CitySignalContext): Omit<CitizenFeedback, 'id'> {
  return {
    who: t.who,
    role: t.role,
    text: t.text(c),
    sentiment: t.sentiment,
    day: Math.floor(c.clockHours / 24) + 1,
    timeHours: c.clockHours,
  }
}

export const FEEDBACK_KEY_OF = (t: FeedbackTemplate) => t.key

/* ───────────────────────────── random events ─────────────────────────── */

export interface RandomEventEffect {
  credits: number
  materials: number
  tech: number
  xp: number
}

export interface RandomEventDef {
  id: string
  title: string
  hindi: string
  tone: 'positive' | 'neutral' | 'challenging'
  cooldownHours: number
  when: (c: CitySignalContext) => boolean
  body: (c: CitySignalContext) => string
  effect: (c: CitySignalContext) => RandomEventEffect
}

const countType = (c: CitySignalContext, id: string) => c.buildings.filter((b) => b.typeId === id).length

export const RANDOM_EVENTS: RandomEventDef[] = [
  {
    id: 'tourism-boom',
    title: 'Tourism Boom',
    hindi: 'पर्यटन उछाल',
    tone: 'positive',
    cooldownHours: 30,
    when: (c) => c.derived.commercialCount >= 2 && c.stage >= 2,
    body: () => 'Travel creators descend on the neon bazaars. Hotels fill; the city briefly trends worldwide.',
    effect: (c) => ({ credits: 350 + c.derived.commercialCount * 60, materials: 0, tech: 0, xp: 35 }),
  },
  {
    id: 'business-expansion',
    title: 'Local Business Expands',
    hindi: 'व्यापार विस्तार',
    tone: 'positive',
    cooldownHours: 26,
    when: (c) => c.derived.commercialCount >= 1,
    body: () => 'A beloved Kirana chain opens a second outlet and a proper warehouse. Jobs follow.',
    effect: (c) => ({ credits: 180 + c.derived.commercialCount * 40, materials: 30, tech: 0, xp: 30 }),
  },
  {
    id: 'export-order',
    title: 'Export Order Lands',
    hindi: 'निर्यात आदेश',
    tone: 'positive',
    cooldownHours: 30,
    when: (c) => countType(c, 'manufacturing') >= 1,
    body: () => 'An overseas buyer orders a full run of modular building kits. The works run double shifts.',
    effect: (c) => ({ credits: 420, materials: 90, tech: 10, xp: 40 }),
  },
  {
    id: 'community-volunteering',
    title: 'Community Volunteering Day',
    hindi: 'श्रमदान',
    tone: 'positive',
    cooldownHours: 24,
    when: (c) => c.derived.happiness >= 62 && c.population > 100,
    body: () => 'Hundreds of residents turn up with brooms, paint and seedlings. Whole lanes are refreshed by noon.',
    effect: () => ({ credits: 120, materials: 45, tech: 0, xp: 35 }),
  },
  {
    id: 'student-grant',
    title: 'Student Innovation Grant',
    hindi: 'छात्र अनुदान',
    tone: 'positive',
    cooldownHours: 28,
    when: (c) => countType(c, 'school') >= 1,
    body: () => 'Vidya Academy students win a state robotics grant. The lab gets new kits and new respect.',
    effect: () => ({ credits: 150, materials: 0, tech: 45, xp: 35 }),
  },
  {
    id: 'investor-visit',
    title: 'Investor Delegation Visits',
    hindi: 'निवेशक दौरा',
    tone: 'neutral',
    cooldownHours: 40,
    when: (c) => c.population > 220 && c.derived.netIncome > 0,
    body: () => 'A delegation tours the district, takes notes, eats excellent street food and leaves a letter of intent.',
    effect: (c) => ({ credits: 300 + Math.round(c.population * 0.4), materials: 40, tech: 15, xp: 30 }),
  },
  {
    id: 'seasonal-demand',
    title: 'Seasonal Demand Surge',
    hindi: 'मौसमी माँग',
    tone: 'neutral',
    cooldownHours: 22,
    when: (c) => c.derived.commercialCount >= 2,
    body: () => 'Festival season demand spikes for sweets, cloth and gifts. Bazaars run late into the night.',
    effect: (c) => ({ credits: 160 + c.derived.commercialCount * 35, materials: 0, tech: 0, xp: 20 }),
  },
  {
    id: 'monsoon-harvest',
    title: 'Monsoon Harvest Bonus',
    hindi: 'वर्षा बोनस',
    tone: 'neutral',
    cooldownHours: 20,
    when: (c) => c.weather === 'rain' && countType(c, 'waterplant') >= 1,
    body: () => 'The Jal Shakti harvesters drink deep in the rain. Storage tanks brim — a small, welcome surplus.',
    effect: () => ({ credits: 90, materials: 25, tech: 0, xp: 20 }),
  },
  {
    id: 'road-repairs',
    title: 'Unexpected Road Repairs',
    hindi: 'सड़क मरम्मत',
    tone: 'challenging',
    cooldownHours: 34,
    when: (c) => c.derived.roadCount > 140,
    body: () => 'Monsoon subsidence opens cracks on the ring roads. Emergency resurfacing bills land on the treasury.',
    effect: (c) => ({ credits: -Math.min(320, 120 + c.derived.roadCount), materials: -30, tech: 0, xp: 15 }),
  },
  {
    id: 'heatwave',
    title: 'Heatwave Watch',
    hindi: 'लू का प्रकोप',
    tone: 'challenging',
    cooldownHours: 36,
    when: (c) => c.population > 300 && c.weather !== 'rain',
    body: () => 'A fierce heatwave pushes demand for water and power to the edge. Cooling centres open in every park.',
    effect: (c) => ({ credits: -Math.min(260, 80 + Math.round(c.population * 0.15)), materials: 0, tech: 0, xp: 15 }),
  },
  {
    id: 'traffic-surge',
    title: 'Traffic Surge',
    hindi: 'ट्रैफ़िक उछाल',
    tone: 'challenging',
    cooldownHours: 30,
    when: (c) => c.derived.buildingCount > 30 && c.derived.congested,
    body: () => 'A wedding-season surge plus delivery peaks gridlocks the centre. Tempers — and fuel bills — rise.',
    effect: (c) => ({ credits: -Math.min(240, 60 + c.derived.buildingCount * 3), materials: 0, tech: 0, xp: 15 }),
  },
  {
    id: 'maintenance-spike',
    title: 'Maintenance Costs Spike',
    hindi: 'रखरखाव खर्च',
    tone: 'challenging',
    cooldownHours: 32,
    when: (c) => c.derived.buildingCount > 35,
    body: () => 'Aging lifts, pumps and signals all demand servicing in the same week. The maintenance ledger groans.',
    effect: (c) => ({ credits: -Math.min(380, 100 + c.derived.buildingCount * 4), materials: -20, tech: 0, xp: 15 }),
  },
]

export function eligibleEvents(c: CitySignalContext, cooldowns: Record<string, number>): RandomEventDef[] {
  return RANDOM_EVENTS.filter(
    (e) => e.when(c) && c.clockHours - (cooldowns[e.id] ?? -999) >= e.cooldownHours,
  )
}

/* ─────────────────────────── contextual tips ─────────────────────────── */

export interface TipDef {
  id: string
  title: string
  body: string
  when: (c: CitySignalContext) => boolean
}

export const TIPS: TipDef[] = [
  {
    id: 'tip-water',
    title: 'Water is running short',
    body: 'Coverage below 90% will drain happiness. A Jal Shakti Plant or an upgrade closes the gap.',
    when: (c) => c.derived.waterCoverage < 0.9 && c.derived.buildingCount >= 6,
  },
  {
    id: 'tip-power',
    title: 'The grid is strained',
    body: 'Power coverage under 90% risks brownouts. Solar arrays are cheap; fusion arrives at Stage 4.',
    when: (c) => c.derived.energyCoverage < 0.9 && c.derived.buildingCount >= 6,
  },
  {
    id: 'tip-jobs',
    title: 'Jobs lag behind homes',
    body: 'Citizens without work pull happiness down. Commercial blocks and industry hire fast.',
    when: (c) => c.population > 90 && c.derived.employmentRate < 0.55,
  },
  {
    id: 'tip-connect',
    title: 'Some blocks touch no road',
    body: 'Buildings work best next to roads. Lay a road tile against an isolated footprint to connect it.',
    when: (c) => c.derived.playerUnconnectedCount >= 3,
  },
  {
    id: 'tip-pollution',
    title: 'The air is getting heavy',
    body: 'Industry raises pollution; parks and neem trees pull it back down. Green cover near factories helps most.',
    when: (c) => c.derived.pollution > 55,
  },
  {
    id: 'tip-budget',
    title: 'The treasury is bleeding',
    body: 'Expenses exceed income. Commercial buildings and festivals bring credits in; check the City Overview.',
    when: (c) => c.derived.netIncome < -20 && c.derived.buildingCount >= 10,
  },
]
