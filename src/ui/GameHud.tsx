import { useEffect, useMemo, useRef, useState } from 'react'
import { useGame } from '../game/store'
import type { Notification, PlacedBuilding } from '../game/types'
import { CATEGORY_META } from '../game/constants'
import { dayOf, formatClock, isNight } from '../game/sim'
import { getBuildingDef, footprintOf } from '../game/catalog'
import { FESTIVAL_MAP } from '../game/festivals'
import { GRID } from '../game/constants'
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
        <TutorialCard />
      </div>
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
  const clock = useGame((s) => s.clock)
  const weather = useGame((s) => s.weather)
  const festival = useGame((s) => s.festival)
  const setSpeed = useGame((s) => s.setSpeed)
  const togglePause = useGame((s) => s.togglePause)

  const fest = festival ? FESTIVAL_MAP[festival.id] : null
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
          label="Citizens"
          value={`${compact(population)} / ${compact(derived.popCap)}`}
          tone="pink"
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
}: {
  icon: IconName
  label: string
  value: string
  tone: string
  bar?: number
}) {
  return (
    <div className={`res tone-${tone}`}>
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
  tab: 'missions' | 'events' | 'alerts'
  rightOpen: boolean
  onBuild: () => void
  onCity: () => void
  onResearch: () => void
  onAvatar: () => void
  onTab: (t: 'missions' | 'events' | 'alerts') => void
  onSettings: () => void
  onSave: () => void
  onHelp: () => void
  onPause: () => void
  onWalk: () => void
  onReset: () => void
}) {
  const unread = useGame((s) => s.notifications.length)
  return (
    <div className="action-rail glass">
      <RailBtn icon="build" label="Build" active={buildOpen} onClick={onBuild} highlight />
      <RailBtn icon="city" label="City" onClick={onCity} />
      <div className="rail-sep" />
      <RailBtn
        icon="missions"
        label="Missions"
        active={rightOpen && tab === 'missions'}
        onClick={() => onTab('missions')}
      />
      <RailBtn
        icon="events"
        label="Events"
        active={rightOpen && tab === 'events'}
        onClick={() => onTab('events')}
      />
      <RailBtn
        icon="alerts"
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
  const step = useGame((s) => s.tutorialStep)
  const setBuildOpen = useGame((s) => s.setBuildOpen)
  const setPanelTab = useGame((s) => s.setPanelTab)
  const completeTutorial = useGame((s) => s.completeTutorial)
  const modal = useGame((s) => s.modal)
  const cameraMode = useGame((s) => s.cameraMode)
  if (step >= 3 || modal || cameraMode === 'avatar') return null

  if (step <= 0) {
    return (
      <div className="tutorial glass">
        <div className="tutorial-step">GUIDE · 01</div>
        <h3>Welcome to Navadhara, Chief Planner.</h3>
        <p>Open the build menu and place your first residential block. Homes bring citizens; citizens bring life.</p>
        <div className="tutorial-actions">
          <button className="btn primary small" onClick={() => setBuildOpen(true)}>
            <Icon name="build" size={14} /> Open Build Menu
          </button>
          <button className="btn subtle small" onClick={completeTutorial}>Skip guide</button>
        </div>
      </div>
    )
  }
  if (step === 1) {
    return (
      <div className="tutorial glass">
        <div className="tutorial-step">GUIDE · 02</div>
        <h3>Choose a building, then click the ground.</h3>
        <p>Rotate with <kbd>R</kbd>. Red means blocked or unaffordable — green means ready to place.</p>
        <div className="tutorial-actions">
          <button className="btn primary small" onClick={completeTutorial}>Got it</button>
        </div>
      </div>
    )
  }
  return (
    <div className="tutorial glass">
      <div className="tutorial-step">GUIDE · 03</div>
      <h3>Your city is growing.</h3>
      <p>Track stage missions, host festivals and keep power and water above demand. Every mission pays out.</p>
      <div className="tutorial-actions">
        <button className="btn primary small" onClick={() => setPanelTab('missions', true)}>
          <Icon name="missions" size={14} /> View Missions
        </button>
        <button className="btn subtle small" onClick={completeTutorial}>Done</button>
      </div>
    </div>
  )
}

/* ─────────────────────────────────── nearby ────────────────────────────────── */

function NearbyPrompt() {
  const nearby = useGame((s) => s.nearbyBuildingId)
  const nearbyStall = useGame((s) => s.nearbyStall)
  const buildings = useGame((s) => s.buildings)
  const cameraMode = useGame((s) => s.cameraMode)
  const modal = useGame((s) => s.modal)
  const visit = useGame((s) => s.visitBuilding)
  const eatAtStall = useGame((s) => s.eatAtStall)
  const b = nearby ? buildings.find((x) => x.id === nearby) : null
  const def = b ? getBuildingDef(b.typeId) : null

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'KeyE') return
      const el = document.activeElement as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return
      const s = useGame.getState()
      if (s.nearbyBuildingId) s.visitBuilding(s.nearbyBuildingId)
      else if (s.nearbyStall) s.eatAtStall()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (cameraMode !== 'avatar' || modal) return null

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
