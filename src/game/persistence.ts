import { SAVE_KEY, SAVE_VERSION, SETTINGS_KEY } from './constants'
import { GRID } from './constants'
import { getBuildingDef, footprintOf } from './catalog'
import type { GameSave, Settings, Weather } from './types'
import { DEFAULT_AVATAR } from './sim'

export const DEFAULT_SETTINGS: Settings = {
  graphics: 'medium',
  musicVolume: 0.38,
  sfxVolume: 0.62,
  autoWeather: true,
  showGrid: true,
  aiEndpoint: '',
  aiModel: 'gpt-4o-mini',
  aiApiKey: '',
}

export function sanitizeSave(raw: unknown): GameSave | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Partial<GameSave>
  if (!Array.isArray(r.buildings) || !r.resources) return null
  const buildings = r.buildings
    .filter(
      (b) =>
        b &&
        typeof b.x === 'number' &&
        typeof b.z === 'number' &&
        typeof b.typeId === 'string' &&
        b.x >= 0 &&
        b.z >= 0,
    )
    .slice(0, 4000)
  const occupied = new Set<string>()
  const cleanBuildings = buildings.filter((b) => {
    const def = getBuildingDef(b.typeId)
    if (!def) return false
    const [w, d] = footprintOf(def, b.rotation ?? 0)
    if (b.x < 0 || b.z < 0 || b.x + w > GRID || b.z + d > GRID) return false
    const cells: string[] = []
    for (let dx = 0; dx < w; dx++) for (let dz = 0; dz < d; dz++) cells.push(`${b.x + dx},${b.z + dz}`)
    if (cells.some((c) => occupied.has(c))) return false
    cells.forEach((c) => occupied.add(c))
    return true
  })
  const weather: Weather =
    r.weather === 'rain' || r.weather === 'cloudy' || r.weather === 'clear' ? r.weather : 'clear'
  return {
    version: SAVE_VERSION,
    createdAt: r.createdAt ?? Date.now(),
    lastPlayed: r.lastPlayed ?? Date.now(),
    buildings: cleanBuildings,
    resources: {
      credits: Math.max(0, r.resources.credits ?? 0),
      materials: Math.max(0, r.resources.materials ?? 0),
      tech: Math.max(0, r.resources.tech ?? 0),
    },
    population: Math.max(2, r.population ?? 12),
    clock: {
      totalHours: Math.max(0, r.clock?.totalHours ?? 19.2),
      speed: r.clock?.speed === 2 || r.clock?.speed === 4 ? r.clock.speed : 1,
      paused: false,
    },
    weather,
    nextWeatherAt: r.nextWeatherAt ?? 30,
    festival: r.festival ?? null,
    completedMissions: Array.isArray(r.completedMissions) ? r.completedMissions : [],
    stage: Math.min(5, Math.max(1, r.stage ?? 1)),
    researched: Array.isArray(r.researched) ? r.researched : [],
    tutorialStep: Math.max(0, Math.min(3, r.tutorialStep ?? 3)),
    tutorialStatus:
      r.tutorialStatus === 'active' || r.tutorialStatus === 'skipped' || r.tutorialStatus === 'completed'
        ? r.tutorialStatus
        : r.tutorialStep !== undefined && r.tutorialStep < 3 && (r.stats?.placed ?? 0) === 0
          ? 'active'
          : 'completed',
    xp: Math.max(0, Number.isFinite(r.xp) ? (r.xp as number) : 0),
    issues: Array.isArray(r.issues) ? r.issues.filter((i) => i && typeof i.defId === 'string').slice(0, 60) : [],
    issueCooldowns:
      r.issueCooldowns && typeof r.issueCooldowns === 'object' ? r.issueCooldowns : {},
    feedback: Array.isArray(r.feedback) ? r.feedback.filter((f) => f && typeof f.text === 'string').slice(0, 40) : [],
    feedbackCooldowns:
      r.feedbackCooldowns && typeof r.feedbackCooldowns === 'object' ? r.feedbackCooldowns : {},
    timeline: Array.isArray(r.timeline) ? r.timeline.filter((t) => t && typeof t.kind === 'string').slice(0, 120) : [],
    eventCooldowns:
      r.eventCooldowns && typeof r.eventCooldowns === 'object' ? r.eventCooldowns : {},
    seenTips: Array.isArray(r.seenTips) ? r.seenTips.filter((t) => typeof t === 'string') : [],
    founderFestivalTriggered:
      r.founderFestivalTriggered ?? (typeof r.stage === 'number' && r.stage > 1),
    calendarTriggered:
      r.calendarTriggered && typeof r.calendarTriggered === 'object' ? r.calendarTriggered : {},
    citizens: Array.isArray(r.citizens)
      ? r.citizens.filter((c) => c && typeof c.id === 'string' && c.appearance).slice(0, 40)
      : [],
    citizenRequests: Array.isArray(r.citizenRequests)
      ? r.citizenRequests.filter((q) => q && typeof q.id === 'string').slice(0, 60)
      : [],
    avatar: {
      ...DEFAULT_AVATAR,
      ...(r.avatar ?? {}),
      accessories: { ...DEFAULT_AVATAR.accessories, ...(r.avatar?.accessories ?? {}) },
    },
    stats: {
      placed: r.stats?.placed ?? 0,
      upgraded: r.stats?.upgraded ?? 0,
      demolished: r.stats?.demolished ?? 0,
      visits: r.stats?.visits ?? 0,
      festivalsHosted: r.stats?.festivalsHosted ?? 0,
      stageStartedAt: r.stats?.stageStartedAt ?? Date.now(),
      issuesResolved: r.stats?.issuesResolved ?? 0,
      eventsSeen: r.stats?.eventsSeen ?? 0,
      feedbackReceived: r.stats?.feedbackReceived ?? 0,
    },
    avatarPos: {
      x: Number.isFinite(r.avatarPos?.x) ? (r.avatarPos!.x as number) : 6,
      z: Number.isFinite(r.avatarPos?.z) ? (r.avatarPos!.z as number) : 10,
    },
    victoryShown: !!r.victoryShown,
  }
}

export function loadSave(): GameSave | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (!raw) return null
    return sanitizeSave(JSON.parse(raw))
  } catch {
    return null
  }
}

export function hasSave(): boolean {
  try {
    return !!localStorage.getItem(SAVE_KEY)
  } catch {
    return false
  }
}

export function writeSave(save: GameSave) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save))
    return true
  } catch {
    return false
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY)
  } catch {
    /* ignore */
  }
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(settings: Settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  } catch {
    /* ignore */
  }
}
