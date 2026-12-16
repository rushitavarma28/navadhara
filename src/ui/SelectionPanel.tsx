import { useState } from 'react'
import { useGame } from '../game/store'
import { getBuildingDef, upgradeCost } from '../game/catalog'
import { CELL } from '../game/constants'
import { Icon, formatNum, pct } from './common'

export function SelectionPanel() {
  const selectedId = useGame((s) => s.selectedBuildingId)
  const buildings = useGame((s) => s.buildings)
  const resources = useGame((s) => s.resources)
  const selectBuilding = useGame((s) => s.selectBuilding)
  const upgradeBuilding = useGame((s) => s.upgradeBuilding)
  const demolishBuilding = useGame((s) => s.demolishBuilding)
  const visitBuilding = useGame((s) => s.visitBuilding)
  const notify = useGame((s) => s.notify)
  const [confirm, setConfirm] = useState(false)

  const b = selectedId ? buildings.find((x) => x.id === selectedId) : null
  const def = b ? getBuildingDef(b.typeId) : null
  if (!b || !def) return null
  const isRoad = b.typeId === 'road'
  const cost = isRoad ? null : upgradeCost(def, b.tier)
  const canUpgrade =
    !isRoad && b.tier < 3 && !!cost && resources.credits >= cost.credits && resources.materials >= cost.materials
  const refundCredits = Math.round(def.costCredits * 0.28 * b.tier)
  const refundMaterials = Math.round(def.costMaterials * 0.3 * b.tier)
  const stats = Object.entries(def.stats).filter(([, v]) => typeof v === 'number' && v !== 0)
  const startBuild = useGame((s) => s.startBuild)
  const connected = (() => {
    if (isRoad) return true
    const roadCells = new Set(buildings.filter((x) => x.typeId === 'road').map((x) => `${x.x},${x.z}`))
    const [bw, bd] = def.footprint
    for (let dx = -1; dx <= bw; dx++)
      for (let dz = -1; dz <= bd; dz++)
        if (roadCells.has(`${b.x + dx},${b.z + dz}`)) return true
    return false
  })()

  const statLabel: Record<string, string> = {
    income: 'Income',
    upkeep: 'Upkeep',
    energyUse: 'Power use',
    energyGen: 'Power gen',
    waterUse: 'Water use',
    waterGen: 'Water gen',
    materialsGen: 'Materials',
    techGen: 'Tech',
    jobs: 'Jobs',
    popCap: 'Population cap',
    happiness: 'Happiness',
  }

  return (
    <aside className="selection-panel glass">
      <div className="sel-head">
        <div>
          <div className="eyebrow">{def.category.toUpperCase()} · TIER {b.tier}</div>
          <h2>{def.name}</h2>
          <div className="sel-en">{def.hindi}</div>
        </div>
        <button className="icon-btn" onClick={() => selectBuilding(null)} title="Close">
          <Icon name="close" size={17} />
        </button>
      </div>

      <p className="sel-desc">{def.desc}</p>

      <div className="sel-pills">
        <span><Icon name="map" size={12} /> {def.footprint[0] * CELL}×{def.footprint[1] * CELL} m</span>
        <span><Icon name="city" size={12} /> Stage {def.stage}</span>
        <span><Icon name="star" size={12} /> {def.tierNames?.[b.tier - 1] ?? def.name}</span>
      </div>

      {!isRoad && (
        <div className={`sel-connect ${connected ? 'ok' : 'bad'}`}>
          <span>
            <Icon name={connected ? 'check' : 'alerts'} size={13} />
            {connected ? 'Road-connected — this building serves the city.' : 'No road contact — services and visitors cannot reach it well.'}
          </span>
          {!connected && (
            <button className="btn subtle tiny" onClick={() => startBuild('road')}>
              <Icon name="build" size={12} /> Plan a road
            </button>
          )}
        </div>
      )}

      {stats.length > 0 && (
        <div className="sel-stats">
          {stats.map(([key, value]) => (
            <div key={key} className="sel-stat">
              <span>{statLabel[key] ?? key}</span>
              <b className={Number(value) < 0 ? 'neg' : 'pos'}>
                {Number(value) > 0 ? '+' : ''}{formatNum(Number(value), Number(value) % 1 === 0 ? 0 : 1)}
              </b>
            </div>
          ))}
        </div>
      )}

      {!isRoad && (
        <div className="upgrade-box">
          <div className="upgrade-title">
            <span><Icon name="upgrade" size={14} /> Upgrade to tier {Math.min(3, b.tier + 1)}</span>
            <span className="upgrade-tier">{b.tier} / 3</span>
          </div>
          <div className="tier-pips">
            {[1, 2, 3].map((t) => (
              <span key={t} className={t <= b.tier ? 'on' : ''} />
            ))}
          </div>
          {cost && b.tier < 3 ? (
            <>
              <div className="upgrade-cost">
                <span className={resources.credits < cost.credits ? 'cost-bad' : ''}>
                  <Icon name="credits" size={12} /> {formatNum(cost.credits)}
                </span>
                <span className={resources.materials < cost.materials ? 'cost-bad' : ''}>
                  <Icon name="materials" size={12} /> {formatNum(cost.materials)}
                </span>
                <span className="upgrade-boost">+55% output</span>
              </div>
              <button
                className="btn primary wide"
                disabled={!canUpgrade}
                onClick={() => {
                  const res = upgradeBuilding(b.id)
                  if (!res.ok) notify('warning', 'Upgrade unavailable', res.reason ?? '')
                }}
              >
                <Icon name="upgrade" size={15} /> Upgrade Building
              </button>
            </>
          ) : (
            <div className="maxed"><Icon name="star" size={13} /> Maximum tier reached</div>
          )}
        </div>
      )}

      <div className="sel-actions">
        <button className="btn subtle" onClick={() => visitBuilding(b.id)}>
          <Icon name="pin" size={14} /> Visit
        </button>
        {confirm ? (
          <div className="confirm-inline">
            <span>Refund ₹{refundCredits} · {refundMaterials} mats</span>
            <button className="btn danger small" onClick={() => demolishBuilding(b.id)}>Confirm</button>
            <button className="btn subtle small" onClick={() => setConfirm(false)}>Keep</button>
          </div>
        ) : (
          <button className="btn danger" onClick={() => setConfirm(true)}>
            <Icon name="trash" size={14} /> Demolish
          </button>
        )}
      </div>
      <div className="sel-foot">
        <span><Icon name="people" size={12} /> Citizens served: {formatNum(Math.round((def.stats.popCap ?? 0) * b.tier))}</span>
        <span><Icon name="happy" size={12} /> Happiness: {pct((def.stats.happiness ?? 0) / 10)}</span>
      </div>
    </aside>
  )
}
