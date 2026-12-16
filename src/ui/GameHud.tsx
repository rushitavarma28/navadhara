import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useGame, type PanelTab } from '../game/store'
import type { Notification, PlacedBuilding } from '../game/types'
import { CATEGORY_META } from '../game/constants'
import { dayOf, formatClock, isNight } from '../game/sim'
import { getBuildingDef, footprintOf } from '../game/catalog'
import { FESTIVAL_MAP } from '../game/festivals'
import { GRID } from '../game/constants'
import { TUTORIAL_STEPS, type TutorialActionId, type TutorialContext } from '../game/tutorial'
import { missionsForStage, missionProgress, populationHudState } from '../game/missions'
import { levelProgress } from '../game/progression'
import { activeIssues, criticalIssueCount } from '../game/issues'
import { citizenMood, moodLabel } from '../game/npc'
import { useMissionContext } from './RightPanel'
import { Icon, compact, formatNum, pct, type IconName } from './common'

const WEATHER_LABEL = { clear: 'Clear', cloudy: 'Cloudy', rain: 'Monsoon rain' }

export function GameHud() {
  const derived = useGame((s) => s.derived)
  const resources = useGame((s) => s.resources)
  const population = useGame((s) => s.population)
  const stage = useGame((s) => s.stage)
  const tab = useGame((s) => s.panelTab)
  const rightOpen = useGame((s) => s.rightPanelOpen)
  const buildOpen = useGame((s) => s.buildOpen)
  const cameraMode = useGame((s) => s.cameraMode)
  const modal = useGame((s) => s.modal)
  const setPanelTab = useGame((s) => s.setPanelTab)
  const setRightPanelOpen = useGame((s) => s.setRightPanelOpen)
  const setBuildOpen = useGame((s) => s.setBuildOpen)
  const setCameraMode = useGame((s) => s.setCameraMode)
  const openModal = useGame((s) => s.openModal)
  const saveNow = useGame((s) => s.saveNow)
  const resetView = useGame((s) => s.resetView)

  const toggleTab = (next: typeof tab) => {
    if (rightOpen && tab === next) setRightPanelOpen(false)
    else setPanelTab(next, true)
  }

  return (
    <div className={`hud ${modal ? 'hud-dim' : ''}`}>
      <TopBar />
      <ActionRail
        buildOpen={buildOpen}
        cameraMode={cameraMode}
        tab={tab}
        rightOpen={rightOpen}
        onBuild={() => setBuildOpen(!buildOpen)}
        onCity={() => openModal('city')}
        onResearch={() => openModal('research')}
        onAvatar={() => openModal('avatar')}
        onTab={toggleTab}
        onSettings={() => openModal('settings')}
        onSave={() => saveNow()}
        onHelp={() => openModal('help')}
        onPause={() => openModal('pause')}
        onWalk={() => setCameraMode(cameraMode === 'avatar' ? 'orbit' : 'avatar')}
        onReset={resetView}
      />
      <div className="hud-bottom-left">
        <ObjectiveTracker />
        <TutorialCard />
      </div>
      <FestivalBanner />
      <NearbyPrompt />
      <Minimap />
      <ToastStack />
    </div>
  )
}

/* ─────────────────────────────────── top bar ───────────────────────────────── */

function TopBar() {
  const derived = useGame((s) => s.derived)
  const resources = useGame((s) => s.resources)
  const population = useGame((s) => s.population)
  const stage = useGame((s) => s.stage)
  const completedMissions = useGame((s) => s.completedMissions)
  const clock = useGame((s) => s.clock)
  const weather = useGame((s) => s.weather)
  const festival = useGame((s) => s.festival)
  const setSpeed = useGame((s) => s.setSpeed)
  const togglePause = useGame((s) => s.togglePause)

  const fest = festival ? FESTIVAL_MAP[festival.id] : null
  const popHud = populationHudState({
    population,
    popCap: derived.popCap,
    stage,
    completedMissions,
  })
  const night = isNight(clock)
  const hour = clock.totalHours % 24
  const period = hour < 5 ? 'Night' : hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : hour < 19 ? 'Evening' : 'Night'
  const dayProgress = hour >= 6 && hour <= 18 ? Math.sin(((hour - 6) / 12) * Math.PI) : 0

  return (
    <header className="topbar glass">
      <div className="topbar-brand">
        <div className="brand-orb" />
        <div>
          <div className="brand-name">Navadhara</div>
          <div className="brand-sub">CITY OS · STAGE {stage}</div>
        </div>
      </div>

      <div className="resource-strip">
        <Res icon="credits" label="Credits" value={formatNum(resources.credits)} tone="gold" />
        <Res icon="materials" label="Materials" value={compact(resources.materials)} tone="cyan" />
        <Res icon="tech" label="Tech" value={compact(resources.tech)} tone="violet" />
        <Res
          icon="people"
          label={
            popHud.capacityShort
              ? 'Citizens · +housing'
              : popHud.mode === 'mission'
                ? 'Citizens → goal'
                : 'Citizens'
          }
          value={`${compact(popHud.current)} / ${compact(popHud.denominator)}`}
          tone={popHud.capacityShort ? 'gold' : 'pink'}
          bar={popHud.ratio}
          title={
            popHud.mode === 'mission'
              ? `Population goal ${popHud.target} · housing capacity ${derived.popCap}${popHud.capacityShort ? ` — build ${popHud.capacityGap} more capacity` : ''}`
              : `Housing capacity ${derived.popCap}`
          }
        />
        <Res
          icon="happy"
          label="Happiness"
          value={`${Math.round(derived.happiness)}%`}
          tone={derived.happiness >= 60 ? 'green' : derived.happiness >= 40 ? 'gold' : 'red'}
          bar={derived.happiness / 100}
        />
        <Res
          icon="energy"
          label="Power"
          value={`${derived.energyProd} / ${derived.energyUse}`}
          tone={derived.energyCoverage >= 0.95 ? 'green' : derived.energyCoverage >= 0.8 ? 'gold' : 'red'}
          bar={derived.energyCoverage}
        />
        <Res
          icon="water"
          label="Water"
          value={`${derived.waterProd} / ${derived.waterUse}`}
          tone={derived.waterCoverage >= 0.95 ? 'green' : derived.waterCoverage >= 0.8 ? 'gold' : 'red'}
          bar={derived.waterCoverage}
        />
        <Res
          icon="jobs"
          label="Employment"
          value={pct(derived.employmentRate)}
          tone={derived.employmentRate >= 0.6 ? 'cyan' : 'gold'}
          bar={derived.employmentRate}
        />
      </div>

      <div className="topbar-clock">
        <div className="clock-main">
          <span className={`weather-dot ${weather}`} />
          <div>
            <div className="clock-time">
              <Icon name={night ? 'star' : 'weather'} size={13} />
              {formatClock(clock)}
              <span className="clock-day">DAY {dayOf(clock)}</span>
              <span className={`clock-period period-${period.toLowerCase()}`}>{period}</span>
            </div>
            <div className="clock-sub">
              {WEATHER_LABEL[weather]}
              {fest ? ` · ${fest.name}` : ''}
            </div>
            <div className="clock-daybar" title="Daylight progress (06:00–18:00)">
              <span style={{ width: `${dayProgress * 100}%` }} />
            </div>
          </div>
        </div>
        <div className="speed-group">
          <button
            className={`speed-btn ${clock.paused ? 'active' : ''}`}
            onClick={togglePause}
            title={clock.paused ? 'Resume time' : 'Pause time'}
          >
            <Icon name={clock.paused ? 'play' : 'pause'} size={13} />
          </button>
          {([1, 2, 4] as const).map((s) => (
            <button
              key={s}
              className={`speed-btn ${!clock.paused && clock.speed === s ? 'active' : ''}`}
              onClick={() => setSpeed(s)}
              title={`${s}× speed`}
            >
              {s}×
            </button>
          ))}
        </div>
      </div>
    </header>
  )
}

function Res({
  icon,
  label,
  value,
  tone,
  bar,
  title,
}: {
  icon: IconName
  label: string
  value: string
  tone: string
  bar?: number
  title?: string
}) {
  return (
    <div className={`res tone-${tone}`} title={title}>
      <Icon name={icon} size={15} />
      <div className="res-body">
        <span className="res-value">{value}</span>
        <span className="res-label">{label}</span>
        {bar !== undefined && (
          <span className="res-bar">
            <i style={{ width: `${Math.max(0, Math.min(1, bar)) * 100}%` }} />
          </span>
        )}
      </div>
    </div>
  )
}

/* ─────────────────────────────────── action rail ───────────────────────────── */

function ActionRail({
  buildOpen,
  cameraMode,
  tab,
  rightOpen,
  onBuild,
  onCity,
  onResearch,
  onAvatar,
  onTab,
  onSettings,
  onSave,
  onHelp,
  onPause,
  onWalk,
  onReset,
}: {
  buildOpen: boolean
  cameraMode: 'orbit' | 'avatar'
  tab: PanelTab
  rightOpen: boolean
  onBuild: () => void
  onCity: () => void
  onResearch: () => void
  onAvatar: () => void
  onTab: (t: PanelTab) => void
  onSettings: () => void
  onSave: () => void
  onHelp: () => void
  onPause: () => void
  onWalk: () => void
  onReset: () => void
}) {
  const unread = useGame((s) => s.notifications.length)
  const crit = useGame((s) => criticalIssueCount(s.issues))
  const act = useGame((s) => activeIssues(s.issues).length)
  return (
    <div className="action-rail glass">
      <RailBtn icon="build" label="Build" active={buildOpen} onClick={onBuild} highlight />
      <RailBtn icon="city" label="City" onClick={onCity} />
      <div className="rail-sep" />
      <RailBtn
        icon="missions"
        label="Objectives"
        active={rightOpen && tab === 'missions'}
        onClick={() => onTab('missions')}
      />
      <RailBtn
        icon="alerts"
        label="Issues"
        active={rightOpen && tab === 'issues'}
        badge={crit > 0 ? crit : act > 0 ? act : undefined}
        onClick={() => onTab('issues')}
      />
      <RailBtn
        icon="events"
        label="Events"
        active={rightOpen && tab === 'events'}
        onClick={() => onTab('events')}
      />
      <RailBtn
        icon="bell"
        label="Alerts"
        active={rightOpen && tab === 'alerts'}
        badge={unread > 0 ? unread : undefined}
        onClick={() => onTab('alerts')}
      />
      <div className="rail-sep" />
      <RailBtn icon="research" label="Research" onClick={onResearch} />
      <RailBtn icon="avatar" label="Avatar" onClick={onAvatar} />
      <RailBtn
        icon={cameraMode === 'avatar' ? 'camera' : 'walk'}
        label={cameraMode === 'avatar' ? 'Plan' : 'Walk'}
        active={cameraMode === 'avatar'}
        onClick={onWalk}
        highlight={cameraMode !== 'avatar'}
      />
      <RailBtn icon="rotate" label="Reset" onClick={onReset} />
      <div className="rail-sep" />
      <RailBtn icon="save" label="Save" onClick={onSave} />
      <RailBtn icon="settings" label="Settings" onClick={onSettings} />
      <RailBtn icon="help" label="Help" onClick={onHelp} />
      <RailBtn icon="menu" label="Menu" onClick={onPause} />
    </div>
  )
}

function RailBtn({
  icon,
  label,
  onClick,
  active,
  highlight,
  badge,
}: {
  icon: IconName
  label: string
  onClick: () => void
  active?: boolean
  highlight?: boolean
  badge?: number
}) {
  return (
    <button
      className={`rail-btn ${active ? 'active' : ''} ${highlight ? 'highlight' : ''}`}
      onClick={onClick}
    >
      <span className="rail-icon">
        <Icon name={icon} size={18} />
        {badge !== undefined && <span className="rail-badge">{badge > 9 ? '9+' : badge}</span>}
      </span>
      <span className="rail-label">{label}</span>
    </button>
  )
}

/* ─────────────────────────────────── tutorial ──────────────────────────────── */

function TutorialCard() {
  const stepIdx = useGame((s) => s.tutorialStep)
  const status = useGame((s) => s.tutorialStatus)
  const buildings = useGame((s) => s.buildings)
  const derived = useGame((s) => s.derived)
  const population = useGame((s) => s.population)
  const stage = useGame((s) => s.stage)
  const buildOpen = useGame((s) => s.buildOpen)
  const panelTab = useGame((s) => s.panelTab)
  const rightPanelOpen = useGame((s) => s.rightPanelOpen)
  const selectedTypeId = useGame((s) => s.selectedTypeId)
  const modal = useGame((s) => s.modal)
  const cameraMode = useGame((s) => s.cameraMode)
  const skipTutorial = useGame((s) => s.skipTutorial)
  const completeTutorial = useGame((s) => s.completeTutorial)
  const nextTutorialStep = useGame((s) => s.nextTutorialStep)
  const prevTutorialStep = useGame((s) => s.prevTutorialStep)
  const setBuildOpen = useGame((s) => s.setBuildOpen)
  const setPanelTab = useGame((s) => s.setPanelTab)
  const startBuild = useGame((s) => s.startBuild)
  const openModal = useGame((s) => s.openModal)

  if (status !== 'active' || modal || cameraMode === 'avatar') return null
  const step = TUTORIAL_STEPS[Math.min(stepIdx, TUTORIAL_STEPS.length - 1)]
  if (!step) return null
  const isLast = stepIdx >= TUTORIAL_STEPS.length - 1
  const ctx: TutorialContext = {
    buildings,
    derived,
    population,
    stage,
    buildOpen,
    panelTab,
    rightPanelOpen,
    modal,
    selectedTypeId,
  }
  const gatedDone = !step.gated || !step.completeWhen || step.completeWhen(ctx)

  const runAction = (a: TutorialActionId) => {
    if (a === 'openBuild') setBuildOpen(true)
    else if (a === 'startApartment') startBuild('apartment')
    else if (a === 'startRoad') startBuild('road')
    else if (a === 'startWater') startBuild('waterplant')
    else if (a === 'startSolar') startBuild('solar')
    else if (a === 'startPark') startBuild('park')
    else if (a === 'openMissions') setPanelTab('missions', true)
    else if (a === 'openIssues') setPanelTab('issues', true)
    else if (a === 'openCity') openModal('city')
    else if (a === 'openEvents') setPanelTab('events', true)
    else if (a === 'finish') completeTutorial()
  }

  return (
    <div className="tutorial glass" key={step.id}>
      <div className="tutorial-toprow">
        <div className="tutorial-step">
          GUIDE · {String(stepIdx + 1).padStart(2, '0')} / {String(TUTORIAL_STEPS.length).padStart(2, '0')}
        </div>
        <button className="tutorial-skip" onClick={skipTutorial} title="Skip the tutorial — replay it any time from Help / Learning Centre">
          Skip tutorial
        </button>
      </div>
      <h3>{step.title}</h3>
      <div className="tutorial-hindi">{step.hindi}</div>
      <p>{step.body}</p>
      {step.gated && !gatedDone && (
        <div className="tutorial-wait">Do this step in the city — the guide will move on by itself.</div>
      )}
      <div className="tutorial-progress">
        {TUTORIAL_STEPS.map((s, i) => (
          <span key={s.id} className={`${i < stepIdx ? 'done' : ''} ${i === stepIdx ? 'now' : ''}`} />
        ))}
      </div>
      <div className="tutorial-actions">
        {stepIdx > 0 && (
          <button className="btn subtle small" onClick={prevTutorialStep}>
            Previous
          </button>
        )}
        {step.action && (
          <button className="btn primary small" onClick={() => runAction(step.action!)}>
            <Icon name="build" size={14} /> {step.actionLabel ?? 'Continue'}
          </button>
        )}
        {!isLast ? (
          <button className="btn primary small" disabled={step.gated && !gatedDone} onClick={nextTutorialStep}>
            Next <Icon name="arrow" size={13} />
          </button>
        ) : (
          <button className="btn primary small" onClick={completeTutorial}>
            <Icon name="check" size={14} /> Begin Planning
          </button>
        )}
        <button className="btn subtle small" onClick={skipTutorial}>Skip guide</button>
      </div>
    </div>
  )
}

/* ─────────────────────────── objective tracker ────────────────────────── */

function ObjectiveTracker() {
  const ctx = useMissionContext()
  const stage = useGame((s) => s.stage)
  const completed = useGame((s) => s.completedMissions)
  const xp = useGame((s) => s.xp)
  const setPanelTab = useGame((s) => s.setPanelTab)
  const crit = useGame((s) => criticalIssueCount(s.issues))
  const act = useGame((s) => activeIssues(s.issues).length)
  const modal = useGame((s) => s.modal)
  const cameraMode = useGame((s) => s.cameraMode)
  const prog = levelProgress(xp)
  const next = missionsForStage(stage).find((m) => !completed.includes(m.id))
  if (modal || cameraMode === 'avatar') return null

  return (
    <div className="tracker-stack">
      {crit > 0 && (
        <button className="tracker-crit" onClick={() => setPanelTab('issues', true)}>
          <Icon name="alerts" size={13} /> {crit} critical {crit === 1 ? 'issue' : 'issues'} need attention
        </button>
      )}
      <button className="tracker glass" onClick={() => setPanelTab('missions', true)}>
        <div className="tracker-top">
          <span className="tracker-label">
            <Icon name="missions" size={12} /> NEXT OBJECTIVE · STAGE {stage}
          </span>
          <span className="tracker-level">Planner Lv {prog.level}</span>
        </div>
        {next ? (
          <>
            <div className="tracker-title">{next.title}</div>
            <div className="tracker-bar">
              <span style={{ width: `${missionProgress(next, ctx).ratio * 100}%` }} />
            </div>
          </>
        ) : (
          <div className="tracker-title">Stage complete — open the panel for what’s next</div>
        )}
        <div className="tracker-meta">
          <span>{act} active {act === 1 ? 'issue' : 'issues'}</span>
          <span>{formatNum(xp)} XP · Lv {prog.level}</span>
        </div>
      </button>
    </div>
  )
}

/* ─────────────────────────── festival banner ──────────────────────────── */

function FestivalBanner() {
  const festival = useGame((s) => s.festival)
  const clock = useGame((s) => s.clock)
  const setPanelTab = useGame((s) => s.setPanelTab)
  const modal = useGame((s) => s.modal)
  const [dismissed, setDismissed] = useState<string>('')
  const def = festival ? FESTIVAL_MAP[festival.id] : null
  const key = festival ? `${festival.id}-${festival.endsAtHours}` : ''
  if (!festival || !def || modal || dismissed === key) return null
  const remaining = Math.max(0, festival.endsAtHours - clock.totalHours)
  const isFounders = def.id === 'founders'
  return (
    <div className={`festival-banner glass ${isFounders ? 'founders' : ''}`} style={{ '--fest': def.neon } as CSSProperties}>
      <div className="festival-banner-glow" />
      <div className="festival-banner-body">
        <div className="festival-banner-eyebrow">
          <Icon name="events" size={12} /> {isFounders ? 'MILESTONE CELEBRATION' : 'NOW CELEBRATING'} · {remaining.toFixed(1)}h left
        </div>
        <h3>{def.name} <span>{def.hindi}</span></h3>
        <p>{isFounders ? 'Every founding objective is complete. Marigold torans, brass lamps and dhol drums fill the streets.' : def.subtitle}</p>
      </div>
      <div className="festival-banner-actions">
        <button className="btn primary small" onClick={() => setPanelTab('events', true)}>Festival panel</button>
        <button className="icon-btn small" onClick={() => setDismissed(key)} title="Dismiss">
          <Icon name="close" size={14} />
        </button>
      </div>
    </div>
  )
}

/* ─────────────────────────────────── nearby ────────────────────────────────── */

function NearbyPrompt() {
  const nearby = useGame((s) => s.nearbyBuildingId)
  const nearbyStall = useGame((s) => s.nearbyStall)
  const nearbyCitizenId = useGame((s) => s.nearbyCitizenId)
  const citizen = useGame((s) => s.citizens.find((c) => c.id === s.nearbyCitizenId))
  const activity = useGame((s) => (s.nearbyCitizenId ? s.citizenActivities[s.nearbyCitizenId] : undefined))
  const conversationOpen = useGame((s) => !!s.conversation)
  const buildings = useGame((s) => s.buildings)
  const cameraMode = useGame((s) => s.cameraMode)
  const modal = useGame((s) => s.modal)
  const visit = useGame((s) => s.visitBuilding)
  const eatAtStall = useGame((s) => s.eatAtStall)
  const openConversation = useGame((s) => s.openConversation)
  const derived = useGame((s) => s.derived)
  const b = nearby ? buildings.find((x) => x.id === nearby) : null
  const def = b ? getBuildingDef(b.typeId) : null

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'KeyE') return
      const el = document.activeElement as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return
      const s = useGame.getState()
      if (s.conversation) return
      if (s.nearbyCitizenId) s.openConversation(s.nearbyCitizenId)
      else if (s.nearbyBuildingId) s.visitBuilding(s.nearbyBuildingId)
      else if (s.nearbyStall) s.eatAtStall()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (cameraMode !== 'avatar' || modal || conversationOpen) return null

  if (citizen) {
    const mood = citizenMood(citizen, derived)
    return (
      <div className="nearby glass citizen-prompt">
        <div className="nearby-icon"><Icon name="chat" size={18} /></div>
        <div className="nearby-body">
          <div className="nearby-title">{citizen.name} <span>{citizen.occupation.toUpperCase()}</span></div>
          <div className="nearby-sub">
            {moodLabel(mood)} · {activity ?? 'out and about'} · press <kbd>E</kbd> to talk
          </div>
        </div>
        <button className="btn primary small" onClick={() => openConversation(citizen.id)}>Talk</button>
      </div>
    )
  }

  if (!b || !def) {
    if (!nearbyStall) return null
    return (
      <div className="nearby glass">
        <div className="nearby-icon"><Icon name="chat" size={18} /></div>
        <div className="nearby-body">
          <div className="nearby-title">{nearbyStall.name} <span>STREET FOOD</span></div>
          <div className="nearby-sub">Press <kbd>E</kbd> to eat · ₹25 snack · +happiness</div>
        </div>
        <button className="btn primary small" onClick={() => eatAtStall()}>Eat ₹25</button>
      </div>
    )
  }
  return (
    <div className="nearby glass">
      <div className="nearby-icon"><Icon name="pin" size={18} /></div>
      <div className="nearby-body">
        <div className="nearby-title">{def.name} <span>{def.signEn}</span></div>
        <div className="nearby-sub">Press <kbd>E</kbd> to visit · small discovery bonus</div>
      </div>
      <button className="btn primary small" onClick={() => visit(b.id)}>Visit</button>
    </div>
  )
}

/* ─────────────────────────────────── minimap ───────────────────────────────── */

function Minimap() {
  const buildings = useGame((s) => s.buildings)
  const avatarPos = useGame((s) => s.avatarPos)
  const cameraMode = useGame((s) => s.cameraMode)
  const selectedId = useGame((s) => s.selectedBuildingId)
  const resetView = useGame((s) => s.resetView)
  const ref = useRef<HTMLCanvasElement>(null)
  const [open, setOpen] = useState(true)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    let raf = 0
    const draw = () => {
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const size = canvas.width
      const pad = 8
      const scale = (size - pad * 2) / GRID
      ctx.clearRect(0, 0, size, size)
      const grad = ctx.createLinearGradient(0, 0, size, size)
      grad.addColorStop(0, '#07131f')
      grad.addColorStop(1, '#0a0a1c')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, size, size)
      // grid
      ctx.strokeStyle = 'rgba(56,217,255,0.08)'
      ctx.lineWidth = 1
      for (let i = 0; i <= GRID; i += 5) {
        ctx.beginPath()
        ctx.moveTo(pad + i * scale, pad)
        ctx.lineTo(pad + i * scale, size - pad)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(pad, pad + i * scale)
        ctx.lineTo(size - pad, pad + i * scale)
        ctx.stroke()
      }
      for (const b of buildings) {
        if (b.typeId === 'road') {
          ctx.fillStyle = 'rgba(150,180,200,0.3)'
          ctx.fillRect(pad + b.x * scale, pad + b.z * scale, scale, scale)
          continue
        }
        const def = getBuildingDef(b.typeId)
        if (!def) continue
        const [w, d] = footprintOf(def, b.rotation)
        const color = CATEGORY_META[def.category]?.color ?? '#38d9ff'
        ctx.fillStyle = color
        ctx.globalAlpha = b.id === selectedId ? 1 : 0.66
        ctx.fillRect(pad + b.x * scale + 0.5, pad + b.z * scale + 0.5, w * scale - 1, d * scale - 1)
        ctx.globalAlpha = 1
        if (b.id === selectedId) {
          ctx.strokeStyle = '#ffd24d'
          ctx.lineWidth = 1.6
          ctx.strokeRect(pad + b.x * scale, pad + b.z * scale, w * scale, d * scale)
        }
      }
      // avatar
      const ax = pad + ((avatarPos.x + 60) / 120) * (size - pad * 2)
      const az = pad + ((avatarPos.z + 60) / 120) * (size - pad * 2)
      ctx.beginPath()
      ctx.arc(ax, az, 4.2, 0, Math.PI * 2)
      ctx.fillStyle = '#ffffff'
      ctx.shadowColor = '#22e3ff'
      ctx.shadowBlur = 10
      ctx.fill()
      ctx.shadowBlur = 0
      ctx.beginPath()
      ctx.arc(ax, az, 8, 0, Math.PI * 2)
      ctx.strokeStyle = 'rgba(34,227,255,0.6)'
      ctx.lineWidth = 1.2
      ctx.stroke()
      ctx.strokeStyle = 'rgba(56,217,255,0.45)'
      ctx.lineWidth = 2
      ctx.strokeRect(2, 2, size - 4, size - 4)
      raf = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(raf)
  }, [buildings, avatarPos, selectedId])

  return (
    <div className={`minimap glass ${open ? '' : 'collapsed'}`}>
      <div className="minimap-head">
        <span><Icon name="map" size={13} /> DISTRICT MAP</span>
        <button className="mini-toggle" onClick={() => setOpen((v) => !v)}>
          {open ? '–' : '+'}
        </button>
      </div>
      {open && (
        <>
          <button className="minimap-canvas-wrap" onClick={resetView} title="Reset camera view">
            <canvas ref={ref} width={188} height={188} />
          </button>
          <div className="minimap-foot">
            <span className="mini-mode">{cameraMode === 'avatar' ? 'ON FOOT' : 'OVERVIEW'}</span>
            <span className="mini-hint">tap to reset view</span>
          </div>
        </>
      )}
    </div>
  )
}

/* ─────────────────────────────────── toasts ────────────────────────────────── */

interface Toast extends Notification {
  key: string
}

function ToastStack() {
  const notifications = useGame((s) => s.notifications)
  const [toasts, setToasts] = useState<Toast[]>([])
  const seen = useRef<Set<string>>(new Set())

  useEffect(() => {
    const fresh = notifications.filter((n) => !seen.current.has(n.id))
    if (!fresh.length) return
    fresh.forEach((n) => seen.current.add(n.id))
    const additions = fresh.slice(-3).map((n) => ({ ...n, key: n.id }))
    setToasts((prev) => [...prev, ...additions].slice(-4))
    const timer = window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => !additions.some((a) => a.key === t.key)))
    }, 6000)
    return () => window.clearTimeout(timer)
  }, [notifications])

  const dismiss = (key: string) => setToasts((prev) => prev.filter((t) => t.key !== key))

  return (
    <div className="toast-stack">
      {toasts.map((t) => (
        <div key={t.key} className={`toast glass kind-${t.kind}`} onClick={() => dismiss(t.key)}>
          <div className="toast-mark">
            <Icon
              name={
                t.kind === 'mission'
                  ? 'missions'
                  : t.kind === 'event'
                    ? 'events'
                    : t.kind === 'warning'
                      ? 'alerts'
                      : t.kind === 'success'
                        ? 'check'
                        : 'chat'
              }
              size={15}
            />
          </div>
          <div className="toast-body">
            <div className="toast-title">{t.title}</div>
            <div className="toast-text">{t.body}</div>
          </div>
        </div>
      ))}
    </div>
  )
}

export function stageLabel(stage: number) {
  return ['The Beginning', 'The Growing City', 'The Neon District', 'The Smart Metropolis', 'The Megacity'][stage - 1] ?? ''
}
