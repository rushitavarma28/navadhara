import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useGame } from '../game/store'
import { CELL, GRID, HALF } from '../game/constants'
import { getBuildingDef, footprintOf } from '../game/catalog'
import { Avatar, type AvatarMotion } from './Avatar'
import { streetStallSpots } from './CityProps'

interface Collider {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  height: number
  id: string
}

const RADIUS = 0.45
const WALK_SPEED = 4.2
const RUN_SPEED = 7.6

export function PlayerController() {
  const { camera, gl } = useThree()
  const buildings = useGame((s) => s.buildings)
  const avatar = useGame((s) => s.avatar)
  const screen = useGame((s) => s.screen)
  const cameraMode = useGame((s) => s.cameraMode)
  const setAvatarPos = useGame((s) => s.setAvatarPos)
  const visitBuilding = useGame((s) => s.visitBuilding)
  const setNearby = useGame((s) => s.setNearbyBuilding)
  const setNearbyStall = useGame((s) => s.setNearbyStall)

  const group = useRef<THREE.Group>(null)
  const motion = useRef<AvatarMotion>({ speed: 0, running: false, grounded: true, vy: 0 })
  const keys = useRef<Record<string, boolean>>({})
  const pos = useRef<{ x: number; z: number }>({ ...useGame.getState().avatarPos })
  const vy = useRef(0)
  const grounded = useRef(true)
  const velocity = useRef(new THREE.Vector2())
  const facing = useRef(0)
  const yaw = useRef(0.9)
  const pitch = useRef(0.18)
  const zoom = useRef(8.4)
  const dragging = useRef(false)
  const lastPointer = useRef({ x: 0, y: 0 })
  const snapCam = useRef(true)
  const saveTimer = useRef(0)
  const nearTimer = useRef(0)
  const prevScreen = useRef(screen)

  const colliders = useMemo<Collider[]>(() => {
    const out: Collider[] = []
    for (const b of buildings) {
      if (b.typeId === 'road') continue
      const def = getBuildingDef(b.typeId)
      if (!def || def.walkable) continue
      const [w, d] = footprintOf(def, b.rotation)
      const minX = (b.x - GRID / 2) * CELL
      const maxX = (b.x + w - GRID / 2) * CELL
      const minZ = (b.z - GRID / 2) * CELL
      const maxZ = (b.z + d - GRID / 2) * CELL
      out.push({ minX, maxX, minZ, maxZ, height: def.height * (1 + (b.tier - 1) * 0.2), id: b.id })
    }
    return out
  }, [buildings])

  // Walkable surfaces (lawns): no collision, but the avatar rides on top.
  const walkables = useMemo(() => {
    const out: { minX: number; maxX: number; minZ: number; maxZ: number; top: number }[] = []
    for (const b of buildings) {
      const def = getBuildingDef(b.typeId)
      if (!def?.walkable) continue
      const [w, d] = footprintOf(def, b.rotation)
      out.push({
        minX: (b.x - GRID / 2) * CELL,
        maxX: (b.x + w - GRID / 2) * CELL,
        minZ: (b.z - GRID / 2) * CELL,
        maxZ: (b.z + d - GRID / 2) * CELL,
        top: def.walkTop ?? 0.15,
      })
    }
    return out
  }, [buildings])

  const stallSpots = useMemo(() => streetStallSpots(buildings), [buildings])

  const blockedAt = (x: number, z: number) => {
    if (x < -HALF + 1.2 || x > HALF - 1.2 || z < -HALF + 1.2 || z > HALF - 1.2) return true
    for (const c of colliders) {
      if (x + RADIUS > c.minX && x - RADIUS < c.maxX && z + RADIUS > c.minZ && z - RADIUS < c.maxZ)
        return true
    }
    return false
  }

  // reset position when (re)entering the city
  useEffect(() => {
    if (screen === 'game' && prevScreen.current !== 'game') {
      pos.current = { ...useGame.getState().avatarPos }
      snapCam.current = true
      velocity.current.set(0, 0)
    }
    prevScreen.current = screen
  }, [screen])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const state = useGame.getState()
      if (state.screen !== 'game' || state.cameraMode !== 'avatar') return
      const el = document.activeElement as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      if (state.modal) return
      const code = e.code
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault()
        keys.current[code] = true
      }
      if (code === 'ShiftLeft' || code === 'ShiftRight') keys.current.Shift = true
      if (code === 'Space' && grounded.current) {
        vy.current = 4.1
        grounded.current = false
      }
      if (code === 'KeyE') {
        const near = state.nearbyBuildingId
        if (near) state.visitBuilding(near)
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      keys.current[e.code] = false
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.current.Shift = false
    }
    const clear = () => {
      keys.current = {}
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', clear)
    }
  }, [])

  useEffect(() => {
    if (screen !== 'game') return
    const el = gl.domElement
    const down = (e: PointerEvent) => {
      if (useGame.getState().cameraMode !== 'avatar' || useGame.getState().modal) return
      if (e.button !== 0 && e.pointerType === 'mouse') return
      dragging.current = true
      lastPointer.current = { x: e.clientX, y: e.clientY }
      el.style.cursor = 'grabbing'
    }
    const move = (e: PointerEvent) => {
      if (!dragging.current) return
      const dx = e.clientX - lastPointer.current.x
      const dy = e.clientY - lastPointer.current.y
      lastPointer.current = { x: e.clientX, y: e.clientY }
      yaw.current -= dx * 0.006
      // Positive pitch = camera above looking down; negative = low camera looking up at the sky.
      pitch.current = Math.max(-1.25, Math.min(1.15, pitch.current + dy * 0.004))
    }
    const up = () => {
      dragging.current = false
      el.style.cursor = ''
    }
    const wheel = (e: WheelEvent) => {
      if (useGame.getState().cameraMode !== 'avatar') return
      e.preventDefault()
      zoom.current = Math.max(4.5, Math.min(15, zoom.current + e.deltaY * 0.008))
    }
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      el.removeEventListener('wheel', wheel)
      el.style.cursor = ''
    }
  }, [gl, screen])

  useFrame((state, dt) => {
    if (!group.current) return
    const gs = useGame.getState()
    const active = gs.screen === 'game' && gs.cameraMode === 'avatar' && !gs.modal
    const dtc = Math.min(0.05, dt)

    let ix = 0
    let iz = 0
    if (active && !gs.conversation) {
      if (keys.current.KeyW || keys.current.ArrowUp) iz += 1
      if (keys.current.KeyS || keys.current.ArrowDown) iz -= 1
      if (keys.current.KeyA || keys.current.ArrowLeft) ix -= 1
      if (keys.current.KeyD || keys.current.ArrowRight) ix += 1
    }
    const running = !!keys.current.Shift
    const maxSpeed = running ? RUN_SPEED : WALK_SPEED
    const forward = new THREE.Vector2(-Math.sin(yaw.current), -Math.cos(yaw.current))
    const right = new THREE.Vector2(Math.cos(yaw.current), -Math.sin(yaw.current))
    const desired = new THREE.Vector2(
      forward.x * iz + right.x * ix,
      forward.y * iz + right.y * ix,
    )
    if (desired.lengthSq() > 0) desired.normalize().multiplyScalar(maxSpeed)

    const smoothing = 1 - Math.exp(-dtc * (desired.lengthSq() > 0 ? 12 : 9))
    velocity.current.lerp(desired, smoothing)

    const nextX = pos.current.x + velocity.current.x * dtc
    const nextZ = pos.current.z + velocity.current.y * dtc
    if (!blockedAt(nextX, pos.current.z)) pos.current.x = nextX
    else velocity.current.x *= 0.15
    if (!blockedAt(pos.current.x, nextZ)) pos.current.z = nextZ
    else velocity.current.y *= 0.15

    vy.current -= 13.5 * dtc
    const jumpY = Math.max(0, (group.current.userData.jumpY ?? 0) + vy.current * dtc)
    if (jumpY <= 0) {
      group.current.userData.jumpY = 0
      grounded.current = true
      vy.current = 0
    } else {
      group.current.userData.jumpY = jumpY
    }
    // Ride up onto walkable surfaces (grass) instead of sinking into them.
    let targetGround = 0
    for (const w of walkables) {
      if (pos.current.x > w.minX && pos.current.x < w.maxX && pos.current.z > w.minZ && pos.current.z < w.maxZ)
        targetGround = Math.max(targetGround, w.top)
    }
    const prevGround = group.current.userData.groundY ?? 0
    const groundY = grounded.current
      ? prevGround + (targetGround - prevGround) * (1 - Math.exp(-12 * dtc))
      : targetGround
    group.current.userData.groundY = groundY
    group.current.position.set(pos.current.x, 0.04 + groundY + (group.current.userData.jumpY ?? 0), pos.current.z)

    const planar = velocity.current.length()
    const moving = planar > 0.15
    if (moving) {
      const targetFacing = Math.atan2(velocity.current.x, velocity.current.y)
      let diff = targetFacing - facing.current
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      facing.current += diff * Math.min(1, dtc * 12)
      group.current.rotation.y = facing.current
    }
    motion.current.speed = Math.min(1, planar / RUN_SPEED + (moving ? 0.18 : 0))
    motion.current.worldSpeed = planar
    motion.current.running = running && moving
    motion.current.grounded = grounded.current
    motion.current.vy = vy.current

    // camera
    if (gs.screen === 'game' && gs.cameraMode === 'avatar') {
      const horizontal = Math.cos(pitch.current) * zoom.current
      const vertical = Math.sin(pitch.current) * zoom.current
      const origin = new THREE.Vector3(pos.current.x, 1.35 + groundY + (group.current.userData.jumpY ?? 0), pos.current.z)
      let camDist = zoom.current
      const dirX = Math.sin(yaw.current)
      const dirZ = Math.cos(yaw.current)
      for (let s = 1.6; s < zoom.current; s += 0.4) {
        const px = pos.current.x + dirX * s
        const pz = pos.current.z + dirZ * s
        const py = origin.y + (vertical / zoom.current) * s
        let hit = false
        for (const c of colliders) {
          if (px > c.minX - 0.2 && px < c.maxX + 0.2 && pz > c.minZ - 0.2 && pz < c.maxZ + 0.2 && py < c.height) {
            hit = true
            break
          }
        }
        if (hit) {
          camDist = Math.max(2.8, s - 0.6)
          break
        }
      }
      const useH = Math.cos(pitch.current) * camDist
      const useV = Math.sin(pitch.current) * camDist
      const desiredCam = new THREE.Vector3(
        pos.current.x + Math.sin(yaw.current) * useH,
        origin.y + useV,
        pos.current.z + Math.cos(yaw.current) * useH,
      )
      if (snapCam.current) {
        camera.position.copy(desiredCam)
        snapCam.current = false
      } else {
        camera.position.lerp(desiredCam, 1 - Math.exp(-dtc * 10))
      }
      if (camera.position.y < 0.35) camera.position.y = 0.35
      // Looking up: raise the look target past the avatar so the view tilts into the sky.
      const lookY = origin.y + 0.1 + Math.max(0, -pitch.current) * 7
      camera.lookAt(origin.x, lookY, origin.z)
    }

    // persist avatar position
    saveTimer.current += dt
    if (saveTimer.current > 0.4 && gs.screen === 'game') {
      saveTimer.current = 0
      setAvatarPos(Math.round(pos.current.x * 100) / 100, Math.round(pos.current.z * 100) / 100)
    }

    // nearest building prompt
    nearTimer.current += dt
    if (nearTimer.current > 0.35 && gs.screen === 'game' && gs.cameraMode === 'avatar') {
      nearTimer.current = 0
      let best: string | null = null
      let bestDist = 3.4
      for (const c of colliders) {
        const dx = Math.max(c.minX - pos.current.x, 0, pos.current.x - c.maxX)
        const dz = Math.max(c.minZ - pos.current.z, 0, pos.current.z - c.maxZ)
        const dist = Math.hypot(dx, dz)
        if (dist < bestDist) {
          bestDist = dist
          best = c.id
        }
      }
      if (best !== gs.nearbyBuildingId) setNearby(best)
      // Street-food stalls: walk up and eat.
      let stallBest: { key: string; name: string } | null = null
      let stallDist = 2.6
      for (const sp of stallSpots) {
        const d = Math.hypot(sp.x - pos.current.x, sp.z - pos.current.z)
        if (d < stallDist) {
          stallDist = d
          stallBest = { key: sp.key, name: sp.name }
        }
      }
      if (stallBest?.key !== gs.nearbyStall?.key) setNearbyStall(stallBest)
    }
    if (gs.cameraMode !== 'avatar' && gs.nearbyBuildingId) setNearby(null)
    if (gs.cameraMode !== 'avatar' && gs.nearbyStall) setNearbyStall(null)
  })

  useEffect(() => {
    return () => {
      const p = useGame.getState().avatarPos
      setAvatarPos(p.x, p.z)
    }
  }, [setAvatarPos])

  if (screen !== 'game') return null

  return (
    <group ref={group} position={[pos.current.x, 0.04, pos.current.z]} rotation={[0, facing.current, 0]}>
      <Avatar config={avatar} motion={motion} />
      <pointLight position={[0, 2.15, 0.7]} intensity={18} distance={8} decay={1.7} color="#cfeeff" />
      <pointLight position={[0, 2.5, -1.15]} intensity={14} distance={7.5} decay={1.7} color="#7fd8ff" />
    </group>
  )
}
