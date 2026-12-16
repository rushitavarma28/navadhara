import { BUILDINGS } from './catalog'
import type { BuildingCategory, DerivedStats, PlacedBuilding } from './types'

export interface TutorialContext {
  buildings: PlacedBuilding[]
  derived: DerivedStats
  population: number
  stage: number
  buildOpen: boolean
  panelTab: string
  rightPanelOpen: boolean
  modal: string | null
  selectedTypeId: string | null
}

export type TutorialActionId =
  | 'openBuild'
  | 'startApartment'
  | 'startRoad'
  | 'startWater'
  | 'startSolar'
  | 'startPark'
  | 'openMissions'
  | 'openIssues'
  | 'openCity'
  | 'openEvents'
  | 'finish'

export interface TutorialStep {
  id: string
  title: string
  hindi: string
  body: string
  /** guided action shown as the primary button */
  action?: TutorialActionId
  actionLabel?: string
  /** when true, Next stays disabled until `completeWhen` is satisfied by real gameplay */
  gated?: boolean
  completeWhen?: (c: TutorialContext) => boolean
}

function playerCount(c: TutorialContext, typeId: string): number {
  return c.buildings.filter((b) => b.typeId === typeId && b.player !== false).length
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'welcome',
    title: 'Welcome, Chief Planner',
    hindi: 'नवधारा',
    body: 'This is Navadhara — twelve citizens, a quiet district grid, one water plant, one solar array and a city waiting to happen. You are its planner and administrator: every home, road, bill and festival runs through you.',
  },
  {
    id: 'interface',
    title: 'Reading the City OS',
    hindi: 'शहर ओएस',
    body: 'The top strip is live: credits, materials and tech (left), citizens and happiness, then power and water coverage with bars that turn gold and red as they strain. The clock (right) drives day-night, weather and festivals; pause or speed time there. The rail on the left switches between Build, City, panels, Walk mode and settings.',
  },
  {
    id: 'build-menu',
    title: 'Open the Construction Bureau',
    hindi: 'निर्माण ब्यूरो',
    body: 'The Build menu groups every structure into six families. Locked cards show the stage they unlock at. Tap a card to pick it up, rotate with R, and click the ground to place — a green ghost means the spot is legal and paid for.',
    action: 'openBuild',
    actionLabel: 'Open Build Menu',
    gated: true,
    completeWhen: (c) => c.buildOpen,
  },
  {
    id: 'first-home',
    title: 'Build the First Mohalla',
    hindi: 'पहला मोहल्ला',
    body: 'Place an Aavaas Apartment (₹450 · 30 mats, 2×2 tiles). Homes raise citizen capacity; without them nobody can move in. Ideally touch a road — connected buildings serve the city best. One apartment near the starter rings is a perfect first choice.',
    action: 'startApartment',
    actionLabel: 'Pick Aavaas Apartments',
    gated: true,
    completeWhen: (c) => playerCount(c, 'apartment') + playerCount(c, 'tower') + playerCount(c, 'luxury') + playerCount(c, 'smart') > 0,
  },
  {
    id: 'roads',
    title: 'Roads Are the City’s Veins',
    hindi: 'सड़कें',
    body: 'A Smart Road costs just ₹25. Click-drag along the grid to extend streets. Buildings that touch a road count as connected — isolated blocks drag happiness down and eventually raise a City Issue. Roads also relieve congestion: dense blocks need road tiles around them.',
    action: 'startRoad',
    actionLabel: 'Pick Smart Road',
    gated: true,
    completeWhen: (c) => playerCount(c, 'road') > 0,
  },
  {
    id: 'water',
    title: 'Jal Hai Jeevan',
    hindi: 'जल है जीवन',
    body: 'Every home, shop and factory drinks water. A Jal Shakti Plant (₹700 · 35 mats) harvests and recycles for the whole district. Watch the blue Water bar in the top strip — gold or red means build or upgrade before citizens start leaving.',
    action: 'startWater',
    actionLabel: 'Pick Jal Shakti Plant',
    gated: true,
    completeWhen: (c) => playerCount(c, 'waterplant') > 0 || c.derived.waterCoverage >= 0.98,
  },
  {
    id: 'power',
    title: 'Light the Streets',
    hindi: 'रोशनी',
    body: 'Surya Solar (₹900 · 50 mats) feeds the micro-grid by day; the Agni fusion plant (Stage 4) powers whole districts. The Power bar shows generation versus demand — keep it green. New buildings automatically draw from this shared grid.',
    action: 'startSolar',
    actionLabel: 'Pick Surya Solar Grid',
    gated: true,
    completeWhen: (c) => playerCount(c, 'solar') + playerCount(c, 'fusion') > 0 || c.derived.energyCoverage >= 0.98,
  },
  {
    id: 'park',
    title: 'A City Must Breathe',
    hindi: 'हरा-भरा',
    body: 'Place an Amrit Udyan park (₹380 · 18 mats). Green spaces raise happiness, cool streets and clean the air around industry. Lawns, neem trees and flower beds are the cheap way to stitch green through busy wards.',
    action: 'startPark',
    actionLabel: 'Pick Amrit Udyan Park',
    gated: true,
    completeWhen: (c) => playerCount(c, 'park') > 0,
  },
  {
    id: 'objectives',
    title: 'Objectives Keep You Oriented',
    hindi: 'लक्ष्य',
    body: 'The Objectives panel lists this stage’s missions with live progress bars and rewards. Complete them all to advance a stage and unlock new buildings. The tracker card in the corner always shows your next objective — you will never wonder what to do next.',
    action: 'openMissions',
    actionLabel: 'Open Objectives',
    gated: true,
    completeWhen: (c) => c.rightPanelOpen && c.panelTab === 'missions',
  },
  {
    id: 'issues',
    title: 'The City Will Ask for Help',
    hindi: 'शहर की समस्याएँ',
    body: 'As Navadhara grows it generates real issues from real statistics: water shortages when demand outruns plants, congestion when roads lag, unemployment when homes outpace jobs. The Issues dashboard explains each cause and suggests a fix — resolve them for XP and credits.',
    action: 'openIssues',
    actionLabel: 'Open City Issues',
    gated: true,
    completeWhen: (c) => c.rightPanelOpen && c.panelTab === 'issues',
  },
  {
    id: 'finances',
    title: 'Mind the Bahi-Khaata',
    hindi: 'बही-खाता',
    body: 'Income arrives from buildings and citizens; upkeep leaves every tick. The City Overview shows the healthy picture at a glance — population, jobs, coverage, pollution and green cover. A red budget becomes a City Issue long before it becomes a crisis.',
    action: 'openCity',
    actionLabel: 'Open City Overview',
    gated: true,
    completeWhen: (c) => c.modal === 'city',
  },
  {
    id: 'time-and-walk',
    title: 'Time, Weather and Walking',
    hindi: 'समय और सैर',
    body: 'Time flows continuously — speed it up with the ×2/×4 controls or pause to plan. Monsoon rain lifts water harvesting and brings its own festival. Switch to Walk mode any time to stroll your streets as your avatar, visit buildings and eat at the stalls.',
  },
  {
    id: 'festival',
    title: 'Finish Stage 1, Light the Sky',
    hindi: 'उत्सव',
    body: 'Complete every Stage 1 objective and Navadhara throws its first Founder’s Festival: marigold torans, lanterns and dhol drums across the district. Later you can host Diwali, Holi, Navratri and more — each with its own look, and a tourism payout when it concludes.',
    action: 'openEvents',
    actionLabel: 'See Festivals',
  },
  {
    id: 'finish',
    title: 'The City Is Yours',
    hindi: 'शुभारंभ',
    body: 'You know the loop now: learn, build, complete objectives, celebrate, expand, solve issues, unlock — and repeat with bigger decisions each stage. Replay this guide any time from the Help / Learning Centre. Shubharambh, planner.',
    action: 'finish',
    actionLabel: 'Begin Planning',
  },
]

export const TUTORIAL_STEP_COUNT = TUTORIAL_STEPS.length

/* ─────────────────────── category & topic lessons ────────────────────── */

export interface CategoryGuide {
  category: BuildingCategory
  what: string
  why: string
  place: string
  poor: string
}

export const CATEGORY_GUIDES: Record<BuildingCategory, CategoryGuide> = {
  residential: {
    category: 'residential',
    what: 'Homes — apartments, towers and smart residences that house citizens.',
    why: 'Population capacity gates everything: no homes, no workers, no taxpayers.',
    place: 'Touching roads, near water and power headroom, and close to jobs and parks.',
    poor: 'Isolated towers far from roads strain services and happiness.',
  },
  commercial: {
    category: 'commercial',
    what: 'Shops and services — chai ghars, food halls, bazaars, malls and cinemas.',
    why: 'They create jobs, earn income and keep daily life within walking distance.',
    place: 'Near homes and on busy roads; clusters form lively bazaar streets.',
    poor: 'Shops stranded without customers waste upkeep and road money.',
  },
  industry: {
    category: 'industry',
    what: 'Utilities and works — water, solar, fusion, factories, tech and research.',
    why: 'They produce the water, power, materials and tech every other sector consumes.',
    place: 'Edge of districts for factories (pollution!), room around solar fields, road access for all.',
    poor: 'Factories tucked into housing export their pollution to neighbours.',
  },
  transport: {
    category: 'transport',
    what: 'Roads, metro, EV hubs and traffic signals that move the city.',
    why: 'Connectivity decides whether buildings actually serve citizens, and congestion follows supply.',
    place: 'Ring and grid roads first, then metro/EV where density is highest.',
    poor: 'Towering blocks on a single lane gridlock the whole centre.',
  },
  public: {
    category: 'public',
    what: 'Care and green — hospitals, schools, police, parks, trees and lawns.',
    why: 'Coverage of these services is what happiness and later-stage growth are made of.',
    place: 'Schools and hospitals near homes; parks woven through dense wards; trees by roads and factories.',
    poor: 'One hospital for a megacity means queues measured in kilometres.',
  },
  culture: {
    category: 'culture',
    what: 'Culture and celebration — Kala Kendra, stadiums, arcades and festival decor.',
    why: 'Culture lifts happiness, draws tourists and gives the megacity a soul worth visiting.',
    place: 'Central, visible plots near parks and the bazaar so festivals can spill into streets.',
    poor: 'A stadium at the district edge still works — it just hums quietly.',
  },
}

export interface TopicLesson {
  id: string
  title: string
  hindi: string
  what: string
  why: string
  place: string
  needsRoad: boolean
  poor: string
  buildingIds: string[]
}

export const TOPIC_LESSONS: TopicLesson[] = [
  {
    id: 'residential',
    title: 'Residential Zones',
    hindi: 'आवास',
    what: 'Homes for citizens, from 30-person apartments to 270-person smart towers.',
    why: 'Housing capacity is the ceiling on population — and population is the workforce and tax base.',
    place: 'Beside roads, within reach of water, power, jobs and a park.',
    needsRoad: true,
    poor: 'Unconnected homes drag happiness and summon a City Issue.',
    buildingIds: ['apartment', 'tower', 'luxury', 'smart'],
  },
  {
    id: 'commercial',
    title: 'Commercial Zones',
    hindi: 'व्यापार',
    what: 'Chai ghars, food halls, bazaars, malls and cinemas where money changes hands.',
    why: 'Jobs, income and street life. Employment below ~60% becomes a City Issue.',
    place: 'High-footfall plots near homes; a bazaar cluster beats scattered shops.',
    needsRoad: true,
    poor: 'Shops without nearby customers under-earn their upkeep.',
    buildingIds: ['chai', 'food', 'market', 'mall', 'cinema'],
  },
  {
    id: 'industry',
    title: 'Industrial Zones',
    hindi: 'उद्योग',
    what: 'Factories, tech parks, data centres and labs that make jobs, materials, tech and power.',
    why: 'Industry is the city’s engine room — but factories pollute the air their neighbours breathe.',
    place: 'Factory zones toward district edges, downwind of homes, screened with parks and trees.',
    needsRoad: true,
    poor: 'Dense factories beside homes push pollution toward the critical band.',
    buildingIds: ['manufacturing', 'techpark', 'datacenter', 'research'],
  },
  {
    id: 'roads',
    title: 'Roads & Connectivity',
    hindi: 'सड़कें',
    what: 'Smart roads stitch the grid together; a building touching a road is “connected”.',
    why: 'Connectivity feeds happiness directly, and road supply per building decides congestion.',
    place: 'Extend the starter rings, then lace every built-up block so no footprint is isolated.',
    needsRoad: false,
    poor: 'Buildings surrounded by empty plots are effectively off the map.',
    buildingIds: ['road', 'trafficlight'],
  },
  {
    id: 'electricity',
    title: 'Electricity',
    hindi: 'बिजली',
    what: 'Solar and fusion plants generate; every building and citizen consumes. Coverage is generation ÷ demand.',
    why: 'Below ~90% coverage, lights flicker, happiness falls and residents leave.',
    place: 'Solar wants open plots; fusion wants space and road access at Stage 4.',
    needsRoad: true,
    poor: 'A power deficit is the fastest way to shrink a growing city.',
    buildingIds: ['solar', 'fusion'],
  },
  {
    id: 'water',
    title: 'Water Supply',
    hindi: 'जल आपूर्ति',
    what: 'Jal Shakti plants harvest and recycle water for homes, business and industry.',
    why: 'Water coverage underpins residents’ daily tolerance — shortages become issues quickly.',
    place: 'Central enough to serve all wards; upgrade before the blue bar turns gold.',
    needsRoad: true,
    poor: 'Building flats faster than water capacity is the classic beginner’s crisis.',
    buildingIds: ['waterplant'],
  },
  {
    id: 'waste',
    title: 'Waste Management',
    hindi: 'कचरा प्रबंधन',
    what: 'Make in 2099 Works runs the recycling line that processes city waste into building material.',
    why: 'Waste coverage lags population growth; backlogs drag happiness and invite pollution.',
    place: 'One works per few hundred citizens, upgraded as the city grows.',
    needsRoad: true,
    poor: 'A megacity without recycling buries itself in its own output.',
    buildingIds: ['manufacturing'],
  },
  {
    id: 'healthcare',
    title: 'Healthcare',
    hindi: 'स्वास्थ्य',
    what: 'Aayush Hospital: 24-hour care, drone ambulances and a rooftop helipad.',
    why: 'One hospital covers roughly 380 citizens; beyond that, queues become City Issues.',
    place: 'Reachable from dense homes, ideally on a connected road.',
    needsRoad: true,
    poor: 'Zero hospitals in a city of 300 is a guarantee of complaints.',
    buildingIds: ['hospital'],
  },
  {
    id: 'education',
    title: 'Education',
    hindi: 'शिक्षा',
    what: 'Vidya Academy teaches robotics beside classical music — and generates tech points.',
    why: 'One school covers about 300 citizens; families leave towns without school seats.',
    place: 'Near residential wards, on connected streets.',
    needsRoad: true,
    poor: 'A school isolated from homes serves almost nobody.',
    buildingIds: ['school'],
  },
  {
    id: 'transit',
    title: 'Public Transport',
    hindi: 'सार्वजनिक परिवहन',
    what: 'Metro stations, EV hubs and smart signals move people without gridlock.',
    why: 'Transit coverage replaces car trips; low coverage becomes a congestion issue as you grow.',
    place: 'Metro at dense centres (Stage 3), EV hubs sprinkled through mid-density wards.',
    needsRoad: true,
    poor: 'Housing thousands with no transit guarantees traffic chaos.',
    buildingIds: ['metro', 'ev', 'trafficlight'],
  },
  {
    id: 'parks',
    title: 'Parks & Recreation',
    hindi: 'उद्यान',
    what: 'Parks, lawns, trees and flower beds — the city’s lungs and living rooms.',
    why: 'Parks lift happiness directly, clean pollution and anchor neighbourhoods.',
    place: 'Woven through dense blocks and ringing factories, not exiled to corners.',
    needsRoad: false,
    poor: 'Concrete-only districts grow hotter, dirtier and unhappier.',
    buildingIds: ['park', 'grass', 'neemtree', 'palmtree', 'flowerbed'],
  },
  {
    id: 'emergency',
    title: 'Emergency Services',
    hindi: 'आपातकालीन सेवाएँ',
    what: 'Cyber Police Thanas keep watch with predictive patrols and drone response.',
    why: 'Safety coverage (~340 citizens per thana) supports happiness and evening commerce.',
    place: 'Spread across wards as population passes a few hundred.',
    needsRoad: true,
    poor: 'Unwatched outer lanes after dark become a City Issue.',
    buildingIds: ['police'],
  },
  {
    id: 'finances',
    title: 'City Finances',
    hindi: 'वित्त',
    what: 'Income ticks in from buildings and citizens; upkeep ticks out. The balance is net income.',
    why: 'A sustained deficit becomes a City Issue, then a construction freeze.',
    place: 'Mix earners (commercial, industry) with services; upgrade income buildings before adding cost centres.',
    needsRoad: false,
    poor: 'Building every shiny service before the bazaar earns is a fast route to red ink.',
    buildingIds: ['market', 'mall', 'techpark'],
  },
  {
    id: 'happiness',
    title: 'Citizen Happiness',
    hindi: 'खुशी',
    what: 'A blended index of coverage, jobs, services, parks, festivals — minus shortages and pollution.',
    why: 'Happiness drives population growth and gates almost every stage mission.',
    place: 'Fix the worst bar first; parks and festivals are fast, honest boosts.',
    needsRoad: false,
    poor: 'Ignoring a red bar is always more expensive than fixing it early.',
    buildingIds: ['park', 'culture', 'stadium'],
  },
  {
    id: 'population',
    title: 'Population Growth',
    hindi: 'जनसंख्या',
    what: 'Citizens arrive when homes exist and coverage stays healthy; they leave when it doesn’t.',
    why: 'Population is the workforce, the market and the mission counter all at once.',
    place: 'Grow homes and utility headroom together — never one without the other.',
    needsRoad: false,
    poor: 'Pushing past capacity without services triggers overcrowding issues.',
    buildingIds: ['apartment', 'tower'],
  },
  {
    id: 'environment',
    title: 'Environmental Management',
    hindi: 'पर्यावरण',
    what: 'Pollution rises with factories and population, falls with green cover and clean power.',
    why: 'Above ~55 the air itself becomes a City Issue; above 75, a critical one.',
    place: 'Green belts between industry and homes; solar and fusion instead of dirty capacity.',
    needsRoad: false,
    poor: 'Ignoring the haze until it is critical costs triple to fix.',
    buildingIds: ['park', 'neemtree', 'solar', 'fusion'],
  },
]

export function lessonBuildings(ids: string[]) {
  return ids.map((id) => BUILDINGS[id]).filter(Boolean)
}
