import { useMemo, type CSSProperties } from 'react'
import { useGame, type PanelTab } from '../game/store'
import { missionsForStage, missionProgress } from '../game/missions'
import { FESTIVAL_MAP, HOSTABLE_FESTIVALS, TRADITION_ORDER, festivalDuration } from '../game/festivals'
import { festivalDateForYear, formatCalendarDate, gameDate, upcomingFestivals } from '../game/calendar'
import { STAGES } from '../game/constants'
import { UNLOCKS, levelForXp, levelProgress, unlockTitle } from '../game/progression'
import { citizenMood, moodLabel } from '../game/npc'
import { activeIssues, criticalIssueCount } from '../game/issues'
import type { MissionContext } from '../game/types'
import { Icon, formatNum, pct, type IconName } from './common'

const TABS: { id: PanelTab; label: string; icon: IconName }[] = [
  { id: 'missions', label: 'Objectives', icon: 'missions' },
  { id: 'issues', label: 'Issues', icon: 'alerts' },
  { id: 'events', label: 'Events', icon: 'events' },
  { id: 'citizens', label: 'Citizens', icon: 'chat' },
  { id: 'rewards', label: 'Rewards', icon: 'star' },
  { id: 'timeline', label: 'Timeline', icon: 'clock' },
  { id: 'alerts', label: 'Alerts', icon: 'bell' },
]

export function RightPanel() {
  const open = useGame((s) => s.rightPanelOpen)
  const tab = useGame((s) => s.panelTab)
  const setPanelTab = useGame((s) => s.setPanelTab)
  const setRightPanelOpen = useGame((s) => s.setRightPanelOpen)
  const crit = useGame((s) => criticalIssueCount(s.issues))
  const act = useGame((s) => activeIssues(s.issues).length)
  if (!open) return null

  return (
    <aside className="right-panel glass">
      <div className="rp-head">
        <div className="rp-tabs">
          {TABS.map((t) => (
            <button
              key={t.id}
              className={`rp-tab ${tab === t.id ? 'active' : ''}`}
              onClick={() => setPanelTab(t.id)}
              title={t.label}
            >
              <Icon name={t.icon} size={14} />
              <span>{t.label}</span>
              {t.id === 'issues' && act > 0 && (
                <span className={`tab-badge ${crit > 0 ? 'crit' : ''}`}>{act}</span>
              )}
            </button>
          ))}
        </div>
        <button className="icon-btn" onClick={() => setRightPanelOpen(false)} title="Collapse panel">
          <Icon name="close" size={16} />
        </button>
      </div>
      <div className="rp-body">
        {tab === 'missions' && <MissionsTab />}
        {tab === 'issues' && <IssuesTab />}
        {tab === 'events' && <EventsTab />}
        {tab === 'citizens' && <CitizensTab />}
        {tab === 'rewards' && <RewardsTab />}
        {tab === 'timeline' && <TimelineTab />}
        {tab === 'alerts' && <AlertsTab />}
      </div>
    </aside>
  )
}

export function useMissionContext() {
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
          <span>{doneCount} / {missions.length} objectives</span>
          <span>Stage {stage} of 5</span>
        </div>
        <div className="stage-pips">
          {[1, 2, 3, 4, 5].map((n) => (
            <span key={n} className={n < stage ? 'done' : n === stage ? 'active' : ''} />
          ))}
        </div>
        {stage === 1 && doneCount < missions.length && (
          <p className="stage-next">
            Complete every Stage 1 objective to light the{' '}
            <b>Founder’s Festival</b> — marigold torans, lanterns and a city-wide
            celebration, with a tourism payout when it concludes.
          </p>
        )}
      </div>

      <div className="section-title">
        <span>OBJECTIVES</span>
        <button className="link-btn" onClick={() => openModal('help')}>Learning Centre</button>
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
            {m.kind === 'population' && !isDone && ctx.derived.popCap < m.target && (
              <div className="mission-hint">
                <Icon name="alerts" size={12} /> Housing capacity is {formatNum(ctx.derived.popCap)} — this goal needs {formatNum(m.target)}.
                Build or upgrade residential buildings (each Aavaas +30, Sky Residences +120) to raise capacity.
              </div>
            )}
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

function IssuesTab() {
  const issues = useGame((s) => s.issues)
  const investigate = useGame((s) => s.investigateIssue)
  const planFix = useGame((s) => s.planIssueFix)
  const active = [...issues.filter((i) => i.status !== 'resolved')].sort(
    (a, b) => b.detectedAtHours - a.detectedAtHours,
  )
  const resolved = [...issues.filter((i) => i.status === 'resolved')]
    .sort((a, b) => (b.resolvedAtHours ?? 0) - (a.resolvedAtHours ?? 0))
    .slice(0, 5)
  const crit = criticalIssueCount(issues)

  return (
    <div className="issues-tab">
      <div className="section-title">
        <span>CITY ISSUES <span className="count-pill">{active.length}</span></span>
        {crit > 0 && <span className="crit-pill">{crit} critical</span>}
      </div>
      <p className="tab-intro">
        Issues are detected from live city statistics and resolve automatically when the
        underlying condition is genuinely fixed.
      </p>
      {active.length === 0 && (
        <div className="empty-state">
          <Icon name="check" size={28} />
          <div>All quiet in Navadhara.</div>
          <span>No active issues. Growth will surface new ones — that is the job.</span>
        </div>
      )}
      {active.map((iss) => {
        const ratio = iss.target > 0 ? Math.min(1, iss.metric / iss.target) : 1
        return (
          <div key={iss.id} className={`issue-card sev-${iss.severity} ${iss.status === 'investigating' ? 'investigating' : ''}`}>
            <div className="issue-top">
              <span className="issue-sev">{iss.severity.toUpperCase()}</span>
              <span className="issue-area">{iss.area}</span>
              <span className="issue-cat">{iss.category}</span>
            </div>
            <h4>{iss.title}</h4>
            <p className="issue-desc">{iss.desc}</p>
            <div className="issue-row"><b>Cause</b><span>{iss.cause}</span></div>
            <div className="issue-row"><b>Suggested fix</b><span>{iss.suggestions.join(' · ')}</span></div>
            <div className="issue-row"><b>If ignored</b><span>{iss.consequences}</span></div>
            <div className="issue-bar"><span style={{ width: `${ratio * 100}%` }} /></div>
            <div className="issue-meta">
              <span>{iss.metricLabel}: {formatNum(iss.metric)} / {formatNum(iss.target)}</span>
              <span>Reward {iss.xpReward} XP · ₹{iss.creditReward}</span>
            </div>
            <div className="issue-actions">
              <button className="btn primary tiny" onClick={() => planFix(iss.id)}>
                <Icon name="build" size={12} /> Plan a fix
              </button>
              <button className="btn subtle tiny" onClick={() => investigate(iss.id)} disabled={iss.status === 'investigating'}>
                <Icon name="search" size={12} /> {iss.status === 'investigating' ? 'Investigating…' : 'Investigate'}
              </button>
            </div>
          </div>
        )
      })}
      {resolved.length > 0 && (
        <>
          <div className="section-title"><span>RECENTLY RESOLVED</span></div>
          {resolved.map((iss) => (
            <div key={iss.id} className="issue-resolved">
              <Icon name="check" size={13} />
              <div>
                <b>{iss.title}</b>
                <span>{iss.area} · kept the city honest · Day {Math.floor((iss.resolvedAtHours ?? 0) / 24) + 1}</span>
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  )
}

function EventsTab() {
  const clock = useGame((s) => s.clock)
  const festival = useGame((s) => s.festival)
  const resources = useGame((s) => s.resources)
  const xp = useGame((s) => s.xp)
  const hostFestival = useGame((s) => s.hostFestival)
  const notify = useGame((s) => s.notify)
  const level = levelForXp(xp)
  const active = festival ? FESTIVAL_MAP[festival.id] : null
  const remaining = festival ? Math.max(0, festival.endsAtHours - clock.totalHours) : 0
  const activeRatio = festival ? remaining / festivalDuration(festival.id) : 0
  const founders = FESTIVAL_MAP['founders']
  const upcoming = upcomingFestivals(clock.totalHours, 6)
  const today = gameDate(clock.totalHours)

  const hostBtn = (f: (typeof HOSTABLE_FESTIVALS)[number], small = false) => {
    const levelLocked = !!f.unlockLevel && level < f.unlockLevel
    const canAfford = resources.credits >= f.cost
    const blocked = !!active || levelLocked
    return (
      <button
        className={`btn primary ${small ? 'tiny' : 'tiny'}`}
        disabled={blocked || !canAfford}
        onClick={() => {
          const res = hostFestival(f.id)
          if (!res.ok) notify('warning', 'Cannot host festival', res.reason ?? 'Try again later.')
        }}
      >
        {active ? 'Active' : levelLocked ? `Level ${f.unlockLevel}` : canAfford ? 'Host now' : 'Need credits'}
      </button>
    )
  }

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
          <div className="fest-bonus">
            +{active.happinessBonus ?? 10} happiness · +{Math.round(((active.commerceBoost ?? 0) + 0.1) * 100)}% income · calmer streets
            · ₹{active.completionCredits ?? 300} tourism payout when it concludes
          </div>
        </div>
      ) : (
        <div className="active-festival none">
          <div className="active-fest-top"><span className="live-dot idle" /> NO FESTIVAL ACTIVE</div>
          <p>Host a celebration — or wait for the calendar: observances arrive on their dates and take over the streets on their own.</p>
        </div>
      )}

      <div className="section-title">
        <span>CALENDAR · {formatCalendarDate(today)}</span>
        <span className="muted-small">auto-celebrated on the day</span>
      </div>
      <div className="calendar-list">
        {upcoming.map((u) => (
          <div key={`${u.def.id}-${u.date.year}`} className={`cal-row ${u.daysUntil === 0 ? 'today' : ''}`}>
            <span className="cal-date">
              <b>{u.date.day}</b>
              <span>{formatCalendarDate(u.date).split(' ')[1]}</span>
            </span>
            <div className="cal-body">
              <b>{u.def.name}{u.approx ? ' *' : ''}</b>
              <span>{u.def.tradition} · {u.daysUntil === 0 ? 'today' : u.daysUntil === 1 ? 'tomorrow' : `in ${u.daysUntil} days`}</span>
            </div>
            {hostBtn(u.def, true)}
          </div>
        ))}
      </div>
      <p className="tab-intro">* Lunar observance dates are approximate and moon-sighting dependent; the table is updated yearly in code.</p>

      <div className={`event-card founders-card ${active?.id === 'founders' ? '' : 'disabled'}`} style={{ '--fest': founders.neon, '--fest-glow': founders.glow } as CSSProperties}>
        <div className="event-mark">★</div>
        <div className="event-body">
          <div className="event-title">{founders.name} <span>{founders.hindi}</span></div>
          <div className="event-sub">{founders.subtitle}</div>
          <p>{founders.desc}</p>
          <div className="event-foot">
            <span className="event-cost">Milestone celebration</span>
            <span className="muted-small">Complete all Stage 1 objectives</span>
          </div>
        </div>
      </div>

      {TRADITION_ORDER.map((tradition) => {
        const defs = HOSTABLE_FESTIVALS.filter((f) => (f.tradition ?? 'Civic') === tradition)
        if (!defs.length) return null
        return (
          <div key={tradition}>
            <div className="section-title"><span>{tradition.toUpperCase()} CELEBRATIONS</span><span className="muted-small">₹ credits</span></div>
            {defs.map((f) => {
              const levelLocked = !!f.unlockLevel && level < f.unlockLevel
              const canAfford = resources.credits >= f.cost
              const dateInfo = f.calendar ? festivalDateForYear(f, gameDate(clock.totalHours).year) : null
              return (
                <div
                  key={f.id}
                  className={`event-card ${active || levelLocked || !canAfford ? 'disabled' : ''}`}
                  style={{ '--fest': f.neon, '--fest-glow': f.glow } as CSSProperties}
                >
                  <div className="event-mark">{f.name.slice(0, 1)}</div>
                  <div className="event-body">
                    <div className="event-title">{f.name} <span>{f.hindi}</span></div>
                    <div className="event-sub">
                      {f.subtitle}
                      {dateInfo ? ` · ${formatCalendarDate({ year: gameDate(clock.totalHours).year, month: dateInfo.month, day: dateInfo.day })}${dateInfo.approx ? ' *' : ''}` : ''}
                    </div>
                    <p>{f.desc}</p>
                    <div className="event-foot">
                      <span className="event-cost"><Icon name="credits" size={12} /> {formatNum(f.cost)}</span>
                      {hostBtn(f)}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

function CitizensTab() {
  const feedback = useGame((s) => s.feedback)
  const citizens = useGame((s) => s.citizens)
  const requests = useGame((s) => s.citizenRequests)
  const activities = useGame((s) => s.citizenActivities)
  const derived = useGame((s) => s.derived)
  const cameraMode = useGame((s) => s.cameraMode)
  const setCameraMode = useGame((s) => s.setCameraMode)
  const openConversation = useGame((s) => s.openConversation)
  const respondToRequest = useGame((s) => s.respondToRequest)
  const setPanelTab = useGame((s) => s.setPanelTab)
  const openRequests = requests.filter((r) => ['offered', 'accepted', 'saved'].includes(r.status))
  const doneRequests = requests.filter((r) => r.status === 'fulfilled' || r.status === 'acknowledged')
  return (
    <div className="citizens-tab">
      <div className="section-title"><span>PEOPLE OF NAVADHARA <span className="count-pill">{citizens.length}</span></span></div>
      <p className="tab-intro">
        Citizens live by daily routines between home, work, parks and the bazaar. Switch to{' '}
        <b>Walk</b> mode, walk up to someone and press <kbd>E</kbd> to talk — type your own
        questions; they answer from the live city and remember what you discussed.
      </p>
      {openRequests.length > 0 && (
        <>
          <div className="section-title"><span>OPEN SUGGESTIONS</span></div>
          {openRequests.map((r) => (
            <div key={r.id} className="feedback-card sent-request">
              <div className="feedback-head">
                <span className="feedback-avatar">{r.citizenName.slice(0, 1)}</span>
                <div><b>{r.title}</b><span>{r.citizenName} · {r.status} · Day {r.createdDay}</span></div>
              </div>
              <p>{r.body}</p>
              <div className="issue-actions" style={{ marginTop: 8 }}>
                {r.status !== 'accepted' && <button className="btn primary tiny" onClick={() => respondToRequest(r.id, 'accept')}>Accept</button>}
                {r.status !== 'saved' && <button className="btn subtle tiny" onClick={() => respondToRequest(r.id, 'save')}>Save for later</button>}
                <button className="btn subtle tiny" onClick={() => respondToRequest(r.id, 'dismiss')}>Dismiss</button>
              </div>
            </div>
          ))}
        </>
      )}
      <div className="section-title"><span>CITIZENS</span></div>
      {citizens.map((c) => {
        const mood = citizenMood(c, derived)
        return (
          <div key={c.id} className="citizen-card">
            <span className="feedback-avatar" style={{ background: `linear-gradient(150deg, ${c.appearance.outfitColor}66, rgba(139,92,255,0.35))` }}>{c.name.slice(0, 1)}</span>
            <div className="citizen-card-body">
              <div className="citizen-card-top"><b>{c.name}</b><span className={`mood-chip mood-${mood}`}>{moodLabel(mood)}</span></div>
              <div className="citizen-card-sub">{c.occupation} · {c.ageLabel} · {c.neighbourhood}</div>
              <div className="citizen-card-sub dim">{activities[c.id] ?? 'out and about'} · rel {Math.round(c.relationship)} · talked ×{c.conversations}</div>
              {c.topicsDiscussed.length > 0 && (
                <div className="citizen-card-topics">{c.topicsDiscussed.slice(-3).map((t) => <span key={t} className="memory-chip">{t}</span>)}</div>
              )}
            </div>
            <button
              className="btn primary tiny"
              onClick={() => {
                if (cameraMode !== 'avatar') setCameraMode('avatar')
                setPanelTab('citizens', false)
                openConversation(c.id)
              }}
              title={cameraMode === 'avatar' ? 'Talk now' : 'Switch to Walk mode and talk'}
            >
              <Icon name="chat" size={12} /> Talk
            </button>
          </div>
        )
      })}
      {doneRequests.length > 0 && (
        <p className="tab-intro">Fulfilled suggestions: {doneRequests.map((r) => r.title).join(' · ')}</p>
      )}
      <div className="section-title"><span>CITIZEN VOICES <span className="count-pill">{feedback.length}</span></span></div>
      {feedback.length === 0 && (
        <div className="empty-state">
          <Icon name="chat" size={28} />
          <div>The mohalla is quiet… for now.</div>
          <span>Feedback will arrive as the city grows and conditions change.</span>
        </div>
      )}
      {feedback.map((f) => (
        <div key={f.id} className={`feedback-card sent-${f.sentiment}`}>
          <div className="feedback-head">
            <span className="feedback-avatar">{f.who.slice(0, 1)}</span>
            <div>
              <b>{f.who}</b>
              <span>{f.role} · Day {f.day}</span>
            </div>
            <span className="feedback-sent">
              <Icon name={f.sentiment === 'positive' ? 'happy' : f.sentiment === 'request' ? 'chat' : 'alerts'} size={13} />
            </span>
          </div>
          <p>“{f.text}”</p>
        </div>
      ))}
    </div>
  )
}

function RewardsTab() {
  const xp = useGame((s) => s.xp)
  const stage = useGame((s) => s.stage)
  const stats = useGame((s) => s.stats)
  const pop = useGame((s) => s.population)
  const derived = useGame((s) => s.derived)
  const prog = levelProgress(xp)
  const level = prog.level
  return (
    <div className="rewards-tab">
      <div className="stage-card">
        <div className="stage-line">
          <span className="stage-num">Planner Lv {level}</span>
          <span className="stage-title">{formatNum(xp)} XP</span>
        </div>
        <p>{prog.into} / {prog.needed} XP to level {level + 1}. Earn XP from objectives, resolving issues, building and hosting festivals.</p>
        <div className="stage-progress"><span style={{ width: `${prog.ratio * 100}%` }} /></div>
        <div className="stage-meta">
          <span>{stats.festivalsHosted} festivals</span>
          <span>{stats.issuesResolved} issues resolved</span>
          <span>{formatNum(pop)} citizens</span>
          <span>{Math.round(derived.happiness)}% happy</span>
        </div>
      </div>

      <div className="section-title"><span>UNLOCKS</span><span className="muted-small">level · stage</span></div>
      {UNLOCKS.map((u) => {
        const unlocked = level >= u.level && (!u.stage || stage >= u.stage)
        const ready = level >= u.level
        return (
          <div key={u.id} className={`unlock-row ${unlocked ? 'on' : ''}`}>
            <span className="unlock-icon">{unlocked ? <Icon name="check" size={14} /> : <Icon name="lock" size={14} />}</span>
            <div>
              <b>{unlockTitle(u)}</b>
              <span>{u.hindi} — {u.desc}</span>
            </div>
            <span className="unlock-req">
              {unlocked ? 'Unlocked' : ready ? `Stage ${u.stage}` : `Lv ${u.level}`}
            </span>
          </div>
        )
      })}
      <p className="tab-intro">
        Stages also unlock buildings (see the Build menu) and the Research Bureau opens permanent
        upgrades for tech points.
      </p>
    </div>
  )
}

function TimelineTab() {
  const timeline = useGame((s) => s.timeline)
  const list = [...timeline].reverse()
  return (
    <div className="timeline-tab">
      <div className="section-title"><span>CITY DEVELOPMENT TIMELINE</span></div>
      <p className="tab-intro">Every milestone below happened in your simulation, in order.</p>
      {list.length === 0 && (
        <div className="empty-state">
          <Icon name="clock" size={28} />
          <div>History is unwritten.</div>
          <span>Place your first building to begin the chronicle.</span>
        </div>
      )}
      <div className="timeline-list">
        {list.map((ev) => (
          <div key={ev.id} className="timeline-item">
            <span className="timeline-dot" />
            <div>
              <div className="timeline-top"><b>{ev.title}</b><span>Day {ev.day}</span></div>
              <p>{ev.body}</p>
            </div>
          </div>
        ))}
      </div>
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
          <span>Mission payouts, events and festivals will appear here.</span>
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
