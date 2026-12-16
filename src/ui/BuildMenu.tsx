import type { CSSProperties } from 'react'
import { useGame } from '../game/store'
import { BUILDING_LIST, CATEGORY_ORDER, getBuildingDef } from '../game/catalog'
import { CATEGORY_META, STAGES } from '../game/constants'
import { CATEGORY_GUIDES } from '../game/tutorial'
import { levelForXp } from '../game/progression'
import type { BuildingCategory } from '../game/types'
import { Icon, formatNum } from './common'

export function BuildMenu() {
  const open = useGame((s) => s.buildOpen)
  const category = useGame((s) => s.buildCategory)
  const stage = useGame((s) => s.stage)
  const resources = useGame((s) => s.resources)
  const selectedTypeId = useGame((s) => s.selectedTypeId)
  const rotation = useGame((s) => s.buildRotation)
  const ghost = useGame((s) => s.ghost)
  const setBuildCategory = useGame((s) => s.setBuildCategory)
  const startBuild = useGame((s) => s.startBuild)
  const setBuildRotation = useGame((s) => s.setBuildRotation)
  const cancelBuild = useGame((s) => s.cancelBuild)
  const setBuildOpen = useGame((s) => s.setBuildOpen)
  const openModal = useGame((s) => s.openModal)
  const xp = useGame((s) => s.xp)
  const level = levelForXp(xp)

  if (!open) return null
  const defs = BUILDING_LIST.filter((d) => d.category === category)
  const selected = selectedTypeId ? getBuildingDef(selectedTypeId) : null

  return (
    <section className="build-dock glass">
      <div className="build-head">
        <div>
          <div className="eyebrow">CONSTRUCTION BUREAU</div>
          <h2>Build <span className="accent">Navadhara</span></h2>
        </div>
        <div className="build-head-right">
          <button className="btn subtle small" onClick={() => openModal('research')}>
            <Icon name="research" size={14} /> Research
          </button>
          <button className="icon-btn" onClick={() => setBuildOpen(false)} title="Close build menu">
            <Icon name="close" size={18} />
          </button>
        </div>
      </div>

      <div className="category-tabs">
        {CATEGORY_ORDER.map((id) => {
          const meta = CATEGORY_META[id]
          return (
            <button
              key={id}
              className={`category-tab ${category === id ? 'active' : ''}`}
              style={{ '--cat': meta.color } as CSSProperties}
              onClick={() => setBuildCategory(id as BuildingCategory)}
            >
              <span className="cat-dot" />
              <span className="cat-hi">{meta.en}</span>
              <span className="cat-en">{meta.hi}</span>
            </button>
          )
        })}
      </div>

      <div className="build-list">
        {defs.map((d) => {
          const locked = d.stage > stage || (d.unlockLevel !== undefined && level < d.unlockLevel)
          const afford = resources.credits >= d.costCredits && resources.materials >= d.costMaterials
          const active = selectedTypeId === d.id
          return (
            <button
              key={d.id}
              className={`build-card ${active ? 'selected' : ''} ${locked ? 'locked' : ''}`}
              onClick={() => (locked ? startBuild(d.id) : active ? cancelBuild() : startBuild(d.id))}
            >
              <span
                className="build-thumb"
                style={{
                  background: `linear-gradient(160deg, ${d.colors.body}, ${d.colors.neon}33)`,
                  borderColor: active ? d.colors.neon : undefined,
                }}
              >
                <span className="thumb-glyph" style={{ color: d.colors.neon }}>{d.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
                <span className="thumb-glow" style={{ background: d.colors.neon }} />
              </span>
              <span className="build-info">
                <span className="build-name">{d.name}</span>
                <span className="build-en">{d.hindi}</span>
                <span className="build-cost">
                  <span className={resources.credits < d.costCredits ? 'cost-bad' : ''}>
                    <Icon name="credits" size={11} /> {formatNum(d.costCredits)}
                  </span>
                  <span className={resources.materials < d.costMaterials ? 'cost-bad' : ''}>
                    <Icon name="materials" size={11} /> {formatNum(d.costMaterials)}
                  </span>
                  <span className="build-size">{d.footprint[0]}×{d.footprint[1]}</span>
                </span>
              </span>
              {locked ? (
                <span className="build-lock">
                  <Icon name="lock" size={13} />
                  <span>{d.unlockLevel && level < d.unlockLevel ? `Lv ${d.unlockLevel}` : `Stage ${d.stage}`}</span>
                </span>
              ) : !afford ? (
                <span className="build-short">Short</span>
              ) : null}
            </button>
          )
        })}
      </div>

      <div className="build-foot">
        {selected ? (
          <>
            <div className="build-place">
              <div className="build-place-title">
                <span className="pulse-dot" />
                Placing <b>{selected.name}</b>
                <span className="build-size">· {selected.footprint[0]}×{selected.footprint[1]}</span>
              </div>
              <div className={`build-place-hint ${ghost ? (ghost.valid ? 'ok' : 'bad') : ''}`}>
                {ghost
                  ? ghost.valid
                    ? 'Click to place · glowing green'
                    : ghost.reason || 'Cannot place here'
                  : 'Hover the city grid to preview · click to place'}
              </div>
              <div className="build-place-guide">
                {selected.desc} Best placed: {CATEGORY_GUIDES[selected.category].place}
                {selected.needsRoad ? ' · Keep it touching a road.' : ''}
              </div>
            </div>
            <div className="build-actions">
              <button className="btn subtle small" onClick={() => setBuildRotation(rotation + 1)}>
                <Icon name="rotate" size={14} /> Rotate <kbd>R</kbd>
              </button>
              <button className="btn danger small" onClick={cancelBuild}>
                <Icon name="close" size={14} /> Cancel <kbd>Esc</kbd>
              </button>
            </div>
          </>
        ) : (
          <div className="build-tip">
            <span className="stage-pill">STAGE {stage} · {STAGES[stage - 1]?.name} · LV {level}</span>
            <span>Select a building, then click a free cell. {CATEGORY_GUIDES[category].why} Placement: {CATEGORY_GUIDES[category].place}</span>
          </div>
        )}
      </div>
    </section>
  )
}
