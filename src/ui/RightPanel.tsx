import { useMemo } from 'react'
import type { CSSProperties } from 'react'
import { useGame } from '../game/store'
import { missionsForStage, missionProgress } from '../game/missions'
import { FESTIVALS, FESTIVAL_MAP, FESTIVAL_DURATION_HOURS } from '../game/festivals'
import { STAGES } from '../game/constants'
import type { MissionContext } from '../game/types'
import { Icon, formatNum, pct } from './common'

export function RightPanel() {
  const open = useGame((s) => s.rightPanelOpen)
  const tab = useGame((s) => s.panelTab)
  const setPanelTab = useGame((s) => s.setPanelTab)
  const setRightPanelOpen = useGame((s) => s.setRightPanelOpen)
  if (!open) return null

  return (
    <aside className="right-panel glass">
      <div className="rp-head">
        <div className="rp-tabs">
          <button
            className={`rp-tab ${tab === 'missions' ? 'active' : ''}`}
            onClick={() => setPanelTab('missions')}
          >
            <Icon name="missions" size={14} /> Missions
          </button>
          <button
            className={`rp-tab ${tab === 'events' ? 'active' : ''}`}
            onClick={() => setPanelTab('events')}
          >
            <Icon name="events" size={14} /> Events
          </button>
          <button
            className={`rp-tab ${tab === 'alerts' ? 'active' : ''}`}
            onClick={() => setPanelTab('alerts')}
          >
            <Icon name="alerts" size={14} /> Alerts
          </button>
        </div>
        <button className="icon-btn" onClick={() => setRightPanelOpen(false)} title="Collapse panel">
          <Icon name="close" size={16} />
        </button>
      </div>
      <div className="rp-body">
        {tab === 'missions' && <MissionsTab />}
        {tab === 'events' && <EventsTab />}
        {tab === 'alerts' && <AlertsTab />}
      </div>
    </aside>
  )
}

function useMissionContext() {
  const buildings = useGame((s) => s.buildings)
  const population = useGame((s) => s.population)
  const derived = useGame((s) => s.derived)
  const resources = useGame((s) => s.resources)
  const completedMissions = useGame((s) => s.completedMissions)
  const researched = useGame((s) => s.researched)
  const stats = useGame((s) => s.stats)
  const festival = useGame((s) => s.festival)
  const clock = useGame((s) => s.clock)
  return useMemo<MissionContext>(
    () => ({
      buildings,
      population,
      derived,
      resources,
      state: { completedMissions, researched, stats, festival, clock },
    }),
    [buildings, population, derived, resources, completedMissions, researched, stats, festival, clock],
  )
}

function MissionsTab() {
  const ctx = useMissionContext()
  const stage = useGame((s) => s.stage)
  const completed = useGame((s) => s.completedMissions)
  const openModal = useGame((s) => s.openModal)
  const missions = missionsForStage(stage)
  const doneCount = missions.filter((m) => completed.includes(m.id)).length
  const stageProgress = missions.length ? doneCount / missions.length : 0

  return (
    <div className="missions">
      <div className="stage-card">
        <div className="stage-line">
          <span className="stage-num">Stage {stage}</span>
          <span className="stage-title">{STAGES[stage - 1]?.hindi}</span>
        </div>
        <div className="stage-hindi">{STAGES[stage - 1]?.name}</div>
        <p>{STAGES[stage - 1]?.desc}</p>
        <div className="stage-progress">
          <span style={{ width: `${stageProgress * 100}%` }} />
        </div>
        <div className="stage-meta">
          <span>{doneCount} / {missions.length} missions</span>
          <span>Stage {stage} of 5</span>
        </div>
        <div className="stage-pips">
          {[1, 2, 3, 4, 5].map((n) => (
            <span key={n} className={n < stage ? 'done' : n === stage ? 'active' : ''} />
          ))}
        </div>
      </div>

      <div className="section-title">
        <span>OBJECTIVES</span>
        <button className="link-btn" onClick={() => openModal('help')}>Guide</button>
      </div>

      {missions.map((m) => {
        const isDone = completed.includes(m.id)
        const p = missionProgress(m, ctx)
        return (
          <div key={m.id} className={`mission ${isDone ? 'done' : ''}`}>
            <div className="mission-top">
              <div>
                <div className="mission-hindi">{m.title}</div>
                <div className="mission-title">{m.hindi}</div>
              </div>
              <div className={`mission-check ${isDone ? 'on' : ''}`}>
                {isDone ? <Icon name="check" size={13} /> : `${Math.round(p.ratio * 100)}%`}
              </div>
            </div>
            <p className="mission-desc">{m.desc}</p>
            <div className="mission-bar"><span style={{ width: `${p.ratio * 100}%` }} /></div>
            <div className="mission-bottom">
              <span className="mission-count">
                {formatNum(Math.floor(p.current), 1)}{m.suffix} / {formatNum(m.target)}{m.suffix}
              </span>
              <span className="mission-reward">
                {m.reward.credits ? `₹${m.reward.credits}` : ''}
                {m.reward.materials ? ` · ${m.reward.materials}m` : ''}
                {m.reward.tech ? ` · ${m.reward.tech}t` : ''}
              </span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function EventsTab() {
  const clock = useGame((s) => s.clock)
  const festival = useGame((s) => s.festival)
  const resources = useGame((s) => s.resources)
  const hostFestival = useGame((s) => s.hostFestival)
  const notify = useGame((s) => s.notify)
  const active = festival ? FESTIVAL_MAP[festival.id] : null
  const remaining = festival ? Math.max(0, festival.endsAtHours - clock.totalHours) : 0
  const activeRatio = festival ? remaining / FESTIVAL_DURATION_HOURS : 0

  return (
    <div className="events">
      {active && festival ? (
        <div className="active-festival" style={{ '--fest': active.neon } as CSSProperties}>
          <div className="active-fest-top">
            <span className="live-dot" /> LIVE FESTIVAL
            <span className="remaining">{remaining.toFixed(1)}h left</span>
          </div>
          <h3>{active.name}</h3>
          <div className="active-fest-sub">{active.hindi} · {active.subtitle}</div>
          <p>{active.desc}</p>
          <div className="fest-bar"><span style={{ width: `${Math.max(8, activeRatio * 100)}%` }} /></div>
          <div className="fest-bonus">+10 happiness · income boost while the city celebrates</div>
        </div>
      ) : (
        <div className="active-festival none">
          <div className="active-fest-top"><span className="live-dot idle" /> NO FESTIVAL ACTIVE</div>
          <p>Host a celebration to lift happiness and fill the streets with light. Festivals last {FESTIVAL_DURATION_HOURS} game hours.</p>
        </div>
      )}

      <div className="section-title"><span>HOST A CELEBRATION</span><span className="muted-small">₹ credits</span></div>
      {FESTIVALS.map((f) => {
        const canAfford = resources.credits >= f.cost
        const blocked = !!active
        return (
          <div
            key={f.id}
            className={`event-card ${blocked || !canAfford ? 'disabled' : ''}`}
            style={{ '--fest': f.neon, '--fest-glow': f.glow } as CSSProperties}
          >
            <div className="event-mark">{f.name.slice(0, 1)}</div>
            <div className="event-body">
              <div className="event-title">{f.name} <span>{f.hindi}</span></div>
              <div className="event-sub">{f.subtitle}</div>
              <p>{f.desc}</p>
              <div className="event-foot">
                <span className="event-cost"><Icon name="credits" size={12} /> {formatNum(f.cost)}</span>
                <button
                  className="btn primary tiny"
                  disabled={blocked || !canAfford}
                  onClick={() => {
                    const res = hostFestival(f.id)
                    if (!res.ok) notify('warning', 'Cannot host festival', res.reason ?? 'Try again later.')
                  }}
                >
                  {blocked ? 'Active' : canAfford ? 'Host' : 'Need credits'}
                </button>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function AlertsTab() {
  const notifications = useGame((s) => s.notifications)
  const derived = useGame((s) => s.derived)
  const clearNotifications = useGame((s) => s.clearNotifications)
  const list = [...notifications].reverse()

  return (
    <div className="alerts">
      <div className="section-title">
        <span>DISPATCHES <span className="count-pill">{notifications.length}</span></span>
        {notifications.length > 0 && (
          <button className="link-btn" onClick={clearNotifications}>Clear all</button>
        )}
      </div>
      {list.length === 0 && (
        <div className="empty-state">
          <Icon name="alerts" size={28} />
          <div>No alerts yet.</div>
          <span>Mission payouts, power warnings and festivals will appear here.</span>
        </div>
      )}
      {list.map((n) => (
        <div key={n.id} className={`alert-row kind-${n.kind}`}>
          <div className="alert-icon">
            <Icon
              name={
                n.kind === 'mission'
                  ? 'missions'
                  : n.kind === 'event'
                    ? 'events'
                    : n.kind === 'warning'
                      ? 'alerts'
                      : n.kind === 'success'
                        ? 'check'
                        : 'chat'
              }
              size={14}
            />
          </div>
          <div className="alert-body">
            <div className="alert-title">{n.title}</div>
            <div className="alert-text">{n.body}</div>
            <div className="alert-time">
              {new Date(n.time).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
        </div>
      ))}
      <div className="alert-foot">
        <div><Icon name="happy" size={13} /> Happiness {Math.round(derived.happiness)}%</div>
        <div><Icon name="jobs" size={13} /> Employment {pct(derived.employmentRate)}</div>
      </div>
    </div>
  )
}
