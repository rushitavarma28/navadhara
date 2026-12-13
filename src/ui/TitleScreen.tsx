import { useEffect, useMemo } from 'react'
import { useGame } from '../game/store'
import { loadSave } from '../game/persistence'
import { dayOf } from '../game/sim'
import { STAGES } from '../game/constants'
import { Icon, formatNum } from './common'

export function TitleScreen() {
  const saveExists = useGame((s) => s.saveExists)
  const refreshSaveExists = useGame((s) => s.refreshSaveExists)
  const startNewGame = useGame((s) => s.startNewGame)
  const continueGame = useGame((s) => s.continueGame)
  const openModal = useGame((s) => s.openModal)

  useEffect(() => {
    refreshSaveExists()
  }, [refreshSaveExists])

  const save = useMemo(() => (saveExists ? loadSave() : null), [saveExists])

  return (
    <div className="title-screen">
      <div className="title-scan" />
      <header className="title-top">
        <div className="brand-mark">
          <span className="brand-dot" />
          <span>NAVADHARA</span>
        </div>
        <div className="title-top-right">
          <span className="tag">CITY OS 9.4</span>
          <span className="tag dim">India · 2099</span>
        </div>
      </header>

      <div className="title-main">
        <div className="title-copy">
          <div className="eyebrow">
            <span className="eyebrow-line" />
            A FUTURIST INDIAN CITY BUILDER
          </div>
          <h1 className="title-hindi">नवधारा</h1>
          <div className="title-english">NAVADHARA</div>
          <p className="title-tagline">
            Build a living Indian cybercity on the edge of the monsoon. Homes, chai stalls,
            metro lines and neon dreams — one block at a time.
          </p>
          <div className="title-stats">
            <div><b>30×30</b><span>buildable grid</span></div>
            <div><b>32</b><span>building types</span></div>
            <div><b>5</b><span>city stages</span></div>
          </div>
        </div>

        <div className="title-menu">
          {save && (
            <div className="save-card">
              <div className="save-card-head">
                <span className="pulse-dot" />
                <span>SAVED CITY</span>
                <span className="save-date">
                  {new Date(save.lastPlayed).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                  })}
                </span>
              </div>
              <div className="save-card-name">{save.avatar.name}'s Navadhara</div>
              <div className="save-card-meta">
                <span>Day {dayOf(save.clock)}</span>
                <span>{formatNum(save.population)} citizens</span>
                <span>{STAGES[Math.min(4, save.stage - 1)].hindi}</span>
              </div>
              <button className="btn primary wide" onClick={continueGame}>
                <Icon name="play" size={16} />
                Continue City
              </button>
            </div>
          )}

          <button
            className={`btn ${save ? 'ghost' : 'primary'} wide`}
            onClick={() => {
              if (saveExists) openModal('confirmNew')
              else startNewGame()
            }}
          >
            <Icon name="spark" size={16} />
            {save ? 'Found a New City' : 'Begin a New City'}
          </button>

          <div className="title-menu-row">
            <button className="btn subtle" onClick={() => openModal('settings')}>
              <Icon name="settings" size={16} />
              Settings
            </button>
            <button className="btn subtle" onClick={() => openModal('help')}>
              <Icon name="help" size={16} />
              How to Play
            </button>
          </div>
          <div className="title-menu-row">
            <button
              className="btn subtle"
              onClick={() => openModal('credits')}
            >
              <Icon name="globe" size={16} />
              About
            </button>
            <button
              className="btn subtle"
              onClick={() => continueGame()}
              disabled={!saveExists}
              title={saveExists ? 'Open your saved city' : 'No saved city yet'}
            >
              <Icon name="save" size={16} />
              Load Save
            </button>
          </div>
        </div>
      </div>

      <footer className="title-foot">
        <span>© 2099 NAVADHARA MUNICIPAL AI</span>
        <span className="foot-hindi">Dream it · Build it · Live it</span>
        <span>v1.0 · LOCAL SAVE</span>
      </footer>
    </div>
  )
}
