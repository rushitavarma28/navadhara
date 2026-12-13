import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useGame, canPlaceBuilding } from '../game/store'
import { CELL, GRID, WORLD } from '../game/constants'
import { footprintOf, getBuildingDef } from '../game/catalog'
import { worldToCell } from '../game/sim'
import type { PlacedBuilding } from '../game/types'

interface GhostInfo {
  x: number
  z: number
  valid: boolean
  reason: string
}

function buildingAt(buildings: PlacedBuilding[], x: number, z: number) {
  for (const b of buildings) {
    if (b.typeId === 'road') {
      if (b.x === x && b.z === z) return b
      continue
    }
    const def = getBuildingDef(b.typeId)
    if (!def) continue
    const [w, d] = footprintOf(def, b.rotation)
    if (x >= b.x && x < b.x + w && z >= b.z && z < b.z + d) return b
  }
  return null
}

export function CityInteraction() {
  const { camera, gl } = useThree()
  const buildings = useGame((s) => s.buildings)
  const resources = useGame((s) => s.resources)
  const stage = useGame((s) => s.stage)
  const selectedTypeId = useGame((s) => s.selectedTypeId)
  const rotation = useGame((s) => s.buildRotation)
  const screen = useGame((s) => s.screen)
  const cameraMode = useGame((s) => s.cameraMode)
  const placeBuilding = useGame((s) => s.placeBuilding)
  const selectBuilding = useGame((s) => s.selectBuilding)
  const setBuildRotation = useGame((s) => s.setBuildRotation)
  const cancelBuild = useGame((s) => s.cancelBuild)
  const setGhost = useGame((s) => s.setGhost)
  const ghost = useGame((s) => s.ghost)

  const pointer = useRef<{ x: number; y: number } | null>(null)
  const downPos = useRef<{ x: number; y: number } | null>(null)
  const moved = useRef(false)
  const raycaster = useMemo(() => new THREE.Raycaster(), [])
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), [])
  const hit = useMemo(() => new THREE.Vector3(), [])
  const ringRef = useRef<THREE.Mesh>(null)
  const beamRef = useRef<THREE.Mesh>(null)
  const [localGhost, setLocalGhost] = useState<GhostInfo | null>(null)

  const def = selectedTypeId ? getBuildingDef(selectedTypeId) : null
  const active = screen === 'game' && cameraMode === 'orbit' && !!def

  const pickCell = (clientX: number, clientY: number) => {
    const rect = gl.domElement.getBoundingClientRect()
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    )
    raycaster.setFromCamera(ndc, camera)
    if (!raycaster.ray.intersectPlane(plane, hit)) return null
    const cx = hit.x / CELL + GRID / 2 - 0.5
    const cz = hit.z / CELL + GRID / 2 - 0.5
    return { cx, cz }
  }

  const computeGhost = (clientX: number, clientY: number): GhostInfo | null => {
    if (!def) return null
    const p = pickCell(clientX, clientY)
    if (!p) return null
    const [fw, fd] = footprintOf(def, rotation)
    const x = Math.round(p.cx - (fw - 1) / 2)
    const z = Math.round(p.cz - (fd - 1) / 2)
    let valid = true
    let reason = ''
    if (def.stage > stage) {
      valid = false
      reason = `Unlocks at stage ${def.stage}`
    } else if (resources.credits < def.costCredits) {
      valid = false
      reason = `Need ₹${Math.ceil(def.costCredits - resources.credits)} more`
    } else if (resources.materials < def.costMaterials) {
      valid = false
      reason = `Need ${Math.ceil(def.costMaterials - resources.materials)} more materials`
    } else {
      const check = canPlaceBuilding(buildings, def.id, x, z, rotation)
      valid = check.ok
      reason = check.reason ?? ''
    }
    return { x, z, valid, reason }
  }

  useEffect(() => {
    if (screen !== 'game') return
    const el = gl.domElement
    const onMove = (e: PointerEvent) => {
      pointer.current = { x: e.clientX, y: e.clientY }
      if (downPos.current) {
        const dx = e.clientX - downPos.current.x
        const dy = e.clientY - downPos.current.y
        if (Math.hypot(dx, dy) > 6) moved.current = true
      }
    }
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return
      downPos.current = { x: e.clientX, y: e.clientY }
      moved.current = false
    }
    const onUp = (e: PointerEvent) => {
      if (!downPos.current || moved.current) {
        downPos.current = null
        return
      }
      downPos.current = null
      const state = useGame.getState()
      if (state.screen !== 'game' || state.cameraMode !== 'orbit' || state.modal) return
      if (state.selectedTypeId) {
        const g = computeGhost(e.clientX, e.clientY)
        if (!g) return
        const res = state.placeBuilding(g.x, g.z, state.selectedTypeId, state.buildRotation)
        if (!res.ok && res.reason) {
          state.notify('warning', 'Cannot build here', res.reason)
        }
      } else {
        const p = pickCell(e.clientX, e.clientY)
        if (!p) return
        const cell = worldToCell(hit.x, hit.z)
        const b = buildingAt(state.buildings, cell.x, cell.z)
        state.selectBuilding(b ? b.id : null)
      }
    }
    const onLeave = () => {
      pointer.current = null
      setLocalGhost(null)
      setGhost(null)
    }
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointerleave', onLeave)
    return () => {
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointerleave', onLeave)
    }
  }, [gl, screen, camera, buildings, resources, stage, selectedTypeId, rotation, def])

  useEffect(() => {
    if (!active) {
      setLocalGhost(null)
      setGhost(null)
    }
  }, [active, setGhost])

  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      if (useGame.getState().screen !== 'game') return
      const el = document.activeElement as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return
      if (e.code === 'KeyR') {
        setBuildRotation((useGame.getState().buildRotation + 1) % 4)
        e.preventDefault()
      }
      if (e.code === 'Escape') {
        cancelBuild()
        selectBuilding(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, setBuildRotation, cancelBuild, selectBuilding])

  useFrame((state) => {
    if (!active || !pointer.current || !def) {
      if (localGhost) {
        setLocalGhost(null)
        setGhost(null)
      }
      return
    }
    const g = computeGhost(pointer.current.x, pointer.current.y)
    if (!g) {
      if (localGhost) {
        setLocalGhost(null)
        setGhost(null)
      }
      return
    }
    if (!localGhost || localGhost.x !== g.x || localGhost.z !== g.z || localGhost.valid !== g.valid) {
      setLocalGhost(g)
      setGhost(g)
    }
    const t = state.clock.elapsedTime
    if (ringRef.current) {
      ringRef.current.rotation.z = t * 0.6
      const mat = ringRef.current.material as THREE.MeshBasicMaterial
      if (mat) mat.opacity = 0.35 + Math.sin(t * 3) * 0.15
    }
    if (beamRef.current) {
      const mat = beamRef.current.material as THREE.MeshBasicMaterial
      if (mat) mat.opacity = 0.04 + Math.sin(t * 2) * 0.02
    }
  })

  const ghostGeom = useMemo(() => {
    if (!def) return null
    const [w, d] = footprintOf(def, rotation)
    const width = w * CELL - 0.5
    const depth = d * CELL - 0.5
    const height = Math.max(2, def.height)
    const box = new THREE.BoxGeometry(width * 0.72, height, depth * 0.72)
    const edges = new THREE.EdgesGeometry(box)
    box.dispose()
    return { width, depth, height, edges }
  }, [def, rotation])

  const center = useMemo(() => {
    if (!def || !localGhost) return null
    const [w, d] = footprintOf(def, rotation)
    return {
      x: (localGhost.x + w / 2 - GRID / 2) * CELL,
      z: (localGhost.z + d / 2 - GRID / 2) * CELL,
    }
  }, [def, localGhost, rotation])

  if (!active || !def || !localGhost || !ghostGeom || !center) return null

  const color = localGhost.valid ? '#2dffb3' : '#ff4d6d'
  return (
    <group position={[center.x, 0, center.z]} rotation={[0, rotation * (Math.PI / 2), 0]}>
      <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[ghostGeom.width, ghostGeom.depth]} />
        <meshBasicMaterial color={color} transparent opacity={0.13} depthWrite={false} toneMapped={false} />
      </mesh>
      <lineSegments position={[0, 0.08, 0]}>
        <primitive object={ghostGeom.edges} attach="geometry" />
        <lineBasicMaterial color={color} transparent opacity={0.9} toneMapped={false} />
      </lineSegments>
      <mesh position={[0, ghostGeom.height / 2, 0]}>
        <boxGeometry args={[ghostGeom.width * 0.72, ghostGeom.height, ghostGeom.depth * 0.72]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.055}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
      <mesh
        ref={ringRef}
        position={[0, 0.12, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[Math.min(ghostGeom.width, ghostGeom.depth) * 0.3, Math.min(ghostGeom.width, ghostGeom.depth) * 0.34, 32]} />
        <meshBasicMaterial color={color} transparent opacity={0.5} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh ref={beamRef} position={[0, ghostGeom.height * 0.5, 0]}>
        <cylinderGeometry args={[0.035, 0.035, ghostGeom.height, 6]} />
        <meshBasicMaterial color={color} transparent opacity={0.05} toneMapped={false} depthWrite={false} />
      </mesh>
      {[
        [-ghostGeom.width / 2, -ghostGeom.depth / 2],
        [ghostGeom.width / 2, -ghostGeom.depth / 2],
        [-ghostGeom.width / 2, ghostGeom.depth / 2],
        [ghostGeom.width / 2, ghostGeom.depth / 2],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.2, z]}>
          <boxGeometry args={[0.35, 0.35, 0.35]} />
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

export function SelectionMarker() {
  const selectedId = useGame((s) => s.selectedBuildingId)
  const buildings = useGame((s) => s.buildings)
  const screen = useGame((s) => s.screen)
  const group = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Mesh>(null)
  const data = useMemo(() => {
    const b = buildings.find((x) => x.id === selectedId)
    if (!b) return null
    const def = getBuildingDef(b.typeId)
    if (!def) return null
    const [w, d] = footprintOf(def, b.rotation)
    return {
      x: (b.x + w / 2 - GRID / 2) * CELL,
      z: (b.z + d / 2 - GRID / 2) * CELL,
      width: w * CELL,
      depth: d * CELL,
      height: def.height * (1 + (b.tier - 1) * 0.2),
    }
  }, [selectedId, buildings])

  useFrame((state) => {
    if (group.current) {
      const s = 1 + Math.sin(state.clock.elapsedTime * 2.4) * 0.035
      group.current.scale.set(s, 1, s)
    }
    if (ring.current) ring.current.rotation.z = state.clock.elapsedTime * 0.5
  })

  if (!data || screen !== 'game') return null
  return (
    <group ref={group} position={[data.x, 0, data.z]}>
      {[
        [-data.width / 2, -data.depth / 2],
        [data.width / 2, -data.depth / 2],
        [-data.width / 2, data.depth / 2],
        [data.width / 2, data.depth / 2],
      ].map(([x, z], i) => (
        <group key={i} position={[x, 0.25, z]}>
          <mesh>
            <boxGeometry args={[0.9, 0.5, 0.12]} />
            <meshBasicMaterial color="#ffd24d" toneMapped={false} />
          </mesh>
          <mesh rotation={[0, Math.PI / 2, 0]}>
            <boxGeometry args={[0.9, 0.5, 0.12]} />
            <meshBasicMaterial color="#ffd24d" toneMapped={false} />
          </mesh>
        </group>
      ))}
      <mesh ref={ring} position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[Math.min(data.width, data.depth) * 0.3, Math.min(data.width, data.depth) * 0.34, 32]} />
        <meshBasicMaterial color="#ffd24d" transparent opacity={0.7} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh position={[0, data.height * 0.5, 0]}>
        <cylinderGeometry args={[0.03, 0.03, data.height, 5]} />
        <meshBasicMaterial color="#ffd24d" transparent opacity={0.12} toneMapped={false} depthWrite={false} />
      </mesh>
    </group>
  )
}
