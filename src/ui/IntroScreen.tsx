import { useEffect, useState } from 'react'
import { useGame } from '../game/store'
import { Icon } from './common'

const BEATS = [
  {
    hindi: '2099',
    title: 'The monsoon still remembers.',
    body: 'The old megacities have gone quiet. Between the rain and the neon, a new district waits for a planner with a vision.',
    tag: 'TRANSMISSION 01 · INDIA',
  },
  {
    hindi: 'A New Current',
    title: 'A new current rises.',
    body: 'Solar grids, chai stalls, metro lines, street food, festivals. India builds its future from the street upward.',
    tag: 'TRANSMISSION 02 · NAVADHARA',
  },
  {
    hindi: 'Chief Planner',
    title: 'The Chief Planner.',
    body: 'Chief Planner of Navadhara. Thirty blocks of possibility, twelve citizens, and a city that wants to become a megacity.',
    tag: 'TRANSMISSION 03 · CHIEF PLANNER',
  },
  {
    hindi: 'Your Turn',
    title: 'Build the future, block by block.',
    body: 'Place homes. Power the grid. Keep the water flowing. Make room for parks, cinemas and every festival the city can hold.',
    tag: 'TRANSMISSION 04 · YOUR MOVE',
  },
]

export function IntroScreen() {
  const enterCity = useGame((s) => s.enterCity)
  const avatar = useGame((s) => s.avatar)
  const [beat, setBeat] = useState(0)

  useEffect(() => {
    if (beat >= BEATS.length - 1) return
    const t = window.setTimeout(() => setBeat((b) => Math.min(BEATS.length - 1, b + 1)), 5200)
    return () => window.clearTimeout(t)
  }, [beat])

  const b = BEATS[beat]
  const last = beat === BEATS.length - 1
  // Beat 3 addresses the player by the name they entered in the creator.
  const displayHindi = beat === 2 ? avatar.name : b.hindi
  const displayTitle = beat === 2 ? `You are ${avatar.name}.` : b.title

  return (
    <div className="intro-screen">
      <div className="intro-vignette" />
      <div className="intro-scanlines" />
      <header className="intro-head">
        <div className="brand-mark">
          <span className="brand-dot" />
          <span>NAVADHARA · INITIALISING</span>
        </div>
        <button className="btn subtle small" onClick={enterCity}>
          Skip Intro
          <Icon name="arrow" size={14} />
        </button>
      </header>

      <div className="intro-copy" key={beat}>
        <div className="eyebrow"><span className="eyebrow-line" />{b.tag}</div>
        <h1 className="intro-hindi">{displayHindi}</h1>
        <h2 className="intro-title">{displayTitle}</h2>
        <p className="intro-body">{b.body}</p>
        {last && (
          <div className="intro-actions">
            <button className="btn primary" onClick={enterCity}>
              <Icon name="play" size={16} />
              Enter your city, {avatar.name}
            </button>
            <span className="intro-hint">Or press <kbd>Enter</kbd></span>
          </div>
        )}
      </div>

      <footer className="intro-foot">
        <div className="intro-dots">
          {BEATS.map((_, i) => (
            <button
              key={i}
              className={`intro-dot ${i === beat ? 'active' : ''} ${i < beat ? 'done' : ''}`}
              onClick={() => setBeat(i)}
              aria-label={`Intro scene ${i + 1}`}
            />
          ))}
        </div>
        <div className="intro-skip-note">Your city. Your future.</div>
        <div className="intro-progress"><span style={{ width: `${((beat + 1) / BEATS.length) * 100}%` }} /></div>
      </footer>
    </div>
  )
}
