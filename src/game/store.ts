import { create } from 'zustand'
import {
  BUILDINGS,
  footprintOf,
  getBuildingDef,
  upgradeCost,
} from './catalog'
import { CELL, GRID } from './constants'
import {
  chooseWeather,
  computeDerived,
  createNewSave,
  evaluateMissions,
  nextWeatherTime,
} from './sim'
import { FESTIVAL_DURATION_HOURS, FESTIVAL_MAP, FESTIVALS } from './festivals'
import { RESEARCH_MAP } from './research'
import { audio } from './audio'
import {
  DEFAULT_SETTINGS,
  clearSave,
  hasSave,
  loadSave,
  loadSettings,
  saveSettings,
  writeSave,
} from './persistence'
import type {
  ActiveFestival,
  BuildingCategory,
  CameraMode,
  DerivedStats,
  GameClock,
  GameResources,
  GameSave,
  Notification,
  PlacedBuilding,
  Screen,
  Settings,
  Weather,
} from './types'

export type ModalId =
  | 'manage'
  | 'research'
  | 'settings'
  | 'city'
  | 'help'
  | 'pause'
  | 'victory'
  | 'confirmNew'
  | 'credits'
  | 'avatar'
  | null

export type PanelTab = 'missions' | 'events' | 'alerts'

export interface PlaceResult {
  ok: boolean
  reason?: string
}

interface GameSlice {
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
  stats: GameSave['stats']
  avatar: GameSave['avatar']
  avatarPos: { x: number; z: number }
  tutorialStep: number
  victoryShown: boolean
  createdAt: number
}

export interface NavadharaStore extends GameSlice {
  screen: Screen
  cameraMode: CameraMode
  buildOpen: boolean
  buildCategory: BuildingCategory
  selectedTypeId: string | null
  buildRotation: 0 | 1 | 2 | 3
  selectedBuildingId: string | null
  panelTab: PanelTab
  rightPanelOpen: boolean
  modal: ModalId
  notifications: Notification[]
  derived: DerivedStats
  settings: Settings
  saveExists: boolean
  lastSavedAt: number
  visitCooldowns: Record<string, number>
  alertCooldowns: Record<string, number>
  toastSeq: number
  ghost: { x: number; z: number; valid: boolean; reason: string } | null
  nearbyBuildingId: string | null
  nearbyStall: { key: string; name: string } | null
  snackUntil: number
  viewReset: number
  setGhost: (ghost: { x: number; z: number; valid: boolean; reason: string } | null) => void
  setNearbyBuilding: (id: string | null) => void
  setNearbyStall: (stall: { key: string; name: string } | null) => void
  eatAtStall: () => PlaceResult
  resetView: () => void

  // navigation / screens
  startNewGame: () => void
  continueGame: () => void
  finishCreator: () => void
  enterCity: () => void
  returnToTitle: () => void
  setScreen: (screen: Screen) => void
  setCameraMode: (mode: CameraMode) => void

  // build / manage
  setBuildOpen: (open: boolean) => void
  setBuildCategory: (category: BuildingCategory) => void
  startBuild: (typeId: string) => void
  cancelBuild: () => void
  setBuildRotation: (rotation: number) => void
  placeBuilding: (x: number, z: number, typeId?: string, rotation?: number) => PlaceResult
  selectBuilding: (id: string | null) => void
  upgradeBuilding: (id: string) => PlaceResult
  demolishBuilding: (id: string) => PlaceResult
  visitBuilding: (id: string) => void
  completeTutorial: () => void

  // panels
  setPanelTab: (tab: PanelTab, open?: boolean) => void
  setRightPanelOpen: (open: boolean) => void
  openModal: (modal: ModalId) => void
  closeModal: () => void
  notify: (kind: Notification['kind'], title: string, body: string) => void
  clearNotifications: () => void

  // sim
  tickEconomy: () => void
  advanceTime: (realSeconds: number) => void
  setSpeed: (speed: 1 | 2 | 4) => void
  togglePause: () => void
  hostFestival: (id: string) => PlaceResult
  purchaseResearch: (id: string) => PlaceResult
  setAvatar: (avatar: Partial<GameSave['avatar']>) => void
  setAvatarPos: (x: number, z: number) => void
  dismissVictory: () => void

  // settings / persistence
  updateSettings: (partial: Partial<Settings>) => void
  saveNow: (silent?: boolean) => boolean
  refreshSaveExists: () => void
  wipeSave: () => void
}

function uid(prefix = 'n') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

function initialDerived(): DerivedStats {
  return computeDerived([], 0, [], null, { totalHours: 18.35, speed: 1, paused: true }, 1)
}

function snapshotOf(s: GameSlice): GameSave {
  return {
    version: 2,
    createdAt: s.createdAt,
    lastPlayed: Date.now(),
    buildings: s.buildings,
    resources: s.resources,
    population: s.population,
    clock: s.clock,
    weather: s.weather,
    nextWeatherAt: s.nextWeatherAt,
    festival: s.festival,
    completedMissions: s.completedMissions,
    stage: s.stage,
    researched: s.researched,
    tutorialStep: s.tutorialStep,
    avatar: s.avatar,
    stats: s.stats,
    avatarPos: s.avatarPos,
    victoryShown: s.victoryShown,
  }
}

export function canPlaceBuilding(
  buildings: PlacedBuilding[],
  typeId: string,
  x: number,
  z: number,
  rotation: number,
): PlaceResult {
  const def = getBuildingDef(typeId)
  if (!def) return { ok: false, reason: 'Unknown building' }
  const [w, d] = footprintOf(def, rotation)
  if (x < 0 || z < 0 || x + w > GRID || z + d > GRID) return { ok: false, reason: 'Outside the district' }
  const occupied = new Set<string>()
  for (const b of buildings) {
    if (b.typeId === 'road') {
      occupied.add(`${b.x},${b.z}`)
      continue
    }
    const bd = getBuildingDef(b.typeId)
    if (!bd) continue
    const [bw, bd2] = footprintOf(bd, b.rotation)
    for (let dx = 0; dx < bw; dx++)
      for (let dz = 0; dz < bd2; dz++) occupied.add(`${b.x + dx},${b.z + dz}`)
  }
  for (let dx = 0; dx < w; dx++) {
    for (let dz = 0; dz < d; dz++) {
      if (occupied.has(`${x + dx},${z + dz}`)) return { ok: false, reason: 'Space already occupied' }
    }
  }
  return { ok: true }
}

function capNotifications(list: Notification[]) {
  return list.length > 60 ? list.slice(list.length - 60) : list
}

const defaults = createNewSave()
const initialSettings = loadSettings()

type CommitChanges = Partial<Omit<NavadharaStore, 'derived'>> & {
  derived?: DerivedStats
}

export const useGame = create<NavadharaStore>((set, get) => {
  /**
   * Merge changes, recompute city statistics and evaluate missions.
   * All gameplay mutations funnel through here so resources & missions stay in sync.
   */
  const commit = (changes: CommitChanges, checkMissions = true) => {
    const current = get()
    const merged = { ...current, ...changes } as NavadharaStore
    const derived = computeDerived(
      merged.buildings,
      merged.population,
      merged.researched,
      merged.festival,
      merged.clock,
      merged.stage,
      merged.snackUntil > Date.now(),
    )
    let resources = { ...merged.resources }
    let notifications = [...merged.notifications]
    let completedMissions = merged.completedMissions
    let stage = merged.stage
    let victoryShown = merged.victoryShown
    let modal = merged.modal
    let tutorialStep = merged.tutorialStep
    let stats = merged.stats

    if (checkMissions) {
      const ev = evaluateMissions(snapshotOf({ ...merged, resources }), derived)
      if (ev.completedNow.length) {
        completedMissions = ev.completed
        resources = {
          credits: resources.credits + ev.reward.credits,
          materials: resources.materials + ev.reward.materials,
          tech: resources.tech + ev.reward.tech,
        }
        const rewardBits = [
          ev.reward.credits ? `₹${ev.reward.credits}` : '',
          ev.reward.materials ? `${ev.reward.materials} mats` : '',
          ev.reward.tech ? `${ev.reward.tech} TP` : '',
        ]
          .filter(Boolean)
          .join(' · ')
        for (const m of ev.completedNow) {
          notifications.push({
            id: uid(),
            kind: 'mission',
            title: `Mission complete · ${m.title}`,
            body: rewardBits ? `Reward: ${rewardBits}` : m.desc,
            time: Date.now(),
          })
        }
        if (ev.completedNow.some((m) => m.id === 's1-home')) tutorialStep = Math.max(tutorialStep, 2)
        audio.play('notify')
      }
      if (ev.stageUp) {
        stage = ev.stage
        stats = { ...stats, stageStartedAt: Date.now() }
        notifications.push({
          id: uid(),
          kind: 'event',
          title: `New stage reached · Stage ${stage}`,
          body: `${['', 'THE BEGINNING', 'THE GROWING CITY', 'THE NEON DISTRICT', 'THE SMART METROPOLIS', 'THE MEGACITY'][stage] ?? 'THE MEGACITY'} unlocked. +₹750 · +80 mats`,
          time: Date.now(),
        })
        audio.play('festival')
      }
      if (ev.victory && !victoryShown) {
        victoryShown = true
        modal = 'victory'
        notifications.push({
          id: uid(),
          kind: 'event',
          title: 'Megacity achieved — Navadhara',
          body: 'Your megacity is complete. Keep building your future.',
          time: Date.now(),
        })
      }
    }

    set({
      ...changes,
      derived,
      resources,
      notifications: capNotifications(notifications),
      completedMissions,
      stage,
      victoryShown,
      modal,
      tutorialStep,
      stats,
    })
  }

  const addNotification = (kind: Notification['kind'], title: string, body: string) => {
    const s = get()
    set({
      notifications: capNotifications([
        ...s.notifications,
        { id: uid(), kind, title, body, time: Date.now() },
      ]),
    })
  }

  return {
    ...defaults,
    derived: initialDerived(),
    screen: 'title',
    cameraMode: 'orbit',
    buildOpen: false,
    buildCategory: 'residential',
    selectedTypeId: null,
    buildRotation: 0,
    selectedBuildingId: null,
    panelTab: 'missions',
    rightPanelOpen: true,
    modal: null,
    notifications: [],
    settings: initialSettings,
    saveExists: hasSave(),
    lastSavedAt: 0,
    visitCooldowns: {},
    alertCooldowns: {},
    toastSeq: 0,
    ghost: null,
    nearbyBuildingId: null,
    nearbyStall: null,
    snackUntil: 0,
    viewReset: 0,

    setGhost: (ghost) => set({ ghost }),

    setNearbyBuilding: (id) => set({ nearbyBuildingId: id }),

    setNearbyStall: (stall) => set({ nearbyStall: stall }),

    eatAtStall: () => {
      const s = get()
      const stall = s.nearbyStall
      if (!stall) return { ok: false, reason: 'Walk up to a street-food stall first' }
      if (s.resources.credits < 25) {
        addNotification('warning', 'Not enough credits', `A snack at ${stall.name} costs ₹25.`)
        return { ok: false, reason: 'Need ₹25 for a snack' }
      }
      commit({
        resources: { ...s.resources, credits: s.resources.credits - 25 },
        snackUntil: Date.now() + 120000,
        stats: { ...s.stats, visits: s.stats.visits + 1 },
      })
      addNotification('success', `Ate at ${stall.name}`, 'Hot and fresh off the grill! +4 happiness for a while. (-₹25)')
      audio.play('click')
      return { ok: true }
    },

    resetView: () => {
      const s = get()
      audio.play('click')
      set({
        cameraMode: 'orbit',
        viewReset: s.viewReset + 1,
        selectedBuildingId: null,
        selectedTypeId: null,
        buildOpen: false,
        ghost: null,
        buildRotation: 0,
      })
    },

    startNewGame: () => {
      const fresh = createNewSave()
      audio.play('click')
      set({
        ...fresh,
        derived: computeDerived(fresh.buildings, fresh.population, [], null, fresh.clock, 1),
        screen: 'creator',
        cameraMode: 'orbit',
        buildOpen: false,
        selectedTypeId: null,
        selectedBuildingId: null,
        modal: null,
        notifications: [],
        panelTab: 'missions',
        rightPanelOpen: true,
        visitCooldowns: {},
        alertCooldowns: {},
      })
    },

    continueGame: () => {
      const saved = loadSave()
      if (!saved) {
        get().notify('warning', 'No save found', 'Begin a new city to start your journey.')
        return
      }
      audio.play('click')
      const derived = computeDerived(
        saved.buildings,
        saved.population,
        saved.researched,
        saved.festival,
        saved.clock,
        saved.stage,
      )
      set({
        ...saved,
        clock: { ...saved.clock, paused: false },
        derived,
        screen: 'game',
        cameraMode: 'orbit',
        buildOpen: false,
        selectedTypeId: null,
        selectedBuildingId: null,
        modal: null,
        notifications: [
          {
            id: uid(),
            kind: 'info',
            title: `Welcome back, ${saved.avatar.name}`,
            body: `Day ${Math.floor(saved.clock.totalHours / 24) + 1} · ${saved.population.toFixed(0)} citizens · Stage ${saved.stage}`,
            time: Date.now(),
          },
        ],
        panelTab: 'missions',
        rightPanelOpen: true,
        visitCooldowns: {},
        alertCooldowns: {},
        saveExists: true,
      })
      commit({}, true)
    },

    finishCreator: () => {
      const s = get()
      const save = snapshotOf(s)
      writeSave(save)
      set({ screen: 'intro', saveExists: true, lastSavedAt: Date.now() })
      audio.play('whoosh')
    },

    enterCity: () => {
      set({
        screen: 'game',
        cameraMode: 'orbit',
        modal: null,
        buildOpen: false,
        selectedTypeId: null,
      })
      get().saveNow(true)
      audio.play('whoosh')
    },

    returnToTitle: () => {
      get().saveNow(true)
      set({
        screen: 'title',
        cameraMode: 'orbit',
        modal: null,
        buildOpen: false,
        selectedTypeId: null,
        selectedBuildingId: null,
        saveExists: hasSave(),
      })
    },

    setScreen: (screen) => set({ screen }),

    setCameraMode: (mode) => {
      const s = get()
      if (mode === s.cameraMode) return
      audio.play('whoosh')
      if (mode === 'avatar') {
        set({
          cameraMode: mode,
          buildOpen: false,
          selectedTypeId: null,
          selectedBuildingId: null,
          buildRotation: 0,
          ghost: null,
          nearbyBuildingId: null,
        })
      } else {
        set({ cameraMode: mode })
      }
    },

    setBuildOpen: (open) => {
      const s = get()
      if (open) {
        set({
          buildOpen: true,
          cameraMode: 'orbit',
          modal: null,
          selectedBuildingId: null,
          tutorialStep: s.tutorialStep < 1 ? 1 : s.tutorialStep,
        })
      } else {
        set({ buildOpen: false, selectedTypeId: null, buildRotation: 0, ghost: null })
      }
    },

    setBuildCategory: (category) => set({ buildCategory: category }),

    startBuild: (typeId) => {
      const s = get()
      const def = BUILDINGS[typeId]
      if (!def) return
      if (def.stage > s.stage) {
        get().notify('warning', 'Locked building', `${def.name} unlocks at stage ${def.stage}.`)
        audio.play('error')
        return
      }
      set({
        selectedTypeId: typeId,
        buildRotation: 0,
        buildOpen: true,
        buildCategory: def.category,
        cameraMode: 'orbit',
        modal: null,
        selectedBuildingId: null,
        rightPanelOpen: false,
        tutorialStep: s.tutorialStep < 1 ? 1 : s.tutorialStep,
      })
      audio.play('click')
    },

    cancelBuild: () => set({ selectedTypeId: null, buildRotation: 0, ghost: null }),

    setBuildRotation: (rotation) =>
      set({ buildRotation: (((rotation % 4) + 4) % 4) as 0 | 1 | 2 | 3 }),

    placeBuilding: (x, z, typeIdArg, rotationArg) => {
      const s = get()
      const typeId = typeIdArg ?? s.selectedTypeId
      if (!typeId) return { ok: false, reason: 'No building selected' }
      const def = getBuildingDef(typeId)
      if (!def) return { ok: false, reason: 'Unknown building' }
      if (def.stage > s.stage) return { ok: false, reason: `Unlocks at stage ${def.stage}` }
      if (s.resources.credits < def.costCredits)
        return { ok: false, reason: `Need ₹${def.costCredits - Math.floor(s.resources.credits)} more credits` }
      if (s.resources.materials < def.costMaterials)
        return {
          ok: false,
          reason: `Need ${def.costMaterials - Math.floor(s.resources.materials)} more materials`,
        }
      const rotation = (rotationArg ?? s.buildRotation) as 0 | 1 | 2 | 3
      const check = canPlaceBuilding(s.buildings, typeId, x, z, rotation)
      if (!check.ok) {
        audio.play('error')
        return check
      }
      const building: PlacedBuilding = {
        id: uid('b'),
        typeId,
        x,
        z,
        rotation,
        tier: 1,
        player: true,
        builtAt: Date.now(),
      }
      commit(
        {
          buildings: [...s.buildings, building],
          resources: {
            ...s.resources,
            credits: s.resources.credits - def.costCredits,
            materials: s.resources.materials - def.costMaterials,
          },
          stats: { ...s.stats, placed: s.stats.placed + 1 },
          tutorialStep: typeId !== 'road' && s.tutorialStep < 2 ? 2 : s.tutorialStep,
        },
        true,
      )
      audio.play('place')
      return { ok: true }
    },

    selectBuilding: (id) => {
      set({
        selectedBuildingId: id,
        modal: null,
        buildOpen: false,
        selectedTypeId: null,
        rightPanelOpen: id ? false : get().rightPanelOpen,
      })
      if (id) audio.play('click')
    },

    upgradeBuilding: (id) => {
      const s = get()
      const b = s.buildings.find((x) => x.id === id)
      if (!b) return { ok: false, reason: 'Building not found' }
      const def = getBuildingDef(b.typeId)
      if (b.typeId === 'road') return { ok: false, reason: 'Roads cannot be upgraded' }
      if (b.tier >= 3) return { ok: false, reason: 'Already at maximum level' }
      const cost = upgradeCost(def, b.tier)
      if (s.resources.credits < cost.credits) return { ok: false, reason: `Need ₹${cost.credits}` }
      if (s.resources.materials < cost.materials)
        return { ok: false, reason: `Need ${cost.materials} materials` }
      const buildings = s.buildings.map((x) => (x.id === id ? { ...x, tier: x.tier + 1 } : x))
      commit({
        buildings,
        resources: {
          credits: s.resources.credits - cost.credits,
          materials: s.resources.materials - cost.materials,
          tech: s.resources.tech,
        },
        stats: { ...s.stats, upgraded: s.stats.upgraded + 1 },
      })
      addNotification('success', 'Upgraded', `${def.name} upgraded to Tier ${b.tier + 1}.`)
      audio.play('upgrade')
      return { ok: true }
    },

    demolishBuilding: (id) => {
      const s = get()
      const b = s.buildings.find((x) => x.id === id)
      if (!b) return { ok: false, reason: 'Building not found' }
      const def = getBuildingDef(b.typeId)
      const refundCredits = Math.round(def.costCredits * 0.28 * b.tier)
      const refundMaterials = Math.round(def.costMaterials * 0.3 * b.tier)
      commit({
        buildings: s.buildings.filter((x) => x.id !== id),
        resources: {
          credits: s.resources.credits + refundCredits,
          materials: s.resources.materials + refundMaterials,
          tech: s.resources.tech,
        },
        selectedBuildingId: s.selectedBuildingId === id ? null : s.selectedBuildingId,
        stats: { ...s.stats, demolished: s.stats.demolished + 1 },
      })
      addNotification('info', 'Demolished', `${def.name} removed · ₹${refundCredits} refunded.`)
      audio.play('demolish')
      return { ok: true }
    },

    visitBuilding: (id) => {
      const s = get()
      const b = s.buildings.find((x) => x.id === id)
      if (!b) return
      const def = getBuildingDef(b.typeId)
      const now = Date.now()
      const last = s.visitCooldowns[id] ?? 0
      const reward = now - last > 30000
      const credits = reward ? 20 : 0
      set({
        selectedBuildingId: id,
        resources: { ...s.resources, credits: s.resources.credits + credits },
        stats: { ...s.stats, visits: s.stats.visits + 1 },
        visitCooldowns: reward ? { ...s.visitCooldowns, [id]: now } : s.visitCooldowns,
        derived: computeDerived(
          s.buildings,
          s.population,
          s.researched,
          s.festival,
          s.clock,
          s.stage,
          s.snackUntil > Date.now(),
        ),
      })
      addNotification(
        'info',
        `Visited ${def.name}`,
        reward ? `${s.avatar.name} spent a moment here. +₹20 discovery bonus.` : def.desc,
      )
      audio.play('click')
    },

    completeTutorial: () => set({ tutorialStep: 3 }),

    setPanelTab: (tab, open = true) =>
      set({ panelTab: tab, rightPanelOpen: open, selectedBuildingId: null }),

    setRightPanelOpen: (open) => set({ rightPanelOpen: open }),

    openModal: (modal) => {
      set({ modal, buildOpen: modal === 'manage' ? false : get().buildOpen })
      audio.play('click')
    },

    closeModal: () => set({ modal: null }),

    notify: (kind, title, body) => {
      addNotification(kind, title, body)
      if (kind === 'warning') audio.play('error')
      else if (kind !== 'info') audio.play('notify')
    },

    clearNotifications: () => set({ notifications: [] }),

    tickEconomy: () => {
      const s = get()
      if (s.screen !== 'game') return
      if (s.clock.paused) return
      const derived = s.derived
      let population = s.population
      const popIn = derived.energyCoverage < 0.82 || derived.waterCoverage < 0.82 || derived.happiness < 32
      if (popIn) {
        population = Math.max(4, population - Math.max(0.4, population * 0.004))
      } else {
        const room = Math.max(0, derived.popCap - population)
        population = Math.min(derived.popCap, population + Math.max(0.5, room * 0.022 + population * 0.0006))
      }
      let resources = {
        credits: Math.max(0, s.resources.credits + derived.netIncome / 12),
        materials: Math.max(0, s.resources.materials + derived.materialsGen / 12),
        tech: s.resources.tech + derived.techGen / 12,
      }
      let notifications = s.notifications
      let alertCooldowns = s.alertCooldowns
      const now = Date.now()
      const alert = (key: string, title: string, body: string) => {
        if (now - (alertCooldowns[key] ?? 0) > 60000) {
          alertCooldowns = { ...alertCooldowns, [key]: now }
          notifications = capNotifications([
            ...notifications,
            { id: uid(), kind: 'warning', title, body, time: now },
          ])
        }
      }
      if (derived.energyCoverage < 0.9 && derived.energyUse > 0)
        alert('energy', 'Power deficit', 'The grid is strained. Add solar, fusion or upgrade power production.')
      if (derived.waterCoverage < 0.9)
        alert('water', 'Water shortage', 'Residents are running dry. Build or upgrade a Jal Shakti plant.')
      if (derived.happiness < 40) alert('happy', 'Citizens are uneasy', 'Improve services, parks and employment.')

      let festival = s.festival
      let weather = s.weather
      let nextWeatherAt = s.nextWeatherAt
      if (festival && s.clock.totalHours >= festival.endsAtHours) {
        festival = null
        notifications = capNotifications([
          ...notifications,
          {
            id: uid(),
            kind: 'info',
            title: 'Celebration concludes',
            body: 'The lights dim, but the city remembers.',
            time: now,
          },
        ])
      }
      if (s.settings.autoWeather && s.clock.totalHours >= nextWeatherAt) {
        weather = chooseWeather(weather, s.clock.totalHours)
        nextWeatherAt = nextWeatherTime(s.clock.totalHours)
        if (weather === 'rain')
          notifications = capNotifications([
            ...notifications,
            {
              id: uid(),
              kind: 'info',
              title: 'Monsoon arrives',
              body: 'Warm rain over Navadhara. The streets turn to mirrors.',
              time: now,
            },
          ])
      }
      if (!festival && s.stage >= 2 && Math.random() < 0.014) {
        const f = FESTIVALS[Math.floor(Math.random() * FESTIVALS.length)]
        festival = { id: f.id, endsAtHours: s.clock.totalHours + FESTIVAL_DURATION_HOURS }
        notifications = capNotifications([
          ...notifications,
          {
            id: uid(),
            kind: 'event',
            title: `${f.name} begins`,
            body: `${f.subtitle}. The city is celebrating. +10 happiness.`,
            time: now,
          },
        ])
        audio.play('festival')
      }

      commit(
        {
          population,
          resources,
          festival,
          weather,
          nextWeatherAt,
          notifications,
          alertCooldowns,
          tutorialStep: s.tutorialStep,
        },
        true,
      )
    },

    advanceTime: (realSeconds) => {
      const s = get()
      if (s.screen !== 'game' || s.clock.paused) return
      const totalHours = s.clock.totalHours + (realSeconds * s.clock.speed) / 15
      let festival = s.festival
      let notifications = s.notifications
      let changed = false
      if (festival && totalHours >= festival.endsAtHours) {
        festival = null
        changed = true
        notifications = capNotifications([
          ...notifications,
          {
            id: uid(),
            kind: 'info',
            title: 'Celebration concludes',
            body: 'The festival lights fade into the night.',
            time: Date.now(),
          },
        ])
      }
      set({
        clock: { ...s.clock, totalHours },
        festival,
        notifications,
      })
      if (changed) {
        commit({ festival, notifications, clock: { ...s.clock, totalHours } }, false)
      }
    },

    setSpeed: (speed) => {
      const s = get()
      set({ clock: { ...s.clock, speed, paused: false } })
      audio.play('click')
    },

    togglePause: () => {
      const s = get()
      set({ clock: { ...s.clock, paused: !s.clock.paused } })
      audio.play('click')
    },

    hostFestival: (id) => {
      const s = get()
      const f = FESTIVAL_MAP[id]
      if (!f) return { ok: false, reason: 'Unknown festival' }
      if (s.festival && s.clock.totalHours < s.festival.endsAtHours)
        return { ok: false, reason: 'A festival is already underway' }
      if (s.resources.credits < f.cost) return { ok: false, reason: `Need ₹${f.cost}` }
      const festival = { id, endsAtHours: s.clock.totalHours + FESTIVAL_DURATION_HOURS }
      commit({
        festival,
        resources: { ...s.resources, credits: s.resources.credits - f.cost },
        stats: { ...s.stats, festivalsHosted: s.stats.festivalsHosted + 1 },
        weather: id === 'monsoon' ? 'rain' : s.weather,
      })
      addNotification(
        'event',
        `${f.name} begins`,
        `${f.subtitle}. ${f.desc}`,
      )
      audio.play('festival')
      return { ok: true }
    },

    purchaseResearch: (id) => {
      const s = get()
      const r = RESEARCH_MAP[id]
      if (!r) return { ok: false, reason: 'Unknown research' }
      if (s.researched.includes(id)) return { ok: false, reason: 'Already researched' }
      if (r.stage > s.stage) return { ok: false, reason: `Unlocks at stage ${r.stage}` }
      if (s.resources.tech < r.cost) return { ok: false, reason: `Need ${r.cost} tech points` }
      commit({
        researched: [...s.researched, id],
        resources: { ...s.resources, tech: s.resources.tech - r.cost },
      })
      addNotification('success', `Researched · ${r.name}`, r.desc)
      audio.play('upgrade')
      return { ok: true }
    },

    setAvatar: (partial) => {
      const s = get()
      set({ avatar: { ...s.avatar, ...partial } })
    },

    setAvatarPos: (x, z) => set({ avatarPos: { x, z } }),

    dismissVictory: () => {
      set({ modal: null, victoryShown: true })
      get().saveNow(true)
    },

    updateSettings: (partial) => {
      const s = get()
      const settings = { ...s.settings, ...partial }
      set({ settings })
      saveSettings(settings)
      if (partial.musicVolume !== undefined) audio.setMusicVolume(partial.musicVolume)
      if (partial.sfxVolume !== undefined) audio.setSfxVolume(partial.sfxVolume)
      audio.play('click')
    },

    saveNow: (silent = false) => {
      const s = get()
      if (s.screen === 'title' || s.screen === 'creator') {
        if (!silent) audio.play('save')
        return false
      }
      const ok = writeSave(snapshotOf(s))
      set({ saveExists: ok || s.saveExists, lastSavedAt: ok ? Date.now() : s.lastSavedAt })
      if (!silent) {
        audio.play(ok ? 'save' : 'error')
        if (ok) get().notify('success', 'City saved', 'Your metropolis is safe in local storage.')
        else get().notify('warning', 'Save failed', 'Local storage is unavailable or full.')
      }
      return ok
    },

    refreshSaveExists: () => set({ saveExists: hasSave() }),

    wipeSave: () => {
      clearSave()
      const fresh = createNewSave()
      set({
        ...fresh,
        derived: computeDerived(fresh.buildings, fresh.population, [], null, fresh.clock, 1),
        screen: 'title',
        modal: null,
        notifications: [],
        saveExists: false,
        selectedTypeId: null,
        selectedBuildingId: null,
        buildOpen: false,
        cameraMode: 'orbit',
      })
    },
  }
})

export function makeMissionSnapshot(s: NavadharaStore) {
  return {
    buildings: s.buildings,
    population: s.population,
    derived: s.derived,
    resources: s.resources,
    state: {
      completedMissions: s.completedMissions,
      researched: s.researched,
      stats: s.stats,
      festival: s.festival,
      clock: s.clock,
    },
  }
}

export { DEFAULT_SETTINGS }
