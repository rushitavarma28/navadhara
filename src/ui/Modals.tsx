import { useState, type ReactNode } from 'react'
import { Canvas } from '@react-three/fiber'
import { useGame } from '../game/store'
import { RESEARCH } from '../game/research'
import { AVATAR_META, STAGES } from '../game/constants'
import { missionsForStage } from '../game/missions'
import { TOPIC_LESSONS, lessonBuildings } from '../game/tutorial'
import { levelForXp, levelProgress } from '../game/progression'
import { activeIssues } from '../game/issues'
import { audio } from '../game/audio'
import { AvatarStudio } from '../three/AvatarStudio'
import { formatNum, Icon, pct, type IconName } from './common'

export function ModalLayer() {
  const modal = useGame((s) => s.modal)
  const closeModal = useGame((s) => s.closeModal)
  if (!modal) return null

  const map: Record<string, { title: string; subtitle?: string; size?: string; content: ReactNode }> = {
    settings: { title: 'System Settings', subtitle: 'Graphics, audio & city preferences', content: <SettingsModal />, size: 'md' },
    research: { title: 'Research Bureau', subtitle: 'Spend tech points to shape the city’s future', content: <ResearchModal />, size: 'lg' },
    city: { title: 'City Overview', subtitle: 'Live municipal dashboard', content: <CityModal />, size: 'lg' },
    manage: { title: 'City Overview', subtitle: 'Live municipal dashboard', content: <CityModal />, size: 'lg' },
    help: { title: 'Learning Centre', subtitle: 'Interactive tutorial, lessons and city know-how', content: <HelpModal />, size: 'lg' },
    pause: { title: 'City Paused', subtitle: 'Take a breath. The monsoon can wait.', content: <PauseModal />, size: 'sm' },
    victory: { title: 'Navadhara — The Megacity', subtitle: 'A future worth living', content: <VictoryModal />, size: 'md' },
    confirmNew: { title: 'Begin a New City?', subtitle: 'This replaces your saved metropolis', content: <ConfirmNewModal />, size: 'sm' },
    credits: { title: 'About Navadhara', subtitle: 'A future Indian city, built in your browser', content: <CreditsModal />, size: 'md' },
    avatar: { title: 'Avatar Studio', subtitle: 'Change your character — name carries through the whole city', content: <AvatarModal />, size: 'lg' },
  }
  const config = map[modal]
  if (!config) return null

  return (
    <div className="modal-layer" role="dialog" aria-modal="true">
      <div className="modal-backdrop" onClick={closeModal} />
      <div className={`modal glass ${config.size ?? 'md'}`}>
        <div className="modal-head">
          <div>
            <div className="eyebrow">NAVADHARA CITY OS</div>
            <h2>{config.title}</h2>
            {config.subtitle && <p>{config.subtitle}</p>}
          </div>
          <button className="icon-btn" onClick={closeModal} title="Close">
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="modal-body">{config.content}</div>
      </div>
    </div>
  )
}

/* ─────────────────────────────────── settings ─────────────────────────────── */

function SettingsModal() {
  const settings = useGame((s) => s.settings)
  const updateSettings = useGame((s) => s.updateSettings)
  const screen = useGame((s) => s.screen)
  const saveNow = useGame((s) => s.saveNow)
  const returnToTitle = useGame((s) => s.returnToTitle)
  const openModal = useGame((s) => s.openModal)
  const closeModal = useGame((s) => s.closeModal)
  const saveExists = useGame((s) => s.saveExists)
  const lastSavedAt = useGame((s) => s.lastSavedAt)
  const [confirmWipe, setConfirmWipe] = useState(false)

  return (
    <div className="settings">
      <div className="setting-group">
        <div className="setting-label"><Icon name="spark" size={15} /> Graphics Quality</div>
        <div className="segmented">
          {(['low', 'medium', 'high'] as const).map((g) => (
            <button
              key={g}
              className={`seg ${settings.graphics === g ? 'active' : ''}`}
              onClick={() => updateSettings({ graphics: g })}
            >
              {g}
            </button>
          ))}
        </div>
        <p className="setting-note">
          High enables richer shadows and bloom. Low is best for older laptops and mobile.
        </p>
      </div>

      <div className="setting-group">
        <div className="setting-label"><Icon name="volume" size={15} /> Music Volume <span>{Math.round(settings.musicVolume * 100)}%</span></div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={settings.musicVolume}
          onChange={(e) => updateSettings({ musicVolume: Number(e.target.value) })}
        />
        <div className="setting-label"><Icon name="volume" size={15} /> Effects Volume <span>{Math.round(settings.sfxVolume * 100)}%</span></div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={settings.sfxVolume}
          onChange={(e) => updateSettings({ sfxVolume: Number(e.target.value) })}
        />
      </div>

      <div className="setting-group">
        <button className={`toggle wide-toggle ${settings.autoWeather ? 'on' : ''}`} onClick={() => updateSettings({ autoWeather: !settings.autoWeather })}>
          <span className="toggle-dot" /> Dynamic weather & monsoon
        </button>
        <button className={`toggle wide-toggle ${settings.showGrid ? 'on' : ''}`} onClick={() => updateSettings({ showGrid: !settings.showGrid })}>
          <span className="toggle-dot" /> Show build grid
        </button>
      </div>

      <div className="setting-group">
        <div className="setting-label"><Icon name="chat" size={15} /> Citizen conversation AI <span>{settings.aiEndpoint.trim() ? 'provider on' : 'simulated'}</span></div>
        <p className="setting-note">
          By default citizens answer with Navadhara’s built-in simulation, grounded in live city stats.
          Optionally connect any OpenAI-compatible chat endpoint — replies are then generated by that
          provider from the same city facts, personality and memory. The key never leaves this browser
          except to call your endpoint.
        </p>
        <label className="field">
          <span className="field-label">Endpoint URL</span>
          <input
            className="text-input"
            value={settings.aiEndpoint}
            placeholder="https://api.openai.com/v1"
            onChange={(e) => updateSettings({ aiEndpoint: e.target.value })}
          />
        </label>
        <label className="field">
          <span className="field-label">Model</span>
          <input
            className="text-input"
            value={settings.aiModel}
            placeholder="gpt-4o-mini"
            onChange={(e) => updateSettings({ aiModel: e.target.value })}
          />
        </label>
        <label className="field">
          <span className="field-label">API key (optional)</span>
          <input
            className="text-input"
            type="password"
            value={settings.aiApiKey}
            placeholder="sk-…"
            onChange={(e) => updateSettings({ aiApiKey: e.target.value })}
          />
        </label>
        {settings.aiEndpoint.trim() && (
          <button className="link-btn" onClick={() => updateSettings({ aiEndpoint: '', aiApiKey: '' })}>
            Disconnect provider — back to simulated replies
          </button>
        )}
      </div>

      <div className="setting-group">
        <div className="setting-label"><Icon name="save" size={15} /> Save Data</div>
        <p className="setting-note">
          {saveExists
            ? `A city save exists on this device${lastSavedAt ? ` · saved ${new Date(lastSavedAt).toLocaleTimeString('en-IN')}` : ''}.`
            : 'No city save on this device yet.'}
        </p>
        {screen === 'game' && (
          <button className="btn primary wide" onClick={() => saveNow()}>
            <Icon name="save" size={15} /> Save City Now
          </button>
        )}
        <div className="setting-row">
          <button className="btn subtle" onClick={() => openModal('confirmNew')}>
            <Icon name="spark" size={14} /> New City
          </button>
          {screen === 'game' && (
            <button className="btn subtle" onClick={() => { closeModal(); returnToTitle() }}>
              <Icon name="arrow" size={14} style={{ transform: 'rotate(180deg)' }} /> Title Screen
            </button>
          )}
        </div>
        {confirmWipe ? (
          <div className="confirm-inline wide">
            <span>Delete the saved city permanently?</span>
            <button className="btn danger small" onClick={() => { useGame.getState().wipeSave(); setConfirmWipe(false); closeModal() }}>
              Delete Save
            </button>
            <button className="btn subtle small" onClick={() => setConfirmWipe(false)}>Cancel</button>
          </div>
        ) : (
          <button className="link-btn danger-link" onClick={() => setConfirmWipe(true)}>Delete saved city</button>
        )}
      </div>
    </div>
  )
}

/* ─────────────────────────────────── research ─────────────────────────────── */

const EFFECT_LABEL: Record<string, string> = {
  energyBoost: 'Energy output',
  waterBoost: 'Water output',
  incomeBoost: 'City income',
  happinessBoost: 'Happiness',
  popBoost: 'Population capacity',
  materialsBoost: 'Materials output',
  techBoost: 'Tech output',
}

function ResearchModal() {
  const tech = useGame((s) => s.resources.tech)
  const researched = useGame((s) => s.researched)
  const stage = useGame((s) => s.stage)
  const purchase = useGame((s) => s.purchaseResearch)
  const notify = useGame((s) => s.notify)

  return (
    <div className="research">
      <div className="research-top">
        <div>
          <div className="tech-balance"><Icon name="tech" size={18} /> {formatNum(tech)} <span>tech points</span></div>
          <p>Permanent upgrades. Tech is generated by tech parks, data centres, schools and research labs.</p>
        </div>
        <div className="research-count">{researched.length} / {RESEARCH.length}<span>researched</span></div>
      </div>
      <div className="research-grid">
        {RESEARCH.map((r) => {
          const done = researched.includes(r.id)
          const locked = r.stage > stage
          const affordable = tech >= r.cost
          return (
            <div key={r.id} className={`research-card ${done ? 'done' : ''} ${locked ? 'locked' : ''}`}>
              <div className="research-head">
                <div></div>
                <div className="research-name">{r.name}</div>
                <div className="research-en">{r.hindi}</div>
              </div>
              <p>{r.desc}</p>
              <div className="research-effect">
                <Icon name="spark" size={12} />
                +{r.effect === 'happinessBoost' ? r.value : `${Math.round(r.value * 100)}%`} {EFFECT_LABEL[r.effect]}
              </div>
              <div className="research-foot">
                <span className={`research-cost ${!affordable ? 'cost-bad' : ''}`}>
                  <Icon name="tech" size={12} /> {r.cost} TP
                </span>
                {done ? (
                  <span className="research-done"><Icon name="check" size={13} /> Researched</span>
                ) : locked ? (
                  <span className="research-locked"><Icon name="lock" size={12} /> Stage {r.stage}</span>
                ) : (
                  <button
                    className="btn primary tiny"
                    disabled={!affordable}
                    onClick={() => {
                      const res = purchase(r.id)
                      if (!res.ok) notify('warning', 'Cannot research', res.reason ?? '')
                    }}
                  >
                    Research
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ───────────────────────────────────── city ────────────────────────────────── */

function CityModal() {
  const derived = useGame((s) => s.derived)
  const population = useGame((s) => s.population)
  const resources = useGame((s) => s.resources)
  const stage = useGame((s) => s.stage)
  const stats = useGame((s) => s.stats)
  const completed = useGame((s) => s.completedMissions)
  const avatar = useGame((s) => s.avatar)
  const closeModal = useGame((s) => s.closeModal)
  const setPanelTab = useGame((s) => s.setPanelTab)
  const xp = useGame((s) => s.xp)
  const issueList = useGame((s) => s.issues)
  const prog = levelProgress(xp)

  const missions = missionsForStage(stage)
  const done = missions.filter((m) => completed.includes(m.id)).length
  const cats = [
    ['residential', 'Residential', derived.categoryCounts.residential, '#38d9ff'],
    ['commercial', 'Commercial', derived.categoryCounts.commercial, '#ff5fd2'],
    ['industry', 'Industry', derived.categoryCounts.industry, '#2dffb3'],
    ['transport', 'Transport', derived.categoryCounts.transport, '#ffd24d'],
    ['public', 'Public', derived.categoryCounts.public, '#8b5cff'],
    ['culture', 'Culture', derived.categoryCounts.culture, '#ff8a3d'],
  ] as const

  return (
    <div className="city-modal">
      <div className="city-hero">
        <div className="city-hero-left">
          <div className="eyebrow">CHIEF PLANNER · {avatar.name.toUpperCase()}</div>
          <h3>{STAGES[stage - 1]?.name}</h3>
          <div>{STAGES[stage - 1]?.hindi}</div>
          <p>{STAGES[stage - 1]?.desc}</p>
        </div>
        <div className="city-score">
          <div className="score-big">{Math.round(derived.happiness)}</div>
          <div className="score-label">HAPPINESS INDEX</div>
          <div className="score-bar"><span style={{ width: `${derived.happiness}%` }} /></div>
        </div>
      </div>

      <div className="metric-grid">
        <Metric icon="people" label="Population" value={`${formatNum(population)} / ${formatNum(derived.popCap)}`} sub={`${pct(population / Math.max(1, derived.popCap))} of capacity`} />
        <Metric icon="credits" label="Net income" value={`₹${formatNum(derived.netIncome)}/tick`} sub={`₹${formatNum(derived.income)} in · ₹${formatNum(derived.expenses)} out`} tone={derived.netIncome >= 0 ? 'green' : 'red'} />
        <Metric icon="jobs" label="Jobs" value={`${formatNum(derived.jobs)} / ${formatNum(derived.workforce)}`} sub={`${pct(derived.employmentRate)} employed`} />
        <Metric icon="energy" label="Power grid" value={`${derived.energyProd} / ${derived.energyUse}`} sub={`${pct(derived.energyCoverage)} coverage`} tone={derived.energyCoverage >= 0.95 ? 'green' : 'gold'} />
        <Metric icon="water" label="Water grid" value={`${derived.waterProd} / ${derived.waterUse}`} sub={`${pct(derived.waterCoverage)} coverage`} tone={derived.waterCoverage >= 0.95 ? 'green' : 'gold'} />
        <Metric icon="materials" label="Materials" value={`+${derived.materialsGen}/tick`} sub={`${formatNum(resources.materials)} stored`} />
        <Metric icon="tech" label="Research output" value={`+${derived.techGen}/tick`} sub={`${formatNum(resources.tech)} tech points`} />
        <Metric icon="city" label="Urban fabric" value={`${derived.buildingCount} buildings`} sub={`${derived.roadCount} road tiles`} />
      </div>

      <div className="city-block systems-block">
        <div className="section-title">
          <span>CITY SYSTEMS</span>
          <span className="muted-small">Planner Lv {prog.level} · {formatNum(xp)} XP · {activeIssues(issueList).length} active issues</span>
        </div>
        <div className="metric-grid compact-grid">
          <Metric icon="leaf" label="Air quality" value={`${100 - derived.pollution}/100`} sub={`${derived.pollution}% pollution · ${derived.greenCount} green spaces`} tone={derived.pollution <= 45 ? 'green' : 'gold'} />
          <Metric icon="map" label="Road connectivity" value={pct(derived.playerConnectivity)} sub={`${derived.playerUnconnectedCount} of your buildings touch no road`} tone={derived.playerConnectivity >= 0.85 ? 'green' : 'gold'} />
          <Metric icon="walk" label="Public transit" value={pct(derived.transitCoverage)} sub="metro + EV coverage" />
          <Metric icon="happy" label="Healthcare" value={pct(derived.healthCoverage)} sub="hospital coverage" />
          <Metric icon="tech" label="Education" value={pct(derived.educationCoverage)} sub="school coverage" />
          <Metric icon="city" label="Safety" value={pct(derived.safetyCoverage)} sub="police coverage" />
          <Metric icon="materials" label="Waste processing" value={pct(derived.wasteCoverage)} sub="recycling coverage" />
          <Metric icon="spark" label="Recreation" value={pct(derived.recreationCoverage)} sub="parks · culture · stadiums" />
        </div>
        <button
          className="btn subtle wide"
          onClick={() => {
            closeModal()
            setPanelTab('issues', true)
          }}
        >
          <Icon name="alerts" size={14} /> Open City Issues dashboard
        </button>
      </div>

      <div className="city-two-col">
        <div className="city-block">
          <div className="section-title"><span>DISTRICT MIX</span><span className="muted-small">buildings</span></div>
          {cats.map(([id, label, value, color]) => (
            <div key={id} className="mix-row">
              <span className="mix-dot" style={{ background: color }} />
              <span className="mix-label">{label}</span>
              <span className="mix-bar"><i style={{ width: `${Math.min(100, value * 8)}%`, background: color }} /></span>
              <b>{value}</b>
            </div>
          ))}
        </div>
        <div className="city-block">
          <div className="section-title"><span>STAGE PROGRESS</span><span className="muted-small">{done}/{missions.length}</span></div>
          <div className="city-stage-bar"><span style={{ width: `${(done / Math.max(1, missions.length)) * 100}%` }} /></div>
          <div className="record-grid">
            <Record label="Placed" value={stats.placed} />
            <Record label="Upgraded" value={stats.upgraded} />
            <Record label="Demolished" value={stats.demolished} />
            <Record label="Visits" value={stats.visits} />
            <Record label="Festivals" value={stats.festivalsHosted} />
            <Record label="Day" value={Math.floor(useGame.getState().clock.totalHours / 24) + 1} />
          </div>
          <button
            className="btn subtle wide"
            onClick={() => {
              closeModal()
              setPanelTab('missions', true)
            }}
          >
            <Icon name="missions" size={14} /> Open mission tracker
          </button>
        </div>
      </div>
    </div>
  )
}

function Metric({ icon, label, value, sub, tone }: { icon: IconName; label: string; value: string; sub: string; tone?: string }) {
  return (
    <div className={`metric ${tone ? `tone-${tone}` : ''}`}>
      <Icon name={icon} size={17} />
      <div>
        <div className="metric-label">{label}</div>
        <div className="metric-value">{value}</div>
        <div className="metric-sub">{sub}</div>
      </div>
    </div>
  )
}

function Record({ label, value }: { label: string; value: number }) {
  return (
    <div className="record">
      <b>{formatNum(value)}</b>
      <span>{label}</span>
    </div>
  )
}

/* ───────────────────────────────────── help ────────────────────────────────── */

function HelpModal() {
  const [tab, setTab] = useState<'lessons' | 'basics' | 'controls' | 'resources' | 'progress'>('lessons')
  const avatarName = useGame((s) => s.avatar.name)
  return (
    <div className="help">
      <div className="help-tabs">
        {(
          [
            ['lessons', 'Lessons'],
            ['basics', 'Basics'],
            ['controls', 'Controls'],
            ['resources', 'Resources'],
            ['progress', 'Progression'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} className={`seg ${tab === id ? 'active' : ''}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'lessons' && <LessonsTab />}
      {tab === 'basics' && (
        <div className="help-body">
          <h3>You are the Chief Planner.</h3>
          <p>
            Navadhara is a living city-builder. Place buildings on the 30×30 grid, keep citizens supplied with
            power and water, and grow through five stages into a megacity.
          </p>
          <ul>
            <li><b>Place</b> — open Build, choose a building, hover the grid and click a green preview to construct.</li>
            <li><b>Upgrade</b> — select any building to raise it to tier 3 for more output and taller architecture.</li>
            <li><b>Walk</b> — switch to Walk mode to explore as {avatarName}. Visit buildings for a small discovery bonus.</li>
            <li><b>Issues</b> — the Issues panel detects real problems (shortages, congestion, unemployment…) from live statistics and guides fixes.</li>
            <li><b>Save</b> — progress saves automatically to this browser and can be saved manually any time.</li>
          </ul>
        </div>
      )}
      {tab === 'controls' && (
        <div className="help-body">
          <h3>Controls</h3>
          <div className="control-grid">
            <kbd>Mouse drag</kbd><span>Orbit the camera in Plan mode</span>
            <kbd>Drag up (Walk)</kbd><span>Look up at the sky — sun, clouds, birds by day; stars, constellations and comets by night</span>
            <kbd>Right drag</kbd><span>Pan across the city</span>
            <kbd>Scroll</kbd><span>Zoom in / out</span>
            <kbd>W A S D</kbd><span>Walk as {avatarName} in Walk mode</span>
            <kbd>Shift</kbd><span>Run</span>
            <kbd>Space</kbd><span>Jump</span>
            <kbd>E</kbd><span>Visit the nearest building</span>
            <kbd>R</kbd><span>Rotate the building preview</span>
            <kbd>Esc</kbd><span>Cancel placement · close dialogs</span>
            <kbd>B</kbd><span>Toggle the Build menu</span>
            <kbd>M</kbd><span>Toggle the mission panel</span>
          </div>
          <p className="help-note">On touch devices, drag with one finger to orbit and pinch to zoom. Walk mode uses the on-screen mode button.</p>
        </div>
      )}
      {tab === 'resources' && (
        <div className="help-body">
          <h3>City resources</h3>
          <div className="resource-guide">
            <div><Icon name="credits" size={16} /><b>Credits (₹)</b><span>Earned from income and mission rewards. Spent on construction and upgrades.</span></div>
            <div><Icon name="materials" size={16} /><b>Materials</b><span>Made by manufacturing and recycled from demolition. Needed for every build.</span></div>
            <div><Icon name="tech" size={16} /><b>Tech points</b><span>Generated by tech parks, data centres and schools. Spent on permanent research.</span></div>
            <div><Icon name="energy" size={16} /><b>Power</b><span>Solar, fusion and water plants generate. Homes and commerce consume. Blackouts cut population and happiness.</span></div>
            <div><Icon name="water" size={16} /><b>Water</b><span>Jal Shakti plants harvest the monsoon. Every resident and business needs water.</span></div>
            <div><Icon name="happy" size={16} /><b>Happiness</b><span>Grows with parks, culture, jobs and festivals. Falls with shortages, unemployment and congestion.</span></div>
          </div>
        </div>
      )}
      {tab === 'progress' && (
        <div className="help-body">
          <h3>Five stages to a megacity</h3>
          <div className="stage-list">
            {STAGES.map((s) => (
              <div key={s.n} className="stage-list-row">
                <span className="stage-list-num">{s.n}</span>
                <div>
                  <b>{s.name} · {s.hindi}</b>
                  <p>{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="help-note">Completing every mission in a stage automatically unlocks the next. Rewards include credits, materials, tech and new building types.</p>
        </div>
      )}
    </div>
  )
}

/* ─────────────────────────────── learning centre ───────────────────────────── */

function LessonsTab() {
  const [topicId, setTopicId] = useState('residential')
  const replayTutorial = useGame((s) => s.replayTutorial)
  const tutorialStatus = useGame((s) => s.tutorialStatus)
  const startBuild = useGame((s) => s.startBuild)
  const stage = useGame((s) => s.stage)
  const xp = useGame((s) => s.xp)
  const level = levelForXp(xp)
  const closeModal = useGame((s) => s.closeModal)
  const topic = TOPIC_LESSONS.find((t) => t.id === topicId) ?? TOPIC_LESSONS[0]
  const buildings = lessonBuildings(topic.buildingIds)

  const statLine = (stats: Record<string, number | undefined>) =>
    Object.entries(stats)
      .filter(([, v]) => typeof v === 'number' && v !== 0)
      .map(([k, v]) => `${k} ${v! > 0 ? '+' : ''}${v}`)
      .join(' · ')

  return (
    <div className="lessons">
      <div className="lessons-hero">
        <div>
          <h3>Learn by building, planner.</h3>
          <p>
            Every lesson below uses the real buildings, costs and coverage rules of your city.
            {tutorialStatus !== 'active'
              ? ' The interactive guide is available whenever you want a refresher.'
              : ' The interactive guide is running in the corner — follow it step by step.'}
          </p>
        </div>
        <button className="btn primary" onClick={replayTutorial}>
          <Icon name="play" size={15} /> Replay interactive tutorial
        </button>
      </div>

      <div className="lesson-topics">
        {TOPIC_LESSONS.map((t) => (
          <button
            key={t.id}
            className={`lesson-topic ${t.id === topicId ? 'active' : ''}`}
            onClick={() => setTopicId(t.id)}
          >
            <b>{t.title}</b>
            <span>{t.hindi}</span>
          </button>
        ))}
      </div>

      <div className="lesson-detail">
        <h3>{topic.title} <span className="lesson-hindi">{topic.hindi}</span></h3>
        <div className="lesson-cols">
          <div><b>What it is</b><p>{topic.what}</p></div>
          <div><b>Why the city needs it</b><p>{topic.why}</p></div>
          <div><b>Where to place it</b><p>{topic.place}</p></div>
          <div><b>If poorly placed</b><p>{topic.poor}</p></div>
        </div>
        <div className="lesson-road">
          {topic.needsRoad
            ? 'Road connectivity: buildings here work best touching a road tile.'
            : 'Road connectivity: green and road tiles themselves — no road contact needed.'}
        </div>
        <div className="lesson-buildings">
          {buildings.map((d) => {
            const locked = d.stage > stage || (d.unlockLevel !== undefined && level < d.unlockLevel)
            return (
              <div key={d.id} className={`lesson-building ${locked ? 'locked' : ''}`}>
                <div className="lesson-building-head">
                  <b>{d.name}</b>
                  <span>{d.hindi}</span>
                </div>
                <p>{d.desc}</p>
                <div className="lesson-building-meta">
                  <span><Icon name="credits" size={11} /> {formatNum(d.costCredits)}</span>
                  <span><Icon name="materials" size={11} /> {formatNum(d.costMaterials)}</span>
                  <span>{d.footprint[0]}×{d.footprint[1]}</span>
                  <span>Stage {d.stage}{d.unlockLevel ? ` · Lv ${d.unlockLevel}` : ''}</span>
                </div>
                {statLine(d.stats as Record<string, number | undefined>) && (
                  <div className="lesson-building-stats">{statLine(d.stats as Record<string, number | undefined>)}</div>
                )}
                <button
                  className="btn subtle tiny"
                  disabled={locked}
                  onClick={() => {
                    closeModal()
                    startBuild(d.id)
                  }}
                >
                  {locked ? <><Icon name="lock" size={11} /> Locked</> : <><Icon name="build" size={11} /> Build this</>}
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

/* ─────────────────────────────────── avatar studio ───────────────────────────── */

function AvatarModal() {
  const avatar = useGame((s) => s.avatar)
  const setAvatar = useGame((s) => s.setAvatar)
  const closeModal = useGame((s) => s.closeModal)
  const saveNow = useGame((s) => s.saveNow)

  const pick = (fn: () => void) => {
    audio.play('click')
    fn()
  }

  const surprise = () => {
    const random = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]
    const hair = random(AVATAR_META.hairstyles)
    const outfit = random(AVATAR_META.outfits)
    pick(() =>
      setAvatar({
        hairstyle: hair.id as typeof avatar.hairstyle,
        hairColor: random(AVATAR_META.hairColors).id,
        outfit: outfit.id as typeof avatar.outfit,
        outfitColor: random(AVATAR_META.outfitColors).id,
        skinTone: Math.floor(Math.random() * AVATAR_META.skinTones.length),
        accessories: {
          glasses: Math.random() < 0.4,
          earrings: Math.random() < 0.65,
          wrist: Math.random() < 0.6,
        },
      }),
    )
  }

  const finish = () => {
    if (!avatar.name.trim()) setAvatar({ name: 'Chief Planner' })
    saveNow(true)
    audio.play('click')
    closeModal()
  }

  return (
    <div className="avatar-modal">
      <div className="avatar-controls">
        <div className="avatar-controls-head">
          <span className="avatar-controls-title">Appearance</span>
          <button className="icon-btn" onClick={surprise} title="Surprise me">
            <Icon name="spark" size={17} />
          </button>
        </div>

        <label className="field">
          <span className="field-label">Your name</span>
          <input
            className="text-input"
            value={avatar.name}
            maxLength={18}
            onChange={(e) => setAvatar({ name: e.target.value })}
            placeholder="Your name"
          />
        </label>

        <div className="field">
          <span className="field-label">Hairstyle</span>
          <div className="option-grid">
            {AVATAR_META.hairstyles.map((h) => (
              <button
                key={h.id}
                className={`option-card ${avatar.hairstyle === h.id ? 'selected' : ''}`}
                onClick={() => pick(() => setAvatar({ hairstyle: h.id as typeof avatar.hairstyle }))}
              >
                <span>{h.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="field-label">Hair Colour</span>
          <div className="swatch-row">
            {AVATAR_META.hairColors.map((c) => (
              <button
                key={c.id}
                className={`swatch ${avatar.hairColor === c.id ? 'selected' : ''}`}
                style={{ background: c.id }}
                title={c.label}
                onClick={() => pick(() => setAvatar({ hairColor: c.id }))}
              />
            ))}
          </div>
        </div>

        <div className="field">
          <span className="field-label">Outfit</span>
          <div className="option-grid">
            {AVATAR_META.outfits.map((o) => (
              <button
                key={o.id}
                className={`option-card ${avatar.outfit === o.id ? 'selected' : ''}`}
                onClick={() => pick(() => setAvatar({ outfit: o.id as typeof avatar.outfit }))}
              >
                <span>{o.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="field-label">Outfit Colour</span>
          <div className="swatch-row">
            {AVATAR_META.outfitColors.map((c) => (
              <button
                key={c.id}
                className={`swatch ${avatar.outfitColor === c.id ? 'selected' : ''}`}
                style={{ background: c.id }}
                title={c.label}
                onClick={() => pick(() => setAvatar({ outfitColor: c.id }))}
              />
            ))}
          </div>
        </div>

        <div className="field">
          <span className="field-label">Skin Tone</span>
          <div className="swatch-row">
            {AVATAR_META.skinTones.map((c, i) => (
              <button
                key={c}
                className={`swatch ${avatar.skinTone === i ? 'selected' : ''}`}
                style={{ background: c }}
                title={`Tone ${i + 1}`}
                onClick={() => pick(() => setAvatar({ skinTone: i }))}
              />
            ))}
          </div>
        </div>

        <div className="field">
          <span className="field-label">Accessories</span>
          <div className="toggle-row">
            {(
              [
                ['glasses', 'Smart Glasses'],
                ['earrings', 'Jhumka Earrings'],
                ['wrist', 'Neon Wristband'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                className={`toggle ${avatar.accessories[key] ? 'on' : ''}`}
                onClick={() => pick(() => setAvatar({ accessories: { ...avatar.accessories, [key]: !avatar.accessories[key] } }))}
              >
                <span className="toggle-dot" />
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="avatar-preview-col">
        <div className="avatar-preview">
          <Canvas camera={{ position: [0, 1.45, 4.4], fov: 34 }} dpr={[1, 1.75]} gl={{ antialias: true, powerPreference: 'high-performance' }}>
            <AvatarStudio />
          </Canvas>
        </div>
        <div className="avatar-preview-hint">Drag the model to rotate · scroll to zoom</div>
        <button className="btn primary wide" onClick={finish}>
          <Icon name="check" size={15} /> Done — Save Appearance
        </button>
        <p className="avatar-preview-note">
          Changes apply instantly — your character in Walk mode and on the title screen updates too, and your new name is used across the whole city.
        </p>
      </div>
    </div>
  )
}

/* ──────────────────────────────────── pause ────────────────────────────────── */

function PauseModal() {
  const closeModal = useGame((s) => s.closeModal)
  const saveNow = useGame((s) => s.saveNow)
  const openModal = useGame((s) => s.openModal)
  const returnToTitle = useGame((s) => s.returnToTitle)
  const screen = useGame((s) => s.screen)

  return (
    <div className="pause-menu">
      <p className="pause-copy">Your city is paused while this menu is open. Progress is saved to this browser.</p>
      <button className="btn primary wide" onClick={closeModal}>
        <Icon name="play" size={16} /> Resume City
      </button>
      <button className="btn subtle wide" onClick={() => { saveNow(); }}>
        <Icon name="save" size={16} /> Save Progress
      </button>
      <div className="pause-row">
        <button className="btn subtle" onClick={() => openModal('settings')}>
          <Icon name="settings" size={15} /> Settings
        </button>
        <button className="btn subtle" onClick={() => openModal('help')}>
          <Icon name="help" size={15} /> Learning Centre
        </button>
      </div>
      <button className="btn subtle wide" onClick={() => openModal('city')}>
        <Icon name="city" size={15} /> City Overview
      </button>
      <button className="btn subtle wide" onClick={() => openModal('research')}>
        <Icon name="research" size={15} /> Research Bureau
      </button>
      {screen === 'game' && (
        <button className="btn danger wide" onClick={returnToTitle}>
          <Icon name="arrow" size={15} style={{ transform: 'rotate(180deg)' }} /> Save & Return to Title
        </button>
      )}
    </div>
  )
}

/* ─────────────────────────────────── victory ───────────────────────────────── */

function VictoryModal() {
  const population = useGame((s) => s.population)
  const derived = useGame((s) => s.derived)
  const stats = useGame((s) => s.stats)
  const avatar = useGame((s) => s.avatar)
  const dismissVictory = useGame((s) => s.dismissVictory)
  const returnToTitle = useGame((s) => s.returnToTitle)

  return (
    <div className="victory">
      <div className="victory-glyph"><Icon name="star" size={38} /></div>
      <div className="eyebrow">FIVE STAGES COMPLETE</div>
      <h3>You built a megacity.</h3>
      <p>
        {avatar.name}, your Navadhara holds {formatNum(population)} citizens at {Math.round(derived.happiness)}% happiness.
        The skyline is yours — and there is always more to build.
      </p>
      <div className="victory-stats">
        <Record label="Buildings placed" value={stats.placed} />
        <Record label="Upgrades" value={stats.upgraded} />
        <Record label="Festivals hosted" value={stats.festivalsHosted} />
        <Record label="Buildings visited" value={stats.visits} />
      </div>
      <button className="btn primary wide" onClick={dismissVictory}>
        <Icon name="spark" size={16} /> Keep Building
      </button>
      <button className="btn subtle wide" onClick={returnToTitle}>
        Return to Title
      </button>
    </div>
  )
}

/* ────────────────────────────────── confirm new ────────────────────────────── */

function ConfirmNewModal() {
  const startNewGame = useGame((s) => s.startNewGame)
  const closeModal = useGame((s) => s.closeModal)
  return (
    <div className="confirm-new">
      <p>
        Starting a new city will replace your current saved metropolis once you finish the new avatar.
        This cannot be undone.
      </p>
      <button className="btn primary wide" onClick={startNewGame}>
        <Icon name="spark" size={16} /> Begin New City
      </button>
      <button className="btn subtle wide" onClick={closeModal}>Keep My City</button>
    </div>
  )
}

/* ─────────────────────────────────── credits ───────────────────────────────── */

function CreditsModal() {
  const closeModal = useGame((s) => s.closeModal)
  return (
    <div className="credits">
      <h3>NAVADHARA</h3>
      <p>
        A browser-based 3D city-builder set in a future Indian metropolis. Every building, sign,
        skyline silhouette and music phrase is generated in code — no external models or audio files.
      </p>
      <div className="credit-grid">
        <div><b>Engine</b><span>React · TypeScript · Three.js · React Three Fiber</span></div>
        <div><b>State</b><span>Zustand · LocalStorage persistence</span></div>
        <div><b>Art</b><span>Procedural geometry, canvas signage & Devanagari type</span></div>
        <div><b>Audio</b><span>Original Web Audio synthesis — pads, plucks, bells, rain</span></div>
        <div><b>World</b><span>30×30 district grid · 32 building types · 5 stages</span></div>
        <div><b>Setting</b><span>India, 2099 · monsoon, neon and civic optimism</span></div>
      </div>
      <p className="credits-note">
        This is a self-contained demo build. Saves live only in this browser. Built with affection for
        Indian streets, chai breaks and impossible skylines.
      </p>
      <button className="btn primary wide" onClick={closeModal}>Return to the City</button>
    </div>
  )
}
