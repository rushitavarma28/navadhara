import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useGame } from '../game/store'
import { Avatar, type AvatarMotion } from './Avatar'
import { getBuildingDef } from '../game/catalog'
import { cellToWorld, hourOf } from '../game/sim'
import { FESTIVAL_MAP } from '../game/festivals'
import type { CitizenProfile, PlacedBuilding } from '../game/types'
import { buildGraph, findPath, type Pt } from '../game/navGraph'

/* Living citizens: every pedestrian is a named profile rendered with the
   exact same Avatar component as the player (same proportions, sculpted
   model, textures and walk animation). Movement follows the road network
   via A* over road tiles, with building entrances as off-road endpoints.
   One manager useFrame drives all agents — no per-NPC AI processes. */

interface Agent {
  pos: Pt
  facing: number
  speedNow: number
  path: Pt[]
  pathIdx: number
  idleUntil: number
  activity: string
  targetKey: string
  thinkAt: number
  seed: number
}

function angleLerp(a: number, b: number, t: number) {
  let diff = b - a
  while (diff > Math.PI) diff -= Math.PI * 2
  while (diff < -Math.PI) diff += Math.PI * 2
  return a + diff * Math.min(1, t)
}

export function Crowd() {
  const citizens = useGame((s) => s.citizens)
  const buildings = useGame((s) => s.buildings)
  const graph = useMemo(() => buildGraph(buildings), [buildings])
  const byId = useMemo(() => new Map(buildings.map((b) => [b.id, b])), [buildings])

  const groupRefs = useRef<Map<string, THREE.Group | null>>(new Map())
  const spriteRefs = useRef<Map<string, THREE.Sprite | null>>(new Map())
  const motions = useRef<Map<string, React.MutableRefObject<AvatarMotion>>>(new Map())
  const agents = useRef<Map<string, Agent>>(new Map())
  const nearTimer = useRef(0)

  const motionFor = (id: string) => {
    let m = motions.current.get(id)
    if (!m) {
      m = { current: { speed: 0, running: false, grounded: true, vy: 0, worldSpeed: 0 } }
      motions.current.set(id, m)
    }
    return m
  }

  const entranceOf = (b?: PlacedBuilding): Pt | undefined => (b ? graph.entrances.get(b.id) : undefined)

  const festivalPoint = (citizen: CitizenProfile): Pt | undefined => {
    const kinds = ['culture', 'stadium', 'park']
    const candidates = buildings.filter((b) => kinds.includes(getBuildingDef(b.typeId)?.category ?? '') || b.typeId === 'market')
    if (!candidates.length) return undefined
    const idx = Math.abs(Math.floor(citizen.routinePhase * 997) + citizen.id.length * 7) % candidates.length
    return entranceOf(candidates[idx])
  }

  const scheduleTarget = (citizen: CitizenProfile, hour: number, festivalActive: boolean, crowdDraw = 0.78): { pt: Pt; label: string; key: string } | null => {
    const h = (hour + citizen.routinePhase * 3) % 24
    const home = entranceOf(byId.get(citizen.homeBuildingId ?? ''))
    const work = entranceOf(byId.get(citizen.workBuildingId ?? ''))
    const favourite = (i = 0) => entranceOf(byId.get(citizen.favouriteBuildingIds[i % Math.max(1, citizen.favouriteBuildingIds.length)] ?? ''))
    const parkB = buildings.find((b) => b.typeId === 'park')
    const park = entranceOf(parkB)

    if (festivalActive) {
      const fp = festivalPoint(citizen)
      if (fp && citizen.routinePhase < crowdDraw) return { pt: fp, label: 'joining the festival', key: 'festival' }
    }
    if (h >= 22 || h < 5.5) {
      if (home) return { pt: home, label: 'heading home', key: 'home-night' }
    }
    const kind = citizen.occupationKind
    const workday = h >= 7 && h < 18
    if (workday && work && kind !== 'resident' && kind !== 'gardener') {
      return { pt: work, label: kind === 'student' ? 'heading to school' : kind === 'shopkeeper' ? 'heading to the shop' : 'heading to work', key: 'work' }
    }
    if (h >= 18 && h < 21) {
      const fav = favourite(0) ?? park
      if (fav) return { pt: fav, label: 'out for the evening', key: `evening-${citizen.id}` }
    }
    if (kind === 'gardener' && park) return { pt: park, label: 'off to the park', key: 'park' }
    if (kind === 'resident' || kind === 'artist') {
      const fav = h < 12 ? park ?? favourite(0) : favourite(0) ?? park
      if (fav) return { pt: fav, label: kind === 'artist' ? 'off to make some music' : 'out in the neighbourhood', key: `local-${Math.floor(h / 4)}` }
    }
    if (work) return { pt: work, label: 'heading to work', key: 'work' }
    const fav = favourite(0)
    if (fav) return { pt: fav, label: 'wandering the bazaars', key: `fav-${Math.floor(h / 4)}` }
    if (home) return { pt: home, label: 'heading home', key: 'home' }
    return null
  }

  // create agents for new citizens (existing agents keep their state)
  useEffect(() => {
    for (const citizen of citizens) {
      if (agents.current.has(citizen.id)) continue
      const homePt = entranceOf(byId.get(citizen.homeBuildingId ?? ''))
      const firstRoad = graph.roadList.length ? cellToWorld(...graph.roadList[Math.floor(citizen.routinePhase * graph.roadList.length) % graph.roadList.length]) : { x: 0, z: 0 }
      agents.current.set(citizen.id, {
        pos: homePt ?? firstRoad,
        facing: citizen.routinePhase * Math.PI * 2,
        speedNow: 0,
        path: [],
        pathIdx: 0,
        idleUntil: 0,
        activity: 'out and about',
        targetKey: '',
        thinkAt: Math.random() * 3,
        seed: Math.floor(citizen.routinePhase * 100000),
      })
    }
  }, [citizens, graph, byId])

  useFrame((state, rawDt) => {
    const dt = Math.min(0.05, rawDt)
    const elapsed = state.clock.elapsedTime
    const s = useGame.getState()
    if (s.screen !== 'game') return
    const hour = hourOf(s.clock)
    const festivalActive = !!s.festival && s.clock.totalHours < s.festival.endsAtHours
    const crowdDraw = (s.festival ? FESTIVAL_MAP[s.festival.id]?.crowdDraw : undefined) ?? 0.78
    const talkId = s.conversation?.citizenId ?? null
    const playerPos = s.avatarPos
    const agentsArr = citizens.map((c) => agents.current.get(c.id)).filter(Boolean) as Agent[]

    citizens.forEach((citizen, i) => {
      const agent = agents.current.get(citizen.id)
      const group = groupRefs.current.get(citizen.id)
      if (!agent || !group) return

      let desired: Pt | null = null
      let moving = false

      if (talkId === citizen.id) {
        agent.speedNow += (0 - agent.speedNow) * Math.min(1, dt * 6)
        agent.activity = 'talking with you'
        const targetFacing = Math.atan2(playerPos.x - agent.pos.x, playerPos.z - agent.pos.z)
        agent.facing = angleLerp(agent.facing, targetFacing, dt * 6)
      } else {
        // (re)plan on a staggered think tick, walking path, or idle expiry
        const needsPlan = elapsed >= agent.thinkAt || (agent.path.length === 0 && elapsed >= agent.idleUntil)
        if (needsPlan) {
          agent.thinkAt = elapsed + 4 + (i % 5)
          const next = scheduleTarget(citizen, hour, festivalActive, crowdDraw)
          if (next) {
            const samePlace = agent.targetKey === next.key && agent.path.length > 0
            if (!samePlace) {
              const distToNext = Math.hypot(next.pt.x - agent.pos.x, next.pt.z - agent.pos.z)
              if (distToNext > 2.5) {
                agent.path = findPath(graph, agent.pos, next.pt)
                agent.pathIdx = 0
                agent.targetKey = next.key
                agent.activity = next.label
              } else if (elapsed >= agent.idleUntil) {
                agent.idleUntil = elapsed + 3 + ((agent.seed >> (i % 7)) % 5)
                agent.activity = next.label.replace('heading', 'at').replace('off to', 'at').replace('out for', 'enjoying')
              }
            }
          }
          if (agent.path.length === 0 && elapsed >= agent.idleUntil) {
            // occasional pause / observe surroundings at a destination
            agent.idleUntil = elapsed + 2.5 + ((agent.seed * (i + 3)) % 6)
          }
        }

        if (agent.pathIdx < agent.path.length) {
          desired = agent.path[agent.pathIdx]
          const dx = desired.x - agent.pos.x
          const dz = desired.z - agent.pos.z
          const dist = Math.hypot(dx, dz)
          if (dist < 0.45) {
            agent.pathIdx++
          } else {
            moving = true
            const wobble = 1 + 0.16 * Math.sin(elapsed * 0.7 + agent.seed)
            const sp = citizen.walkSpeed * wobble
            let vx = (dx / dist) * sp
            let vz = (dz / dist) * sp
            // gentle separation from other citizens and the player
            for (const other of agentsArr) {
              if (other === agent) continue
              const ox = agent.pos.x - other.pos.x
              const oz = agent.pos.z - other.pos.z
              const od = Math.hypot(ox, oz)
              if (od > 0.001 && od < 0.75) {
                vx += (ox / od) * 0.7
                vz += (oz / od) * 0.7
              }
            }
            const px = agent.pos.x - playerPos.x
            const pz = agent.pos.z - playerPos.z
            const pd = Math.hypot(px, pz)
            if (pd > 0.001 && pd < 1.3) {
              vx += (px / pd) * 0.9
              vz += (pz / pd) * 0.9
            }
            const stepLen = Math.hypot(vx, vz)
            if (stepLen > 0.001) {
              const targetSpeed = Math.min(stepLen, sp * 1.25)
              agent.pos.x += (vx / stepLen) * targetSpeed * dt
              agent.pos.z += (vz / stepLen) * targetSpeed * dt
              agent.speedNow += (targetSpeed - agent.speedNow) * Math.min(1, dt * 5)
              agent.facing = angleLerp(agent.facing, Math.atan2(vx, vz), dt * 7)
            }
          }
        } else {
          agent.speedNow += (0 - agent.speedNow) * Math.min(1, dt * 5)
        }
      }

      const motion = motionFor(citizen.id).current
      motion.worldSpeed = agent.speedNow
      motion.speed = Math.min(1, agent.speedNow / 7.6 + (moving ? 0.18 : 0))
      motion.running = false
      motion.grounded = true
      motion.vy = 0

      group.position.set(agent.pos.x, 0.04, agent.pos.z)
      group.rotation.y = agent.facing

      if (agent.activity !== '__labelled__' && s.citizenActivities[citizen.id] !== agent.activity) {
        s.setCitizenActivity(citizen.id, agent.activity)
      }

      const sprite = spriteRefs.current.get(citizen.id)
      if (sprite) {
        const dPlayer = Math.hypot(agent.pos.x - playerPos.x, agent.pos.z - playerPos.z)
        sprite.visible = s.cameraMode === 'avatar' && (dPlayer < 17 || talkId === citizen.id)
      }
    })

    // nearest citizen to the player (Walk mode prompt)
    nearTimer.current += dt
    if (nearTimer.current > 0.35 && s.screen === 'game' && s.cameraMode === 'avatar' && !s.modal) {
      nearTimer.current = 0
      let best: string | null = null
      let bestD = 3.1
      for (const citizen of citizens) {
        const a = agents.current.get(citizen.id)
        if (!a) continue
        const d = Math.hypot(a.pos.x - playerPos.x, a.pos.z - playerPos.z)
        if (d < bestD) {
          bestD = d
          best = citizen.id
        }
      }
      if (best !== s.nearbyCitizenId) s.setNearbyCitizen(best)
    }
    if (s.cameraMode !== 'avatar' && s.nearbyCitizenId) s.setNearbyCitizen(null)
  })

  if (!citizens.length) return null

  return (
    <group>
      {citizens.map((citizen) => (
        <group
          key={citizen.id}
          ref={(el) => {
            groupRefs.current.set(citizen.id, el)
          }}
        >
          <Avatar config={citizen.appearance} motion={motionFor(citizen.id)} showGlow={false} />
          <NameSprite
            citizen={citizen}
            register={(sp) => {
              spriteRefs.current.set(citizen.id, sp)
            }}
          />
        </group>
      ))}
    </group>
  )
}

function NameSprite({ citizen, register }: { citizen: CitizenProfile; register: (sp: THREE.Sprite | null) => void }) {
  const tex = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 64
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.fillStyle = 'rgba(6, 14, 24, 0.72)'
      ctx.beginPath()
      ctx.roundRect(14, 8, 228, 48, 24)
      ctx.fill()
      ctx.strokeStyle = 'rgba(56, 217, 255, 0.65)'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.fillStyle = '#eaf9ff'
      ctx.font = '600 27px Rajdhani, Mukta, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(citizen.name, 128, 34)
    }
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [citizen.name])
  return (
    <sprite ref={register} position={[0, 2.18, 0]} scale={[1.9, 0.48, 1]} visible={false}>
      <spriteMaterial map={tex} transparent depthWrite={false} />
    </sprite>
  )
}
