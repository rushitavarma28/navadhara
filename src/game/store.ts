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
import { FESTIVAL_MAP, HOSTABLE_FESTIVALS, festivalDuration } from './festivals'
import { RESEARCH_MAP } from './research'
import {
  TUTORIAL_STEPS,
  type TutorialContext,
} from './tutorial'
import {
  TIPS,
  eligibleEvents,
  evaluateIssueSignals,
  feedbackFromTemplate,
  pickFeedback,
  reconcileIssues,
  type CitySignalContext,
} from './issues'
import { UNLOCKS, detectMilestones, levelForXp } from './progression'
import {
  citizensForPopulation,
  citizenMood,
  ensureCitizens,
  makeRequest,
  requestFulfilled,
  type RequestDef,
} from './npc'
import { detectTopics, fetchAiReply, generateReply, type DialogueCityCtx } from './dialogue'
import { festivalsOn, formatCalendarDate, gameDate } from './calendar'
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
  ChatMessage,
  CitizenFeedback,
  CitizenProfile,
  CitizenRequest,
  CityIssue,
  DerivedStats,
  GameClock,
  GameResources,
  GameSave,
  Notification,
  PlacedBuilding,
  Screen,
  Settings,
  TimelineEvent,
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

export type PanelTab = 'missions' | 'issues' | 'events' | 'alerts' | 'citizens' | 'rewards' | 'timeline'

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
  tutorialStatus: GameSave['tutorialStatus']
  xp: number
  issues: GameSave['issues']
  issueCooldowns: Record<string, number>
  feedback: GameSave['feedback']
  feedbackCooldowns: Record<string, number>
  timeline: GameSave['timeline']
  eventCooldowns: Record<string, number>
  seenTips: string[]
  founderFestivalTriggered: boolean
  calendarTriggered: Record<string, boolean>
  citizens: CitizenProfile[]
  citizenRequests: CitizenRequest[]
  victoryShown: boolean
  createdAt: number
}

export interface ConversationState {
  citizenId: string
  messages: ChatMessage[]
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
  nearbyCitizenId: string | null
  citizenActivities: Record<string, string>
  conversation: ConversationState | null
  conversationBusy: boolean
  snackUntil: number
  viewReset: number
  setGhost: (ghost: { x: number; z: number; valid: boolean; reason: string } | null) => void
  setNearbyBuilding: (id: string | null) => void
  setNearbyStall: (stall: { key: string; name: string } | null) => void
  setNearbyCitizen: (id: string | null) => void
  setCitizenActivity: (id: string, label: string) => void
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
  skipTutorial: () => void
  replayTutorial: () => void
  setTutorialStep: (step: number) => void
  nextTutorialStep: () => void
  prevTutorialStep: () => void
  investigateIssue: (id: string) => void
  planIssueFix: (id: string) => void
  openConversation: (citizenId: string) => void
  closeConversation: () => void
  sendChatMessage: (text: string) => Promise<void>
  respondToRequest: (id: string, action: 'accept' | 'save' | 'dismiss') => void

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
    version: 3,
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
    tutorialStatus: s.tutorialStatus,
    xp: s.xp,
    issues: s.issues,
    issueCooldowns: s.issueCooldowns,
    feedback: s.feedback,
    feedbackCooldowns: s.feedbackCooldowns,
    timeline: s.timeline,
    eventCooldowns: s.eventCooldowns,
    seenTips: s.seenTips,
    founderFestivalTriggered: s.founderFestivalTriggered,
    calendarTriggered: s.calendarTriggered ?? {},
    citizens: s.citizens,
    citizenRequests: s.citizenRequests,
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
    let tutorialStatus = merged.tutorialStatus
    let stats = merged.stats
    let xp = Math.max(0, merged.xp ?? 0)
    const prevLevel = levelForXp(xp)
    let festival = merged.festival
    let founderFestivalTriggered = merged.founderFestivalTriggered
    let timeline: TimelineEvent[] = merged.timeline ?? []
    let feedback: CitizenFeedback[] = merged.feedback ?? []

    /* festival completion payout (hosted, random or milestone) */
    const prevFestival = current.festival
    if (
      prevFestival &&
      festival === null &&
      merged.clock.totalHours >= prevFestival.endsAtHours &&
      !prevFestival.rewarded
    ) {
      const fdef = FESTIVAL_MAP[prevFestival.id]
      const payout = fdef?.completionCredits ?? 300
      resources = { ...resources, credits: resources.credits + payout }
      xp += 60
      notifications.push({
        id: uid(),
        kind: 'success',
        title: `${fdef?.name ?? 'Festival'} concludes`,
        body: `Tourism and street trade bring ₹${payout} into the treasury. +60 XP.`,
        time: Date.now(),
      })
      timeline = [
        ...timeline,
        {
          id: uid('tl'),
          kind: `festival-${prevFestival.id}-${Math.floor(prevFestival.endsAtHours)}`,
          title: `${fdef?.name ?? 'Festival'} celebrated`,
          body: `${fdef?.subtitle ?? ''} The city celebrated, together.`,
          day: Math.floor(merged.clock.totalHours / 24) + 1,
          timeHours: merged.clock.totalHours,
        },
      ]
    }

    if (checkMissions) {
      const ev = evaluateMissions(snapshotOf({ ...merged, resources }), derived)
      if (ev.completedNow.length) {
        completedMissions = ev.completed
        xp += ev.xp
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
            body: `${rewardBits ? `Reward: ${rewardBits} · ` : ''}+XP for the treasury of trust.`,
            time: Date.now(),
          })
        }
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
        /* Stage 1 completion triggers the Founder's Festival as a real city event */
        if (ev.stageUpFrom === 1 && !founderFestivalTriggered) {
          founderFestivalTriggered = true
          festival = {
            id: 'founders',
            endsAtHours: merged.clock.totalHours + festivalDuration('founders'),
            source: 'milestone',
          }
          stats = { ...stats, festivalsHosted: stats.festivalsHosted + 1 }
          timeline = [
            ...timeline,
            {
              id: uid('tl'),
              kind: 'founders-festival',
              title: "Founder's Festival",
              body: 'Every founding objective complete — marigold torans, brass lamps and dhol drums fill Navadhara.',
              day: Math.floor(merged.clock.totalHours / 24) + 1,
              timeHours: merged.clock.totalHours,
            },
          ]
          notifications.push({
            id: uid(),
            kind: 'event',
            title: "The Founder's Festival begins!",
            body: 'Navadhara celebrates its founding. Lanterns over every street — and a tourism payout when it concludes.',
            time: Date.now(),
          })
          feedback = [
            {
              id: uid('fb'),
              who: 'The whole mohalla',
              role: 'Founding celebration',
              text: 'We did it — homes, water, light and a park. This really feels like a city now. Thank you, planner!',
              sentiment: 'positive' as const,
              day: Math.floor(merged.clock.totalHours / 24) + 1,
              timeHours: merged.clock.totalHours,
            },
            ...feedback,
          ].slice(0, 40)
        }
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

    /* ── dynamic city issues: detected from the actual derived statistics ── */
    const signalCtx: CitySignalContext = {
      derived,
      population: merged.population,
      buildings: merged.buildings,
      resources,
      stage,
      clockHours: merged.clock.totalHours,
      weather: merged.weather,
      festivalActive: !!festival && merged.clock.totalHours < festival.endsAtHours,
    }
    const rec = reconcileIssues({
      existing: merged.issues ?? [],
      signals: evaluateIssueSignals(signalCtx),
      cooldowns: merged.issueCooldowns ?? {},
      clockHours: merged.clock.totalHours,
    })
    let issues = rec.issues
    let issueCooldowns = rec.cooldowns
    if (rec.resolved.length || rec.created.length || rec.escalated.length) {
      if (rec.creditsReward) resources = { ...resources, credits: resources.credits + rec.creditsReward }
      xp += rec.xpReward
      if (rec.resolved.length) {
        stats = { ...stats, issuesResolved: stats.issuesResolved + rec.resolved.length }
        for (const iss of rec.resolved) {
          notifications.push({
            id: uid(),
            kind: 'success',
            title: `Issue resolved · ${iss.title}`,
            body: `${iss.area} is fixed. +${Math.round(iss.xpReward * (iss.severity === 'critical' ? 1.5 : iss.severity === 'moderate' ? 1 : 0.7))} XP credited.`,
            time: Date.now(),
          })
          feedback = [
            {
              id: uid('fb'),
              who: 'Ward residents',
              role: iss.area,
              text: `The ${iss.title.toLowerCase().replace('citizens are unhappy', 'mood')} problem is sorted — thank you for listening to us.`,
              sentiment: 'positive' as const,
              day: Math.floor(merged.clock.totalHours / 24) + 1,
              timeHours: merged.clock.totalHours,
              relatedIssueId: iss.id,
            },
            ...feedback,
          ].slice(0, 40)
        }
        audio.play('notify')
      }
      for (const iss of rec.escalated) {
        notifications.push({
          id: uid(),
          kind: 'warning',
          title: `Issue escalated · ${iss.title}`,
          body: `${iss.area} — now ${iss.severity}. ${iss.cause}`,
          time: Date.now(),
        })
      }
      for (const iss of rec.created) {
        notifications.push({
          id: uid(),
          kind: iss.severity === 'critical' ? 'warning' : 'info',
          title: `New city issue · ${iss.title}`,
          body: `${iss.area}. ${iss.suggestions[0] ?? iss.cause}`,
          time: Date.now(),
        })
      }
    }

    /* ── timeline milestones from real city state ── */
    const newMilestones = detectMilestones({
      buildings: merged.buildings,
      population: merged.population,
      derived,
      clock: merged.clock,
      timeline,
      stage,
      stats: {
        festivalsHosted: stats.festivalsHosted,
        issuesResolved: stats.issuesResolved,
        placed: stats.placed,
      },
    })
    if (newMilestones.length) timeline = [...timeline, ...newMilestones].slice(-160)

    /* ── citizens grow with the population; accepted requests resolve from real state ── */
    let calendarTriggered = merged.calendarTriggered ?? {}
    let citizens = ensureCitizens(
      merged.citizens ?? [],
      citizensForPopulation(merged.population),
      merged.createdAt,
      merged.buildings,
    )
    let citizenRequests = merged.citizenRequests ?? []
    {
      const reqCtx = { derived, buildings: merged.buildings, population: merged.population }
      let changedReq = false
      citizenRequests = citizenRequests.map((req) => {
        if ((req.status === 'accepted' || req.status === 'saved') && requestFulfilled(req, reqCtx)) {
          changedReq = true
          xp += 35
          notifications.push({
            id: uid(),
            kind: 'success',
            title: `Citizen request fulfilled · ${req.title}`,
            body: `${req.citizenName} asked for this — and it is done. +35 XP. Talk to them in Walk mode to hear it from them.`,
            time: Date.now(),
          })
          citizens = citizens.map((c) =>
            c.id === req.citizenId ? { ...c, relationship: Math.min(100, c.relationship + 10) } : c,
          )
          return { ...req, status: 'fulfilled' as const }
        }
        return req
      })
      void changedReq
    }

    /* ── planner level-ups & unlocks ── */
    const newLevel = levelForXp(xp)
    if (newLevel > prevLevel) {
      notifications.push({
        id: uid(),
        kind: 'event',
        title: `Planner level ${newLevel} reached`,
        body: 'Your experience shapes the city. New unlocks may now be available in the Rewards panel.',
        time: Date.now(),
      })
      const freshUnlocks = UNLOCKS.filter((u) => u.level === newLevel)
      for (const u of freshUnlocks) {
        notifications.push({
          id: uid(),
          kind: 'success',
          title: `Unlocked · ${u.title}`,
          body: `${u.hindi} — ${u.desc}`,
          time: Date.now(),
        })
      }
      timeline = [
        ...timeline,
        {
          id: uid('tl'),
          kind: `level-${newLevel}`,
          title: `Planner level ${newLevel}`,
          body: freshUnlocks.length
            ? `Unlocked: ${freshUnlocks.map((u) => u.title).join(', ')}.`
            : 'Another season of planning, honoured.',
          day: Math.floor(merged.clock.totalHours / 24) + 1,
          timeHours: merged.clock.totalHours,
        },
      ]
      audio.play('festival')
    }

    /* ── tutorial auto-advance on real gameplay conditions ── */
    if (tutorialStatus === 'active') {
      const tctx: TutorialContext = {
        buildings: merged.buildings,
        derived,
        population: merged.population,
        stage,
        buildOpen: merged.buildOpen,
        panelTab: merged.panelTab,
        rightPanelOpen: merged.rightPanelOpen,
        modal,
        selectedTypeId: merged.selectedTypeId,
      }
      let idx = Math.min(tutorialStep, TUTORIAL_STEPS.length - 1)
      while (idx < TUTORIAL_STEPS.length - 1) {
        const def = TUTORIAL_STEPS[idx]
        if (def.completeWhen && def.completeWhen(tctx)) idx++
        else break
      }
      tutorialStep = idx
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
      tutorialStatus,
      stats,
      xp,
      issues,
      issueCooldowns,
      feedback,
      timeline: timeline.slice(-160),
      festival,
      founderFestivalTriggered,
      calendarTriggered,
      citizens,
      citizenRequests,
    })
  }

  /** advance gated tutorial steps when an event-based condition becomes true */
  const advanceTutorialFor = (patch: Partial<TutorialContext>) => {
    const s = get()
    if (s.tutorialStatus !== 'active') return s.tutorialStep
    const ctx: TutorialContext = {
      buildings: s.buildings,
      derived: s.derived,
      population: s.population,
      stage: s.stage,
      buildOpen: s.buildOpen,
      panelTab: s.panelTab,
      rightPanelOpen: s.rightPanelOpen,
      modal: s.modal,
      selectedTypeId: s.selectedTypeId,
      ...patch,
    }
    let idx = Math.min(s.tutorialStep, TUTORIAL_STEPS.length - 1)
    while (idx < TUTORIAL_STEPS.length - 1) {
      const def = TUTORIAL_STEPS[idx]
      if (def.completeWhen && def.completeWhen(ctx)) idx++
      else break
    }
    return idx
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
    nearbyCitizenId: null,
    citizenActivities: {},
    conversation: null,
    conversationBusy: false,
    snackUntil: 0,
    viewReset: 0,

    setGhost: (ghost) => set({ ghost }),

    setNearbyBuilding: (id) => set({ nearbyBuildingId: id }),

    setNearbyStall: (stall) => set({ nearbyStall: stall }),

    setNearbyCitizen: (id) => {
      if (get().nearbyCitizenId !== id) set({ nearbyCitizenId: id })
    },

    setCitizenActivity: (id, label) => {
      if (get().citizenActivities[id] !== label)
        set({ citizenActivities: { ...get().citizenActivities, [id]: label } })
    },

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
        nearbyCitizenId: null,
        citizenActivities: {},
        conversation: null,
        conversationBusy: false,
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
        set({ cameraMode: mode, nearbyCitizenId: null })
      }
    },

    setBuildOpen: (open) => {
      if (open) {
        set({
          buildOpen: true,
          cameraMode: 'orbit',
          modal: null,
          selectedBuildingId: null,
          tutorialStep: advanceTutorialFor({ buildOpen: true }),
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
      if (def.unlockLevel && levelForXp(s.xp) < def.unlockLevel) {
        get().notify('warning', 'Locked by planner level', `${def.name} unlocks at planner level ${def.unlockLevel}. Earn XP from missions and issues.`)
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
        tutorialStep: advanceTutorialFor({ buildOpen: true, selectedTypeId: typeId }),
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
      if (def.unlockLevel && levelForXp(s.xp) < def.unlockLevel)
        return { ok: false, reason: `Unlocks at planner level ${def.unlockLevel}` }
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
          xp: s.xp + 8,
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

    completeTutorial: () =>
      set({ tutorialStatus: 'completed', tutorialStep: TUTORIAL_STEPS.length - 1 }),

    skipTutorial: () => {
      set({ tutorialStatus: 'skipped', tutorialStep: TUTORIAL_STEPS.length - 1 })
      addNotification('info', 'Tutorial skipped', 'You can replay the full guide any time from Help / Learning Centre.')
      audio.play('click')
    },

    replayTutorial: () => {
      set({
        tutorialStatus: 'active',
        tutorialStep: 0,
        modal: null,
        buildOpen: false,
        selectedTypeId: null,
        cameraMode: 'orbit',
      })
      audio.play('whoosh')
    },

    setTutorialStep: (step) =>
      set({ tutorialStep: Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, step)) }),

    nextTutorialStep: () => {
      const s = get()
      if (s.tutorialStatus !== 'active') return
      const idx = Math.min(s.tutorialStep, TUTORIAL_STEPS.length - 1)
      const def = TUTORIAL_STEPS[idx]
      if (def?.gated) {
        const ok = def.completeWhen
          ? def.completeWhen({
              buildings: s.buildings,
              derived: s.derived,
              population: s.population,
              stage: s.stage,
              buildOpen: s.buildOpen,
              panelTab: s.panelTab,
              rightPanelOpen: s.rightPanelOpen,
              modal: s.modal,
              selectedTypeId: s.selectedTypeId,
            })
          : true
        if (!ok) {
          addNotification('info', 'One small thing first', 'Finish this step in the city — the guide will move on by itself. Or skip the tutorial below.')
          return
        }
      }
      if (idx >= TUTORIAL_STEPS.length - 1) {
        get().completeTutorial()
        return
      }
      set({ tutorialStep: advanceTutorialFor({}) === idx ? idx + 1 : idx })
    },

    prevTutorialStep: () => {
      const s = get()
      if (s.tutorialStatus !== 'active') return
      set({ tutorialStep: Math.max(0, s.tutorialStep - 1) })
    },

    investigateIssue: (id) => {
      const s = get()
      const issue = s.issues.find((i) => i.id === id)
      if (!issue || issue.status === 'resolved') return
      set({
        issues: s.issues.map((i) => (i.id === id ? { ...i, status: 'investigating' as const } : i)),
      })
      addNotification(
        'info',
        `Investigating · ${issue.title}`,
        `Cause: ${issue.cause} Try: ${issue.suggestions.join(' · ')}`,
      )
      audio.play('click')
    },

    planIssueFix: (id) => {
      const s = get()
      const issue: CityIssue | undefined = s.issues.find((i) => i.id === id)
      if (!issue) return
      const fixDef = issue.fixTypeId ? getBuildingDef(issue.fixTypeId) : null
      if (fixDef && fixDef.stage <= s.stage && !(fixDef.unlockLevel && levelForXp(s.xp) < fixDef.unlockLevel)) {
        s.setRightPanelOpen(false)
        get().startBuild(fixDef.id)
        return
      }
      if (issue.fixCategory) s.setBuildCategory(issue.fixCategory)
      s.setBuildOpen(true)
      s.setRightPanelOpen(false)
      addNotification(
        'info',
        `Planning a fix · ${issue.title}`,
        fixDef
          ? `${fixDef.name} unlocks at stage ${fixDef.stage}${fixDef.unlockLevel ? ` / planner level ${fixDef.unlockLevel}` : ''}. Browse ${issue.fixCategory ?? 'buildings'} for now.`
          : (issue.suggestions[0] ?? 'See the City Overview for live coverage.'),
      )
    },

    openConversation: (citizenId) => {
      const s = get()
      const citizen = s.citizens.find((c) => c.id === citizenId)
      if (!citizen) return
      const day = Math.floor(s.clock.totalHours / 24) + 1
      const fulfilled = s.citizenRequests.filter(
        (r) => r.citizenId === citizenId && r.status === 'fulfilled',
      )
      const citizenRequests =
        fulfilled.length > 0
          ? s.citizenRequests.map((r) =>
              r.citizenId === citizenId && r.status === 'fulfilled'
                ? { ...r, status: 'acknowledged' as const }
                : r,
            )
          : s.citizenRequests
      const relBoost = fulfilled.length ? 8 : 0
      const bumped: CitizenProfile = {
        ...citizen,
        relationship: Math.min(100, Math.max(-100, citizen.relationship + relBoost)),
        conversations: citizen.conversations + 1,
        lastTalkedDay: day,
      }
      const citizens = s.citizens.map((c) => (c.id === citizenId ? bumped : c))
      const mood = citizenMood(bumped, s.derived)
      const festName = s.festival ? FESTIVAL_MAP[s.festival.id]?.name : undefined
      const activity = s.citizenActivities[citizenId]
      let greeting: string
      if (fulfilled.length) {
        greeting = `Namaste, ${s.avatar.name}. Remember my suggestion — “${fulfilled[fulfilled.length - 1].title}”? Done! The whole lane noticed. Thank you for listening.`
      } else if (festName) {
        greeting = `Namaste, ${s.avatar.name}! ${festName} has the streets buzzing — ${activity ? `I was ${activity}` : 'I was out enjoying it'}. What brings you out?`
      } else if (bumped.conversations > 1 && bumped.topicsDiscussed.length) {
        greeting = `Namaste again, ${s.avatar.name}. Good to see a familiar face — last time we got onto ${bumped.topicsDiscussed[bumped.topicsDiscussed.length - 1]}.`
      } else if (mood === 'concerned' || mood === 'unhappy') {
        greeting = `Oh — namaste, ${s.avatar.name}. It's ${citizen.name}. Times are a little tense on my side of the lane, I'll be honest.`
      } else if (mood === 'enthusiastic' || mood === 'happy') {
        greeting = `Namaste, ${s.avatar.name}! Lovely day to be out — ${activity ? `I was ${activity}` : 'the city feels alive today'}.`
      } else {
        greeting = `Namaste. I'm ${citizen.name} — ${activity ? `you caught me ${activity}` : 'just out for my rounds'} in the ${citizen.neighbourhood}.`
      }
      set({
        citizens,
        citizenRequests,
        conversation: { citizenId, messages: [{ role: 'citizen', text: greeting }] },
        conversationBusy: false,
      })
      audio.play('click')
    },

    closeConversation: () => set({ conversation: null, conversationBusy: false }),

    sendChatMessage: async (text) => {
      const s = get()
      const conv = s.conversation
      const citizen = s.citizens.find((c) => c.id === conv?.citizenId)
      const clean = text.trim().slice(0, 500)
      if (!conv || !citizen || !clean || s.conversationBusy) return
      const day = Math.floor(s.clock.totalHours / 24) + 1
      const playerMsg: ChatMessage = { role: 'player', text: clean }
      const history = [...conv.messages, playerMsg]
      set({ conversation: { citizenId: citizen.id, messages: history }, conversationBusy: true })

      const ctx: DialogueCityCtx = {
        derived: s.derived,
        population: s.population,
        stage: s.stage,
        playerName: s.avatar.name,
        festivalName: s.festival ? FESTIVAL_MAP[s.festival.id]?.name : undefined,
        festivalDesc: s.festival ? FESTIVAL_MAP[s.festival.id]?.desc : undefined,
        activeIssues: s.issues
          .filter((i) => i.status !== 'resolved')
          .slice(0, 6)
          .map((i) => ({ title: i.title, severity: i.severity, area: i.area })),
        recentMilestones: s.timeline.slice(-3).map((t) => t.title).reverse(),
        weather: s.weather,
      }
      const reqCtx = { derived: s.derived, buildings: s.buildings, population: s.population }
      const openCheckIds = new Set(
        s.citizenRequests
          .filter((r) => r.status === 'offered' || r.status === 'accepted' || r.status === 'saved')
          .map((r) => r.checkId),
      )

      let replyText: string | null = null
      let topics: string[] = detectTopics(clean)
      let delta = 1
      let requestDef: RequestDef | null = null
      let source: 'ai' | 'simulated' = 'simulated'

      if (s.settings.aiEndpoint.trim()) {
        replyText = await fetchAiReply({ settings: s.settings, citizen, history, ctx })
        if (replyText) source = 'ai'
      }
      if (!replyText) {
        const sim = generateReply(citizen, history, clean, ctx, reqCtx, openCheckIds)
        replyText = sim.text
        topics = sim.topics
        delta = sim.relationshipDelta
        requestDef = sim.requestDef
        source = 'simulated'
      }
      if (/\b(thank|namaste|please|shukriya)\b/i.test(clean)) delta += 1

      const fresh = get()
      const current = fresh.citizens.find((c) => c.id === citizen.id) ?? citizen
      const newTopics = [...new Set([...current.topicsDiscussed, ...topics])].slice(-10)
      const dayMemories = topics.map((t) => `Discussed ${t} (Day ${day})`)
      const memories = [
        ...current.memories.filter((m) => !topics.some((t) => m.startsWith(`Discussed ${t} `))),
        ...dayMemories,
      ].slice(-8)
      let citizenRequests = fresh.citizenRequests
      if (requestDef) {
        const def = requestDef
        if (!citizenRequests.some((r) => r.citizenId === citizen.id && r.checkId === def.checkId && r.status !== 'dismissed' && r.status !== 'acknowledged')) {
          citizenRequests = [
            ...citizenRequests,
            makeRequest(def, current, reqCtx, day),
          ]
          addNotification('info', `A suggestion from ${current.name}`, def.title)
        }
      }
      const updated: CitizenProfile = {
        ...current,
        relationship: Math.min(100, Math.max(-100, current.relationship + delta)),
        topicsDiscussed: newTopics,
        memories,
        lastTalkedDay: day,
      }
      const convNow = get().conversation
      set({
        citizens: get().citizens.map((c) => (c.id === citizen.id ? updated : c)),
        citizenRequests,
        conversation: convNow
          ? {
              citizenId: citizen.id,
              messages: [...convNow.messages, { role: 'citizen' as const, text: replyText ?? '', source }],
            }
          : null,
        conversationBusy: false,
      })
      audio.play('notify')
    },

    respondToRequest: (id, action) => {
      const s = get()
      const req = s.citizenRequests.find((r) => r.id === id)
      if (!req) return
      const status = action === 'accept' ? 'accepted' : action === 'save' ? 'saved' : 'dismissed'
      const relDelta = action === 'accept' ? 5 : action === 'save' ? 1 : -3
      set({
        citizenRequests: s.citizenRequests.map((r) => (r.id === id ? { ...r, status: status as CitizenRequest['status'] } : r)),
        citizens: s.citizens.map((c) =>
          c.id === req.citizenId
            ? { ...c, relationship: Math.min(100, Math.max(-100, c.relationship + relDelta)) }
            : c,
        ),
        xp: action === 'accept' ? s.xp + 10 : s.xp,
      })
      if (status === 'accepted') {
        addNotification('success', `Suggestion accepted · ${req.title}`, `${req.citizenName} will notice when it's done. Track it in the Citizens panel. +10 XP`)
      } else if (status === 'saved') {
        addNotification('info', `Saved for later · ${req.title}`, `${req.citizenName}'s suggestion is parked — it will still count when conditions improve.`)
      }
      audio.play('click')
    },

    setPanelTab: (tab, open = true) =>
      set({
        panelTab: tab,
        rightPanelOpen: open,
        selectedBuildingId: null,
        tutorialStep: open ? advanceTutorialFor({ panelTab: tab, rightPanelOpen: true }) : get().tutorialStep,
      }),

    setRightPanelOpen: (open) => set({ rightPanelOpen: open }),

    openModal: (modal) => {
      set({
        modal,
        buildOpen: modal === 'manage' ? false : get().buildOpen,
        tutorialStep: advanceTutorialFor({ modal }),
      })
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
      const alertCooldowns = s.alertCooldowns
      const now = Date.now()

      let festival = s.festival
      let weather = s.weather
      let nextWeatherAt = s.nextWeatherAt
      if (festival && s.clock.totalHours >= festival.endsAtHours) {
        festival = null /* the commit path pays out the celebration bonus */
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
      /* calendar observances: when the date arrives, the city celebrates on its own */
      let calendarTriggered = { ...(s.calendarTriggered ?? {}) }
      if (!festival) {
        const today = gameDate(s.clock.totalHours)
        for (const def of festivalsOn(s.clock.totalHours)) {
          const key = `${def.id}-${today.year}`
          if (calendarTriggered[key]) continue
          calendarTriggered[key] = true
          festival = { id: def.id, endsAtHours: s.clock.totalHours + festivalDuration(def.id), source: 'calendar' }
          notifications = capNotifications([
            ...notifications,
            {
              id: uid(),
              kind: 'event',
              title: `${def.name} · ${formatCalendarDate(today)}`,
              body: `${def.subtitle}. Banners are up, stalls are open and the streets are filling — the city celebrates ${def.name}.`,
              time: now,
            },
          ])
          audio.play('festival')
          break
        }
      }
      if (!festival && s.stage >= 2 && Math.random() < 0.014) {
        const pool = HOSTABLE_FESTIVALS.filter((f) => !f.unlockLevel || levelForXp(s.xp) >= f.unlockLevel)
        const f = pool[Math.floor(Math.random() * pool.length)]
        festival = { id: f.id, endsAtHours: s.clock.totalHours + festivalDuration(f.id), source: 'random' }
        notifications = capNotifications([
          ...notifications,
          {
            id: uid(),
            kind: 'event',
            title: `${f.name} begins`,
            body: `${f.subtitle}. The city is celebrating.`,
            time: now,
          },
        ])
        audio.play('festival')
      }

      /* ── living-city layer: random events, citizen voices, contextual tips ── */
      const hours = s.clock.totalHours
      const cityCtx: CitySignalContext = {
        derived,
        population,
        buildings: s.buildings,
        resources,
        stage: s.stage,
        clockHours: hours,
        weather,
        festivalActive: !!festival && hours < festival.endsAtHours,
      }
      let xpBonus = 0
      let eventCooldowns = { ...s.eventCooldowns }
      let feedbackList = s.feedback
      let feedbackCooldowns = { ...s.feedbackCooldowns }
      let seenTips = s.seenTips
      let statsLocal = { ...s.stats }

      if (hours - (eventCooldowns['_global'] ?? -999) >= 5 && Math.random() < 0.035) {
        const eligible = eligibleEvents(cityCtx, eventCooldowns)
        if (eligible.length) {
          const ev = eligible[Math.floor(Math.random() * eligible.length)]
          const fx = ev.effect(cityCtx)
          resources = {
            credits: Math.max(0, resources.credits + fx.credits),
            materials: Math.max(0, resources.materials + fx.materials),
            tech: Math.max(0, resources.tech + fx.tech),
          }
          xpBonus += fx.xp
          eventCooldowns = { ...eventCooldowns, [ev.id]: hours, _global: hours }
          statsLocal = { ...statsLocal, eventsSeen: statsLocal.eventsSeen + 1 }
          const bits = [
            fx.credits ? `${fx.credits > 0 ? '+' : ''}₹${fx.credits}` : '',
            fx.materials ? `${fx.materials > 0 ? '+' : ''}${fx.materials} mats` : '',
            fx.tech ? `+${fx.tech} TP` : '',
            fx.xp ? `+${fx.xp} XP` : '',
          ]
            .filter(Boolean)
            .join(' · ')
          notifications = capNotifications([
            ...notifications,
            {
              id: uid(),
              kind: ev.tone === 'challenging' ? 'warning' : ev.tone === 'positive' ? 'success' : 'event',
              title: `City event · ${ev.title}`,
              body: `${ev.body(cityCtx)}${bits ? ` (${bits})` : ''}`,
              time: now,
            },
          ])
          if (ev.tone === 'positive') audio.play('notify')
        }
      }

      if (hours - (feedbackCooldowns['_global'] ?? -999) >= 3 && Math.random() < 0.5) {
        const tpl = pickFeedback(cityCtx, feedbackCooldowns)
        if (tpl) {
          const entry: CitizenFeedback = { id: uid('fb'), ...feedbackFromTemplate(tpl, cityCtx) }
          feedbackList = [entry, ...feedbackList].slice(0, 40)
          feedbackCooldowns = { ...feedbackCooldowns, [tpl.key]: hours, _global: hours }
          statsLocal = { ...statsLocal, feedbackReceived: statsLocal.feedbackReceived + 1 }
          if (entry.sentiment === 'complaint') {
            notifications = capNotifications([
              ...notifications,
              {
                id: uid(),
                kind: 'info',
                title: `Citizen voice · ${entry.who}`,
                body: entry.text,
                time: now,
              },
            ])
          }
        }
      }

      const tip = TIPS.find((t) => !seenTips.includes(t.id) && t.when(cityCtx))
      if (tip) {
        seenTips = [...seenTips, tip.id]
        notifications = capNotifications([
          ...notifications,
          { id: uid(), kind: 'info', title: tip.title, body: tip.body, time: now },
        ])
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
          xp: s.xp + xpBonus,
          calendarTriggered,
          eventCooldowns,
          feedback: feedbackList,
          feedbackCooldowns,
          seenTips,
          stats: statsLocal,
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
        festival = null /* commit() pays out the celebration bonus */
        changed = true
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
      if (f.milestoneOnly) return { ok: false, reason: "The Founder's Festival arrives by milestone, not by booking" }
      if (f.unlockLevel && levelForXp(s.xp) < f.unlockLevel)
        return { ok: false, reason: `Unlocks at planner level ${f.unlockLevel}` }
      if (s.festival && s.clock.totalHours < s.festival.endsAtHours)
        return { ok: false, reason: 'A festival is already underway' }
      if (s.resources.credits < f.cost) return { ok: false, reason: `Need ₹${f.cost}` }
      const festival = { id, endsAtHours: s.clock.totalHours + festivalDuration(id), source: 'hosted' as const }
      commit({
        festival,
        resources: { ...s.resources, credits: s.resources.credits - f.cost },
        stats: { ...s.stats, festivalsHosted: s.stats.festivalsHosted + 1 },
        weather: id === 'monsoon' ? 'rain' : s.weather,
        xp: s.xp + 40,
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
