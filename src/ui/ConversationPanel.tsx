import { useEffect, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { useGame } from '../game/store'
import { Avatar, type AvatarMotion } from '../three/Avatar'
import { citizenMood, moodLabel } from '../game/npc'
import type { AvatarConfig } from '../game/types'
import { Icon } from './common'

function NpcPortrait({ config }: { config: AvatarConfig }) {
  const motion = useRef<AvatarMotion>({ speed: 0, running: false, grounded: true, vy: 0, worldSpeed: 0 })
  return (
    <Canvas
      camera={{ position: [0, 1.32, 3.1], fov: 34 }}
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: true }}
      style={{ width: '100%', height: '100%' }}
    >
      <ambientLight intensity={0.75} />
      <hemisphereLight intensity={0.55} color="#b8dcff" groundColor="#141a24" />
      <directionalLight position={[2.5, 4, 3]} intensity={1.6} color="#ffe9cf" />
      <pointLight position={[-2, 2, 2]} intensity={12} distance={10} color="#7fd8ff" decay={1.8} />
      <group position={[0, 0, 0]} rotation={[0, 0.35, 0]}>
        <Avatar config={config} motion={motion} showGlow={false} />
      </group>
    </Canvas>
  )
}

export function ConversationPanel() {
  const conversation = useGame((s) => s.conversation)
  const busy = useGame((s) => s.conversationBusy)
  const citizen = useGame((s) => s.citizens.find((c) => c.id === s.conversation?.citizenId))
  const derived = useGame((s) => s.derived)
  const activity = useGame((s) => (s.conversation ? s.citizenActivities[s.conversation.citizenId] : undefined))
  const requests = useGame((s) => s.citizenRequests)
  const closeConversation = useGame((s) => s.closeConversation)
  const sendChatMessage = useGame((s) => s.sendChatMessage)
  const respondToRequest = useGame((s) => s.respondToRequest)
  const aiConfigured = useGame((s) => !!s.settings.aiEndpoint.trim())
  const [draft, setDraft] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const msgCount = conversation?.messages.length ?? 0
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [msgCount, busy])

  useEffect(() => {
    if (conversation) {
      setDraft('')
      const t = window.setTimeout(() => inputRef.current?.focus(), 60)
      return () => window.clearTimeout(t)
    }
  }, [conversation?.citizenId])

  if (!conversation || !citizen) return null

  const mood = citizenMood(citizen, derived)
  const offered = requests.find((r) => r.citizenId === citizen.id && r.status === 'offered')
  const tracked = requests.find(
    (r) => r.citizenId === citizen.id && (r.status === 'accepted' || r.status === 'saved'),
  )
  const lastSource = [...conversation.messages].reverse().find((m) => m.role === 'citizen')?.source
  const relPct = Math.round(((citizen.relationship + 100) / 200) * 100)

  const send = () => {
    const text = draft.trim()
    if (!text || busy) return
    setDraft('')
    void sendChatMessage(text)
    inputRef.current?.focus()
  }

  return (
    <section className="conversation-panel glass" aria-label={`Conversation with ${citizen.name}`}>
      <div className="conv-head">
        <div className="conv-portrait">
          <NpcPortrait config={citizen.appearance} />
        </div>
        <div className="conv-id">
          <div className="conv-name">{citizen.name}</div>
          <div className="conv-sub">{citizen.occupation} · {citizen.ageLabel}</div>
          <div className="conv-sub dim">{citizen.neighbourhood}{activity ? ` · ${activity}` : ''}</div>
          <div className="conv-chips">
            <span className={`mood-chip mood-${mood}`}>{moodLabel(mood)}</span>
            <span className="conv-traits">
              {citizen.traits.map((t) => (
                <span key={t} className="trait-chip">{t}</span>
              ))}
            </span>
          </div>
          <div className="conv-rel" title="Relationship with you">
            <Icon name="happy" size={11} />
            <span className="conv-rel-bar"><i style={{ width: `${relPct}%` }} /></span>
            <span>{Math.round(citizen.relationship)}</span>
          </div>
        </div>
        <button className="icon-btn" onClick={closeConversation} title="Close conversation (Esc)">
          <Icon name="close" size={16} />
        </button>
      </div>

      {citizen.topicsDiscussed.length > 0 && (
        <div className="conv-memories">
          <span className="conv-memories-label">Remembers:</span>
          {citizen.topicsDiscussed.slice(-4).map((t) => (
            <span key={t} className="memory-chip">{t}</span>
          ))}
        </div>
      )}

      <div className="conv-history" ref={scrollRef}>
        {conversation.messages.map((m, i) =>
          m.role === 'player' ? (
            <div key={i} className="chat-row player">
              <div className="chat-bubble player-bubble">{m.text}</div>
            </div>
          ) : (
            <div key={i} className="chat-row citizen">
              <div className="chat-bubble citizen-bubble">{m.text}</div>
            </div>
          ),
        )}
        {busy && (
          <div className="chat-row citizen">
            <div className="chat-bubble citizen-bubble thinking">
              <span className="think-dot" /> <span className="think-dot" /> <span className="think-dot" />
            </div>
          </div>
        )}
      </div>

      {offered ? (
        <div className="conv-request">
          <div className="conv-request-head">
            <Icon name="chat" size={13} /> {citizen.name.split(' ')[0]}’s suggestion
          </div>
          <b>{offered.title}</b>
          <p>{offered.body}</p>
          <div className="conv-request-actions">
            <button className="btn primary tiny" onClick={() => respondToRequest(offered.id, 'accept')}>
              Accept — track it
            </button>
            <button className="btn subtle tiny" onClick={() => respondToRequest(offered.id, 'save')}>
              Save for later
            </button>
            <button className="btn subtle tiny" onClick={() => respondToRequest(offered.id, 'dismiss')}>
              Dismiss
            </button>
          </div>
        </div>
      ) : tracked ? (
        <div className="conv-request tracked">
          <Icon name="check" size={13} /> Tracking: <b>{tracked.title}</b>
          <span>Talk again once it’s done — {citizen.name.split(' ')[0]} will notice.</span>
        </div>
      ) : null}

      <div className="conv-input-row">
        <input
          ref={inputRef}
          className="chat-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') send()
            e.stopPropagation()
          }}
          placeholder={`Talk to ${citizen.name.split(' ')[0]}… ask about life, water, parks…`}
          maxLength={500}
          disabled={busy}
        />
        <button className="btn primary small" onClick={send} disabled={busy || !draft.trim()}>
          <Icon name="chat" size={14} /> Send
        </button>
      </div>
      <div className="conv-source">
        {lastSource === 'ai' || (aiConfigured && lastSource === undefined)
          ? 'Replies from your configured AI provider, grounded in live city stats.'
          : 'Simulated replies (built-in), grounded in the live city simulation — configure an AI provider in Settings for model-generated answers.'}
        {' '}Esc to close.
      </div>
    </section>
  )
}
