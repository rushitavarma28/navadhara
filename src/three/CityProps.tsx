import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { CELL, GRID, WORLD } from '../game/constants'
import { getBuildingDef, footprintOf } from '../game/catalog'
import type { PlacedBuilding } from '../game/types'
import { useGame } from '../game/store'
import { dayLight } from '../game/sim'
import { getBillboardMaterial } from './materials'
import { getGroundTexture } from './textures'
import { matBody, matNeon } from './materials'

const dummy = new THREE.Object3D()

function roadAndOccupancy(buildings: PlacedBuilding[]) {
  const roads = new Set<string>()
  const occupied = new Set<string>()
  for (const b of buildings) {
    if (b.typeId === 'road') {
      roads.add(`${b.x},${b.z}`)
      occupied.add(`${b.x},${b.z}`)
      continue
    }
    const def = getBuildingDef(b.typeId)
    if (!def) continue
    const [w, d] = footprintOf(def, b.rotation)
    for (let x = 0; x < w; x++)
      for (let z = 0; z < d; z++) occupied.add(`${b.x + x},${b.z + z}`)
  }
  return { roads, occupied }
}

function worldOf(x: number, z: number) {
  return {
    x: (x - GRID / 2 + 0.5) * CELL,
    z: (z - GRID / 2 + 0.5) * CELL,
  }
}

export function CityPlatform() {
  const ground = getGroundTexture()
  return (
    <group>
      {/* outer city floor so the district never floats in a void */}
      <mesh position={[0, -2.55, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[WORLD * 3, WORLD * 3]} />
        <meshStandardMaterial
          color="#0a1828"
          roughness={0.92}
          metalness={0.2}
          emissive="#061523"
          emissiveIntensity={0.35}
        />
      </mesh>
      <mesh position={[0, -1.15, 0]} receiveShadow>
        <boxGeometry args={[WORLD + 10, 2.3, WORLD + 10]} />
        <meshStandardMaterial color="#2e2117" roughness={0.95} metalness={0.05} />
      </mesh>
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[WORLD, WORLD]} />
        <meshStandardMaterial
          map={ground}
          color="#eafff2"
          roughness={0.95}
          metalness={0.02}
          emissive="#10331f"
          emissiveIntensity={0.85}
        />
      </mesh>
      {/* platform rim */}
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}-${sz}`} position={[(sx * (WORLD + 6)) / 2, -0.3, (sz * (WORLD + 6)) / 2]}>
            <boxGeometry args={[WORLD + 6, 0.16, WORLD + 6]} />
            <meshBasicMaterial color="#0a1420" />
          </mesh>
        )),
      )}
      <mesh position={[0, -0.03, WORLD / 2 + 0.15]}>
        <boxGeometry args={[WORLD + 2, 0.12, 0.18]} />
        <primitive object={matNeon('#22e3ff')} attach="material" />
      </mesh>
      <mesh position={[0, -0.03, -WORLD / 2 - 0.15]}>
        <boxGeometry args={[WORLD + 2, 0.12, 0.18]} />
        <primitive object={matNeon('#8b5cff')} attach="material" />
      </mesh>
      <mesh position={[WORLD / 2 + 0.15, -0.03, 0]}>
        <boxGeometry args={[0.18, 0.12, WORLD + 2]} />
        <primitive object={matNeon('#ff3d9a')} attach="material" />
      </mesh>
      <mesh position={[-WORLD / 2 - 0.15, -0.03, 0]}>
        <boxGeometry args={[0.18, 0.12, WORLD + 2]} />
        <primitive object={matNeon('#22e3ff')} attach="material" />
      </mesh>
      {/* underglow */}
      <mesh position={[0, -2.4, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[WORLD + 26, WORLD + 26]} />
        <meshBasicMaterial color="#0a2238" transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
    </group>
  )
}

export function StreetTrees({ buildings }: { buildings: PlacedBuilding[] }) {
  const trunkRef = useRef<THREE.InstancedMesh>(null)
  const leafRef = useRef<THREE.InstancedMesh>(null)
  const glowRef = useRef<THREE.InstancedMesh>(null)

  const spots = useMemo(() => {
    const { roads, occupied } = roadAndOccupancy(buildings)
    const out: { x: number; z: number; s: number; color: string }[] = []
    for (const key of roads) {
      const [x, z] = key.split(',').map(Number)
      if (x % 3 === 2 || z % 3 === 2) continue
      if ((x * 7 + z * 13) % 9 !== 0) continue
      const neighbors = [
        { dx: 0, dz: -1 },
        { dx: 0, dz: 1 },
        { dx: -1, dz: 0 },
        { dx: 1, dz: 0 },
      ]
      const open = neighbors.filter((n) => !roads.has(`${x + n.dx},${z + n.dz}`) && !occupied.has(`${x + n.dx},${z + n.dz}`))
      if (!open.length) continue
      const n = open[(x + z) % open.length]
      const c = worldOf(x, z)
      out.push({
        x: c.x + n.dx * (CELL / 2 - 0.25),
        z: c.z + n.dz * (CELL / 2 - 0.25),
        s: 0.8 + ((x * 5 + z * 3) % 5) * 0.08,
        color: ['#2fae74', '#3dbb7f', '#1f9c72', '#5ecf8c'][(x + z) % 4],
      })
      if (out.length > 46) break
    }
    return out
  }, [buildings])

  useLayoutEffect(() => {
    if (!trunkRef.current || !leafRef.current || !glowRef.current) return
    spots.forEach((p, i) => {
      dummy.position.set(p.x, 0, p.z)
      dummy.scale.setScalar(p.s)
      dummy.rotation.set(0, 0, 0)
      dummy.updateMatrix()
      trunkRef.current!.setMatrixAt(i, dummy.matrix)
      dummy.position.y = 2.15 * p.s
      dummy.scale.setScalar(p.s)
      dummy.updateMatrix()
      leafRef.current!.setMatrixAt(i, dummy.matrix)
      leafRef.current!.setColorAt(i, new THREE.Color(p.color))
      dummy.position.y = 2.1 * p.s
      dummy.scale.setScalar(1.08 * p.s)
      dummy.updateMatrix()
      glowRef.current!.setMatrixAt(i, dummy.matrix)
    })
    trunkRef.current.instanceMatrix.needsUpdate = true
    leafRef.current.instanceMatrix.needsUpdate = true
    leafRef.current.instanceColor && (leafRef.current.instanceColor.needsUpdate = true)
    glowRef.current.instanceMatrix.needsUpdate = true
  }, [spots])

  if (!spots.length) return null
  return (
    <group>
      <instancedMesh ref={trunkRef} args={[undefined, undefined, spots.length]} castShadow>
        <cylinderGeometry args={[0.1, 0.16, 1.7, 6]} />
        <meshStandardMaterial color="#3a2a1f" roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={leafRef} args={[undefined, undefined, spots.length]} castShadow>
        <icosahedronGeometry args={[0.95, 1]} />
        <meshStandardMaterial color="#ffffff" roughness={0.85} metalness={0.02} />
      </instancedMesh>
      <instancedMesh ref={glowRef} args={[undefined, undefined, spots.length]}>
        <icosahedronGeometry args={[1.02, 1]} />
        <meshBasicMaterial color="#22e3ff" transparent opacity={0.06} depthWrite={false} toneMapped={false} />
      </instancedMesh>
    </group>
  )
}

export function StreetLights({ buildings }: { buildings: PlacedBuilding[] }) {
  const poles = useRef<THREE.InstancedMesh>(null)
  const heads = useRef<THREE.InstancedMesh>(null)
  const glows = useRef<THREE.InstancedMesh>(null)
  const headMat = useRef<THREE.MeshBasicMaterial>(null)
  const glowMat = useRef<THREE.MeshBasicMaterial>(null)
  const lampOff = useMemo(() => new THREE.Color('#6b6252'), [])
  const lampOn = useMemo(() => new THREE.Color('#ffe2a8'), [])
  const tmpColor = useMemo(() => new THREE.Color(), [])

  // Street lights stay off in daylight and switch on as the sun sets.
  useFrame(() => {
    const gs = useGame.getState()
    const night = 1 - dayLight(gs.clock)
    const on = Math.max(0, Math.min(1, (night - 0.35) / 0.45))
    if (headMat.current) headMat.current.color.copy(tmpColor.copy(lampOff).lerp(lampOn, on))
    if (glowMat.current) glowMat.current.opacity = on * 0.26
  })

  const spots = useMemo(() => {
    const { roads } = roadAndOccupancy(buildings)
    const out: { x: number; z: number; dir: number }[] = []
    for (const key of roads) {
      const [x, z] = key.split(',').map(Number)
      if ((x + z) % 5 !== 0) continue
      const hasN = roads.has(`${x},${z - 1}`)
      const hasS = roads.has(`${x},${z + 1}`)
      const hasE = roads.has(`${x + 1},${z}`)
      const hasW = roads.has(`${x - 1},${z}`)
      if (hasN && hasS && hasE && hasW) continue
      const c = worldOf(x, z)
      out.push({ x: c.x, z: c.z, dir: hasE ? -1 : hasW ? 1 : hasN ? 1 : -1 })
      if (out.length > 44) break
    }
    return out
  }, [buildings])

  useLayoutEffect(() => {
    if (!poles.current || !heads.current || !glows.current) return
    spots.forEach((p, i) => {
      dummy.position.set(p.x, 2.6, p.z)
      dummy.scale.set(1, 1, 1)
      dummy.rotation.set(0, 0, 0)
      dummy.updateMatrix()
      poles.current!.setMatrixAt(i, dummy.matrix)
      dummy.position.set(p.x + p.dir * 0.75, 5.25, p.z)
      dummy.updateMatrix()
      heads.current!.setMatrixAt(i, dummy.matrix)
      dummy.scale.set(1.5, 1.5, 1.5)
      dummy.updateMatrix()
      glows.current!.setMatrixAt(i, dummy.matrix)
    })
    poles.current.instanceMatrix.needsUpdate = true
    heads.current.instanceMatrix.needsUpdate = true
    glows.current.instanceMatrix.needsUpdate = true
  }, [spots])

  return (
    <group>
      <instancedMesh ref={poles} args={[undefined, undefined, Math.max(1, spots.length)]}>
        <cylinderGeometry args={[0.06, 0.09, 5.2, 6]} />
        <meshStandardMaterial color="#39424f" roughness={0.4} metalness={0.8} />
      </instancedMesh>
      <instancedMesh ref={heads} args={[undefined, undefined, Math.max(1, spots.length)]}>
        <boxGeometry args={[0.9, 0.1, 0.28]} />
        <meshBasicMaterial ref={headMat} color="#ffe2a8" toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={glows} args={[undefined, undefined, Math.max(1, spots.length)]}>
        <sphereGeometry args={[0.28, 8, 8]} />
        <meshBasicMaterial ref={glowMat} color="#ffd9a0" transparent opacity={0.22} depthWrite={false} toneMapped={false} />
      </instancedMesh>
    </group>
  )
}

export interface StallSpot {
  x: number
  z: number
  rot: number
  tone: { cloth: string; neon: string; goods: string }
  seed: number
  key: string
  name: string
}

const STALL_NAMES = [
  'Dosa Corner',
  'Chai Point',
  'Vada Pav Stall',
  'Samosa Cart',
  'Juice Wala',
  'Momos Cart',
  'Pani Puri Stand',
  'Kebab Roll Stall',
]

/** Street-food stall positions beside roads (shared by rendering + walk-mode interaction). */
export function streetStallSpots(buildings: PlacedBuilding[]): StallSpot[] {
  {
    const { roads, occupied } = roadAndOccupancy(buildings)
    const dirs = [
      { dx: 0, dz: -1 },
      { dx: 0, dz: 1 },
      { dx: -1, dz: 0 },
      { dx: 1, dz: 0 },
    ]
    const palette = [
      { cloth: '#ffb14d', neon: '#ff8a3d', goods: '#e4b36a' },
      { cloth: '#39d6c0', neon: '#2dffb3', goods: '#8fe4c8' },
      { cloth: '#ff5fa8', neon: '#ff3d9a', goods: '#f2b6cd' },
      { cloth: '#7f8dff', neon: '#8b5cff', goods: '#c7c2ff' },
    ]
    const out: StallSpot[] = []
    const keys = [...roads].sort()
    for (const key of keys) {
      const [x, z] = key.split(',').map(Number)
      if ((x * 13 + z * 7) % 19 !== 0) continue
      const open = dirs.filter(
        (n) => !roads.has(`${x + n.dx},${z + n.dz}`) && !occupied.has(`${x + n.dx},${z + n.dz}`),
      )
      if (!open.length) continue
      const n = open[(x + z) % open.length]
      const c = worldOf(x, z)
      out.push({
        x: c.x + n.dx * (CELL / 2 - 0.35),
        z: c.z + n.dz * (CELL / 2 - 0.35),
        rot: n.dx !== 0 ? Math.PI / 2 : 0,
        tone: palette[(x + z) % palette.length],
        seed: x * 5 + z * 3,
        key: `stall-${x}-${z}-${out.length}`,
        name: STALL_NAMES[out.length % STALL_NAMES.length],
      })
      if (out.length >= 14) break
    }
    return out
  }
}

export function StreetBazaar({ buildings }: { buildings: PlacedBuilding[] }) {
  const spots = useMemo(() => streetStallSpots(buildings), [buildings])

  return (
    <group>
      {spots.map((s) => (
        <group key={s.seed} position={[s.x, 0, s.z]} rotation={[0, s.rot, 0]}>
          {/* counter */}
          <mesh position={[0, 0.42, 0]} castShadow>
            <boxGeometry args={[1.55, 0.8, 0.78]} />
            <meshStandardMaterial color="#2b2118" roughness={0.8} metalness={0.12} />
          </mesh>
          <mesh position={[0, 0.84, 0]}>
            <boxGeometry args={[1.6, 0.07, 0.84]} />
            <primitive object={matBody('#d9c7a6', 0.72, 0.05)} attach="material" />
          </mesh>
          {/* goods */}
          <mesh position={[-0.42, 0.97, 0.05]} scale={[1, 0.7, 1]}>
            <sphereGeometry args={[0.2, 8, 7]} />
            <primitive object={matBody(s.tone.goods, 0.88, 0.02)} attach="material" />
          </mesh>
          <mesh position={[0.4, 0.94, -0.02]}>
            <boxGeometry args={[0.34, 0.16, 0.3]} />
            <primitive object={matBody('#7a4e26', 0.9, 0.05)} attach="material" />
          </mesh>
          {/* awning */}
          <mesh position={[0, 2.12, 0]}>
            <boxGeometry args={[1.95, 0.08, 1.22]} />
            <primitive object={matBody(s.tone.cloth, 0.76, 0.05)} attach="material" />
          </mesh>
          <mesh position={[0, 2.02, 0.62]} rotation={[0.24, 0, 0]}>
            <boxGeometry args={[1.95, 0.04, 0.3]} />
            <primitive object={matBody(s.tone.cloth, 0.78, 0.04)} attach="material" />
          </mesh>
          {[-0.82, 0.82].map((x) =>
            [-0.5, 0.5].map((z) => (
              <mesh key={`${x}-${z}`} position={[x, 1.1, z]} castShadow>
                <boxGeometry args={[0.055, 2.2, 0.055]} />
                <primitive object={matBody('#3b4048', 0.45, 0.7)} attach="material" />
              </mesh>
            )),
          )}
          {/* neon front strip + hanging bulbs */}
          <mesh position={[0, 1.98, 0.63]}>
            <boxGeometry args={[1.7, 0.035, 0.035]} />
            <primitive object={matNeon(s.tone.neon)} attach="material" />
          </mesh>
          {[-1, 0, 1].map((i) => (
            <mesh key={i} position={[i * 0.56, 1.83, 0.54]}>
              <sphereGeometry args={[0.045, 6, 6]} />
              <primitive object={matNeon(i === 1 ? '#ffe3a8' : s.tone.neon)} attach="material" />
            </mesh>
          ))}
          {/* crates + stool */}
          <mesh position={[0.9, 0.16, 0.36]} rotation={[0, 0.3, 0]}>
            <boxGeometry args={[0.3, 0.3, 0.3]} />
            <primitive object={matBody('#6f4a2c', 0.9, 0.04)} attach="material" />
          </mesh>
          <mesh position={[-0.95, 0.22, 0.35]}>
            <cylinderGeometry args={[0.16, 0.16, 0.42, 8]} />
            <primitive object={matBody('#2d3138', 0.6, 0.4)} attach="material" />
          </mesh>
        </group>
      ))}
    </group>
  )
}

export function CityBillboards() {
  const refs = useRef<THREE.Group[]>([])
  const ads = [
    { pos: [22, 8.5, 24] as [number, number, number], rot: -0.7, w: 8, i: 0 },
    { pos: [-25, 9.5, -18] as [number, number, number], rot: 2.2, w: 8.4, i: 4 },
    { pos: [30, 11, -28] as [number, number, number], rot: 2.6, w: 7, i: 2 },
  ]
  useFrame((state) => {
    refs.current.forEach((g, i) => {
      if (!g) return
      const s = 1 + Math.sin(state.clock.elapsedTime * 1.4 + i * 2) * 0.012
      g.scale.set(s, s, 1)
    })
  })
  return (
    <group>
      {ads.map((ad, i) => {
        const mat = getBillboardMaterial(ad.i)
        return (
          <group key={i} position={ad.pos} rotation={[0, ad.rot, 0]}>
            <mesh position={[0, 0, -0.2]}>
              <boxGeometry args={[ad.w + 0.4, ad.w / 2 + 0.4, 0.35]} />
              <primitive object={matBody('#0b101a', 0.6, 0.5)} attach="material" />
            </mesh>
            <group
              ref={(el) => {
                if (el) refs.current[i] = el
              }}
            >
              <mesh>
                <planeGeometry args={[ad.w, ad.w / 2]} />
                <primitive object={mat} attach="material" />
              </mesh>
            </group>
            <mesh position={[-ad.w / 2 - 0.25, 0, 0]}>
              <boxGeometry args={[0.08, ad.w / 2 + 0.5, 0.3]} />
              <primitive object={matNeon('#22e3ff')} attach="material" />
            </mesh>
            <mesh position={[ad.w / 2 + 0.25, 0, 0]}>
              <boxGeometry args={[0.08, ad.w / 2 + 0.5, 0.3]} />
              <primitive object={matNeon('#ff3d9a')} attach="material" />
            </mesh>
            {/* twin support poles running from the ground up into the panel back */}
            {[-1, 1].map((s) => (
              <group key={s}>
                <mesh position={[s * ad.w * 0.32, (-ad.pos[1] - ad.w / 4 + 0.4) / 2, -0.42]} castShadow>
                  <boxGeometry args={[0.3, ad.pos[1] - ad.w / 4 + 0.4, 0.3]} />
                  <primitive object={matBody('#2a3543', 0.4, 0.8)} attach="material" />
                </mesh>
                <mesh position={[s * ad.w * 0.32, -ad.pos[1] + 0.25, -0.42]}>
                  <boxGeometry args={[0.95, 0.5, 0.95]} />
                  <primitive object={matBody('#4a5560', 0.9, 0.05)} attach="material" />
                </mesh>
              </group>
            ))}
            {/* cross brace between the poles */}
            <mesh position={[0, -ad.pos[1] * 0.55, -0.42]}>
              <boxGeometry args={[ad.w * 0.64, 0.14, 0.14]} />
              <primitive object={matBody('#2a3543', 0.4, 0.8)} attach="material" />
            </mesh>
            <mesh position={[0, ad.w / 4 + 0.1, 0]}>
              <boxGeometry args={[ad.w * 0.7, 0.06, 0.06]} />
              <primitive object={matNeon('#22e3ff')} attach="material" />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

export function Skybridges() {
  const stage = useGame((s) => s.stage)
  if (stage < 3) return null
  return (
    <group>
      {/* futurist skybridge between two central blocks */}
      <group position={[0, 16, -6]} rotation={[0, 0.35, 0]}>
        <mesh>
          <boxGeometry args={[26, 1.2, 2.2]} />
          <meshStandardMaterial color="#18263b" roughness={0.3} metalness={0.65} transparent opacity={0.9} />
        </mesh>
        <mesh position={[0, 0.62, 0]}>
          <boxGeometry args={[26, 0.8, 2.0]} />
          <meshStandardMaterial color="#3ac8e0" transparent opacity={0.15} emissive="#22e3ff" emissiveIntensity={0.3} />
        </mesh>
        <mesh position={[0, -0.64, 0]}>
          <boxGeometry args={[25.4, 0.08, 0.08]} />
          <primitive object={matNeon('#22e3ff')} attach="material" />
        </mesh>
      </group>
    </group>
  )
}
