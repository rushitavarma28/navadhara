import type { MissionDef, MissionContext } from './types'
import { getBuildingDef } from './catalog'

function playerBuilt(ctx: MissionContext) {
  return ctx.buildings.filter((b) => b.typeId !== 'road' && b.player !== false)
}

function countType(ctx: MissionContext, id: string) {
  return playerBuilt(ctx).filter((b) => b.typeId === id).length
}
function countCategory(ctx: MissionContext, category: string) {
  return playerBuilt(ctx).filter((b) => getBuildingDef(b.typeId)?.category === category).length
}
function countPlayerRoads(ctx: MissionContext) {
  return ctx.buildings.filter((b) => b.typeId === 'road' && b.player !== false).length
}

export const MISSIONS: MissionDef[] = [
  // ── Stage 1 ────────────────────────────────────────────────────────────────
  {
    id: 's1-home',
    stage: 1,
    title: 'A Place to Call Home',
    hindi: 'नया घर',
    desc: 'Construct your first residential complex. Every city begins with a home.',
    target: 1,
    suffix: '',
    metric: (c) => countCategory(c, 'residential'),
    reward: { credits: 400, materials: 40 },
  },
  {
    id: 's1-water',
    stage: 1,
    title: 'Jal Hai Jeevan',
    hindi: 'जल है जीवन',
    desc: 'Raise total water production to 55 units to keep the district flowing.',
    target: 55,
    suffix: '',
    metric: (c) => c.derived.waterProd,
    reward: { credits: 350, materials: 30 },
  },
  {
    id: 's1-energy',
    stage: 1,
    title: 'Andheron Se Roshni',
    hindi: 'अंधेरों से रोशनी',
    desc: 'Raise total energy production to 60 units. The city must glow.',
    target: 60,
    suffix: '',
    metric: (c) => c.derived.energyProd,
    reward: { credits: 350, materials: 30 },
  },
  {
    id: 's1-pop',
    stage: 1,
    kind: 'population',
    title: 'The First Mohalla',
    hindi: 'पहला मोहल्ला',
    desc: 'Grow your population to 100 citizens.',
    target: 100,
    suffix: '',
    metric: (c) => Math.floor(c.population),
    reward: { credits: 600, materials: 60 },
  },
  {
    id: 's1-park',
    stage: 1,
    title: 'A Little Green',
    hindi: 'हरा-भरा',
    desc: 'Build a park. A city breathes through its public spaces.',
    target: 1,
    suffix: '',
    metric: (c) => countType(c, 'park'),
    reward: { credits: 300, tech: 15 },
  },
  {
    id: 's1-road',
    stage: 1,
    title: 'Streets That Connect',
    hindi: 'जुड़ती गलियाँ',
    desc: 'Lay 12 roads of your own so every new block can reach the district rings.',
    target: 12,
    suffix: '',
    metric: (c) => countPlayerRoads(c),
    reward: { credits: 400, materials: 35 },
  },
  {
    id: 's1-community',
    stage: 1,
    title: 'The Evening Adda',
    hindi: 'शाम की महफ़िल',
    desc: 'Open a Chai Ghar — the community living room of every Indian street.',
    target: 1,
    suffix: '',
    metric: (c) => countType(c, 'chai'),
    reward: { credits: 300, materials: 25 },
  },
  {
    id: 's1-happy',
    stage: 1,
    title: 'Happy City',
    hindi: 'खुशहाल शहर',
    desc: 'Reach a happiness rating of 82%.',
    target: 82,
    suffix: '%',
    metric: (c) => c.derived.happiness,
    reward: { credits: 1000, materials: 100, tech: 20 },
  },

  // ── Stage 2 ────────────────────────────────────────────────────────────────
  {
    id: 's2-commerce',
    stage: 2,
    title: 'Bazaar of Tomorrow',
    hindi: 'कल का बाज़ार',
    desc: 'Establish a commercial district with 3 commercial buildings.',
    target: 3,
    suffix: '',
    metric: (c) => countCategory(c, 'commercial'),
    reward: { credits: 900, materials: 80 },
  },
  {
    id: 's2-pop',
    stage: 2,
    kind: 'population',
    title: 'The Growing City',
    hindi: 'बढ़ता शहर',
    desc: 'Reach a population of 300 citizens.',
    target: 300,
    suffix: '',
    metric: (c) => Math.floor(c.population),
    reward: { credits: 1200, materials: 120 },
  },
  {
    id: 's2-hospital',
    stage: 2,
    title: 'Care for All',
    hindi: 'सबका इलाज',
    desc: 'Build a hospital so no resident is left behind.',
    target: 1,
    suffix: '',
    metric: (c) => countType(c, 'hospital'),
    reward: { credits: 700, tech: 15 },
  },
  {
    id: 's2-school',
    stage: 2,
    title: 'Vidya for Every Child',
    hindi: 'हर बच्चे के लिए विद्या',
    desc: 'Build a school for the next generation of builders.',
    target: 1,
    suffix: '',
    metric: (c) => countType(c, 'school'),
    reward: { credits: 700, tech: 20 },
  },
  {
    id: 's2-jobs',
    stage: 2,
    title: 'Work for Every Hand',
    hindi: 'हर हाथ को काम',
    desc: 'Reach 65% employment across the city.',
    target: 65,
    suffix: '%',
    metric: (c) => Math.round(c.derived.employmentRate * 100),
    reward: { credits: 900, materials: 60 },
  },
  {
    id: 's2-tech',
    stage: 2,
    title: 'Silicon Saraswati',
    hindi: 'सिलिकॉन सरस्वती',
    desc: 'Accumulate 25 technology points with a tech park.',
    target: 25,
    suffix: ' TP',
    metric: (c) => Math.floor(c.resources.tech),
    reward: { credits: 800, materials: 80 },
  },
  {
    id: 's2-transit',
    stage: 2,
    title: 'Last-Mile Lifeline',
    hindi: 'आख़िरी मील',
    desc: 'Build a Volt Point EV hub so scooters, rickshaws and drones can recharge anywhere.',
    target: 1,
    suffix: '',
    metric: (c) => countType(c, 'ev'),
    reward: { credits: 650, tech: 15 },
  },
  {
    id: 's2-safety',
    stage: 2,
    title: 'Safe Streets, Calm Nights',
    hindi: 'सुरक्षित गलियाँ',
    desc: 'Open a Cyber Police Thana so every neighbourhood feels looked after.',
    target: 1,
    suffix: '',
    metric: (c) => countType(c, 'police'),
    reward: { credits: 650, materials: 50 },
  },
  {
    id: 's2-capacity',
    stage: 2,
    title: 'Room to Grow',
    hindi: 'बढ़ने की जगह',
    desc: 'Raise housing capacity to 220 so new families have somewhere to land.',
    target: 220,
    suffix: '',
    metric: (c) => c.derived.popCap,
    reward: { credits: 800, materials: 70 },
  },
  {
    id: 's2-happy',
    stage: 2,
    title: 'A City That Smiles',
    hindi: 'मुस्कुराता शहर',
    desc: 'Reach a happiness rating of 75%.',
    target: 75,
    suffix: '%',
    metric: (c) => c.derived.happiness,
    reward: { credits: 1400, materials: 150, tech: 25 },
  },

  // ── Stage 3 ────────────────────────────────────────────────────────────────
  {
    id: 's3-mall',
    stage: 3,
    title: 'Retail Constellation',
    hindi: 'खरीदारी का सितारा',
    desc: 'Build Navadhara Mall and light up the retail skyline.',
    target: 1,
    suffix: '',
    metric: (c) => countType(c, 'mall'),
    reward: { credits: 1500, materials: 120 },
  },
  {
    id: 's3-metro',
    stage: 3,
    title: 'Metro Lifeline',
    hindi: 'मेट्रो जीवनरेखा',
    desc: 'Construct a metro station to link the district to the elevated line.',
    target: 1,
    suffix: '',
    metric: (c) => countType(c, 'metro'),
    reward: { credits: 1500, tech: 25 },
  },
  {
    id: 's3-data',
    stage: 3,
    title: 'Digital Dhara',
    hindi: 'डिजिटल धारा',
    desc: 'Build a data centre to power the city’s digital twin.',
    target: 1,
    suffix: '',
    metric: (c) => countType(c, 'datacenter'),
    reward: { credits: 1000, tech: 30 },
  },
  {
    id: 's3-pop',
    stage: 3,
    kind: 'population',
    title: 'Neon Neighbourhoods',
    hindi: 'नियॉन मोहल्ले',
    desc: 'Grow the population to 700 citizens.',
    target: 700,
    suffix: '',
    metric: (c) => Math.floor(c.population),
    reward: { credits: 2000, materials: 160 },
  },
  {
    id: 's3-tech',
    stage: 3,
    title: 'Smart Infrastructure',
    hindi: 'स्मार्ट ढांचा',
    desc: 'Accumulate 80 technology points.',
    target: 80,
    suffix: ' TP',
    metric: (c) => Math.floor(c.resources.tech),
    reward: { credits: 1400, materials: 80 },
  },
  {
    id: 's3-waste',
    stage: 3,
    title: 'Zero-Waste Wards',
    hindi: 'शून्य कचरा',
    desc: 'Bring recycling and waste processing to 70% coverage with Make in 2099 works.',
    target: 70,
    suffix: '%',
    metric: (c) => Math.round(c.derived.wasteCoverage * 100),
    reward: { credits: 1200, materials: 120 },
  },
  {
    id: 's3-green',
    stage: 3,
    title: 'Breathing Room',
    hindi: 'हरी साँस',
    desc: 'Plant or build 6 green spaces — parks, lawns, neem and palms across the district.',
    target: 6,
    suffix: '',
    metric: (c) => c.derived.greenCount,
    reward: { credits: 900, tech: 20 },
  },
  {
    id: 's3-budget',
    stage: 3,
    title: 'A Balanced Bahi-Khaata',
    hindi: 'संतुलित बजट',
    desc: 'Run a balanced budget: city income must meet or beat expenses.',
    target: 1,
    suffix: '',
    metric: (c) => (c.derived.netIncome >= 0 ? 1 : 0),
    reward: { credits: 1300, tech: 20 },
  },
  {
    id: 's3-happy',
    stage: 3,
    title: 'The Electric Smile',
    hindi: 'बिजलीली मुस्कान',
    desc: 'Reach a happiness rating of 78%.',
    target: 78,
    suffix: '%',
    metric: (c) => c.derived.happiness,
    reward: { credits: 2200, materials: 160, tech: 40 },
  },

  // ── Stage 4 ────────────────────────────────────────────────────────────────
  {
    id: 's4-research',
    stage: 4,
    title: 'The Thinking City',
    hindi: 'सोचता शहर',
    desc: 'Build a research lab and join the future of Indian science.',
    target: 1,
    suffix: '',
    metric: (c) => countType(c, 'research'),
    reward: { credits: 2200, tech: 50 },
  },
  {
    id: 's4-smart',
    stage: 4,
    title: 'Homes That Know You',
    hindi: 'समझदार घर',
    desc: 'Construct a smart residential tower.',
    target: 1,
    suffix: '',
    metric: (c) => countType(c, 'smart'),
    reward: { credits: 1800, materials: 150 },
  },
  {
    id: 's4-culture',
    stage: 4,
    title: 'Kala aur Kal',
    hindi: 'कला और कल',
    desc: 'Build a cultural centre — technology must remember its soul.',
    target: 1,
    suffix: '',
    metric: (c) => countType(c, 'culture'),
    reward: { credits: 2000, tech: 40 },
  },
  {
    id: 's4-pop',
    stage: 4,
    kind: 'population',
    title: 'Smart Metropolis',
    hindi: 'स्मार्ट महानगर',
    desc: 'Reach a population of 1,300 citizens.',
    target: 1300,
    suffix: '',
    metric: (c) => Math.floor(c.population),
    reward: { credits: 3000, materials: 260 },
  },
  {
    id: 's4-happy',
    stage: 4,
    title: 'Wellbeing by Design',
    hindi: 'खुशी का डिज़ाइन',
    desc: 'Reach a happiness rating of 82%.',
    target: 82,
    suffix: '%',
    metric: (c) => c.derived.happiness,
    reward: { credits: 3200, materials: 220, tech: 60 },
  },
  {
    id: 's4-renewable',
    stage: 4,
    title: 'Surya aur Agni',
    hindi: 'सूर्य और अग्नि',
    desc: 'Build 2 renewable plants — solar arrays or the Agni fusion star.',
    target: 2,
    suffix: '',
    metric: (c) => countType(c, 'solar') + countType(c, 'fusion'),
    reward: { credits: 2000, tech: 50 },
  },
  {
    id: 's4-cleanair',
    stage: 4,
    title: 'Saaf Hawa',
    hindi: 'साफ़ हवा',
    desc: 'Get pollution down to 35 or below with green cover around industry.',
    target: 65,
    suffix: '',
    metric: (c) => 100 - c.derived.pollution,
    reward: { credits: 2000, tech: 40 },
  },
  {
    id: 's4-transit',
    stage: 4,
    title: 'Metro for the Masses',
    hindi: 'सबके लिए मेट्रो',
    desc: 'Reach 60% transit coverage with metro stations and EV hubs.',
    target: 60,
    suffix: '%',
    metric: (c) => Math.round(c.derived.transitCoverage * 100),
    reward: { credits: 2200, materials: 180 },
  },
  {
    id: 's4-festival',
    stage: 4,
    title: 'Celebrate the City',
    hindi: 'शहर का उत्सव',
    desc: 'Host any festival from the Events panel.',
    target: 1,
    suffix: '',
    metric: (c) => c.state.stats.festivalsHosted,
    reward: { credits: 2500, tech: 40 },
  },

  // ── Stage 5 ────────────────────────────────────────────────────────────────
  {
    id: 's5-stadium',
    stage: 5,
    title: 'A Stage for Millions',
    hindi: 'करोड़ों का मंच',
    desc: 'Build the Nav Khel Stadium.',
    target: 1,
    suffix: '',
    metric: (c) => countType(c, 'stadium'),
    reward: { credits: 4000, materials: 300 },
  },
  {
    id: 's5-pop',
    stage: 5,
    kind: 'population',
    title: 'The Megacity',
    hindi: 'महानगर',
    desc: 'Reach a population of 2,200 citizens.',
    target: 2200,
    suffix: '',
    metric: (c) => Math.floor(c.population),
    reward: { credits: 5000, materials: 400, tech: 100 },
  },
  {
    id: 's5-happy',
    stage: 5,
    title: 'A Future Worth Living',
    hindi: 'जीने लायक भविष्य',
    desc: 'Reach a happiness rating of 85%.',
    target: 85,
    suffix: '%',
    metric: (c) => c.derived.happiness,
    reward: { credits: 6000, tech: 120 },
  },
  {
    id: 's5-green',
    stage: 5,
    title: 'The Green Metropolis',
    hindi: 'हरा महानगर',
    desc: 'Grow 10 green spaces so the megacity breathes from end to end.',
    target: 10,
    suffix: '',
    metric: (c) => c.derived.greenCount,
    reward: { credits: 3500, tech: 60 },
  },
  {
    id: 's5-problemsolver',
    stage: 5,
    title: 'The Problem-Solver',
    hindi: 'समस्या-समाधान',
    desc: 'Resolve 2 city issues from the Issues dashboard — a metropolis is judged by how it fixes itself.',
    target: 2,
    suffix: '',
    metric: (c) => c.state.stats.issuesResolved,
    reward: { credits: 4000, tech: 80 },
  },
  {
    id: 's5-tech',
    stage: 5,
    title: 'Navadhara 2099',
    hindi: 'नवधारा २०९९',
    desc: 'Accumulate 220 technology points and complete the metropolis.',
    target: 220,
    suffix: ' TP',
    metric: (c) => Math.floor(c.resources.tech),
    reward: { credits: 10000, materials: 600, tech: 150 },
  },
]

export function missionsForStage(stage: number) {
  return MISSIONS.filter((m) => m.stage === stage)
}

export function missionProgress(m: MissionDef, ctx: MissionContext) {
  const current = Math.min(m.target, m.metric(ctx))
  return { current: Math.max(0, current), target: m.target, ratio: Math.min(1, current / m.target) }
}

/* ─────────────── population HUD synchronisation ───────────────
   Three distinct values, never conflated:
   - current population (actual residents)
   - housing capacity (derived.popCap, from residential buildings)
   - the active population mission's target (this stage, incomplete)
   The top HUD shows population against the mission target while one
   is active, and against true capacity otherwise. */

export function activePopulationMission(stage: number, completedMissions: string[]): MissionDef | null {
  return (
    missionsForStage(stage).find((m) => m.kind === 'population' && !completedMissions.includes(m.id)) ?? null
  )
}

export interface PopulationHudState {
  current: number
  /** denominator shown in the HUD: mission target in mission mode, else capacity */
  denominator: number
  target: number | null
  capacity: number
  mode: 'mission' | 'capacity'
  /** true when housing cannot yet hold the mission target population */
  capacityShort: boolean
  /** homes still needed (capacity terms) before the target is reachable */
  capacityGap: number
  ratio: number
}

export function populationHudState(args: {
  population: number
  popCap: number
  stage: number
  completedMissions: string[]
}): PopulationHudState {
  const mission = activePopulationMission(args.stage, args.completedMissions)
  const target = mission ? mission.target : null
  const denominator = target ?? args.popCap
  return {
    current: Math.floor(args.population),
    denominator,
    target,
    capacity: args.popCap,
    mode: target !== null ? 'mission' : 'capacity',
    capacityShort: target !== null && args.popCap < target,
    capacityGap: target !== null ? Math.max(0, target - args.popCap) : 0,
    ratio: denominator > 0 ? Math.min(1, args.population / denominator) : 0,
  }
}
