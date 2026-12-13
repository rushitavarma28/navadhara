import { useGame } from '../game/store'
import { AVATAR_META } from '../game/constants'
import { audio } from '../game/audio'
import { Icon } from './common'

export function CreatorScreen() {
  const avatar = useGame((s) => s.avatar)
  const setAvatar = useGame((s) => s.setAvatar)
  const finishCreator = useGame((s) => s.finishCreator)
  const returnToTitle = useGame((s) => s.returnToTitle)

  const pick = (fn: () => void) => {
    audio.init()
    audio.play('click')
    fn()
  }

  const toggleAccessory = (key: keyof typeof avatar.accessories) => {
    setAvatar({ accessories: { ...avatar.accessories, [key]: !avatar.accessories[key] } })
  }

  const nameOk = avatar.name.trim().length > 0

  const surprise = () => {
    const random = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)]
    const hair = random(AVATAR_META.hairstyles)
    const outfit = random(AVATAR_META.outfits)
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
    })
  }

  return (
    <div className="creator-screen">
      <header className="creator-head">
        <div className="brand-mark">
          <span className="brand-dot" />
          <span>NAVADHARA · AVATAR STUDIO</span>
        </div>
        <button className="btn subtle small" onClick={returnToTitle}>
          <Icon name="arrow" size={14} style={{ transform: 'rotate(180deg)' }} />
          Back to Title
        </button>
      </header>

      <aside className="creator-panel glass">
        <div className="creator-panel-head">
          <div>
            <div className="eyebrow">STEP 01 / 02</div>
            <h2>Create your <span className="accent">character</span></h2>
          </div>
          <button className="icon-btn" onClick={surprise} title="Surprise me">
            <Icon name="spark" size={18} />
          </button>
        </div>

        <label className="field">
          <span className="field-label">City Builder Name</span>
          <input
            className="text-input"
            value={avatar.name}
            maxLength={18}
            onChange={(e) => setAvatar({ name: e.target.value })}
            onFocus={() => audio.init()}
            placeholder="Your name"
          />
          {!nameOk && <span className="field-hint warn">Enter a name to continue.</span>}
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
                title={`${c.label} · ${c.hindi}`}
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
                title={`${c.label} · ${c.hindi}`}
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
                onClick={() => pick(() => toggleAccessory(key))}
              >
                <span className="toggle-dot" />
                {label}
              </button>
            ))}
          </div>
        </div>

        <button className="btn primary wide creator-go" disabled={!nameOk} onClick={finishCreator}>
          <Icon name="arrow" size={16} />
          Enter Navadhara
        </button>
      </aside>

      <aside className="creator-tips">
        <div className="glass tip-card">
          <div className="eyebrow">BUILDING TOMORROW</div>
          <p>
            In 2099, Indian cities run on monsoon capture, fusion micro-grids and street-level
            neon. You are the new Chief Planner of <b>Navadhara</b>.
          </p>
        </div>
        <div className="glass tip-card">
          <div className="tip-title"><Icon name="walk" size={16} /> Walk the city</div>
          <p>Use <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to explore as {avatar.name}. Press <kbd>E</kbd> near a building to visit.</p>
        </div>
        <div className="glass tip-card">
          <div className="tip-title"><Icon name="build" size={16} /> Shape the skyline</div>
          <p>Place homes first. Population, happiness and jobs grow your stage and unlock new architecture.</p>
        </div>
        <div className="creator-hint">Drag the model to rotate · scroll to zoom</div>
      </aside>
    </div>
  )
}
