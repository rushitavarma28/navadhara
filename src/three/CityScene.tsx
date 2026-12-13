import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useGame } from '../game/store'
import { dayLight } from '../game/sim'
import { getBuildingDef, footprintOf } from '../game/catalog'
import { CELL, GRID, WORLD, HALF } from '../game/constants'
import { FESTIVAL_MAP } from '../game/festivals'
import type { PlacedBuilding } from '../game/types'
import { BuildingModel } from './BuildingModels'
import { Roads } from './Roads'
import {
  CityBillboards,
  CityPlatform,
  Skybridges,
  StreetBazaar,
  StreetLights,
  StreetTrees,
} from './CityProps'
import { CityCamera } from './CityCamera'
import { CityInteraction, SelectionMarker } from './CityInteraction'
import { PlayerController } from './PlayerController'
import { getEnvironmentTexture } from './textures'
import { matNeon, updateCityLighting } from './materials'

function hashString(str: string) {
  let h = 0
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0
  return Math.abs(h)
}

export function CityScene() {
  const screen = useGame((s) => s.screen)
  const buildings = useGame((s) => s.buildings)
  const settings = useGame((s) => s.settings)
  const buildOpen = useGame((s) => s.buildOpen)

  const cityBuildings = useMemo(() => {
    return buildings
      .filter((b) => b.typeId !== 'road')
      .map((b) => {
        const def = getBuildingDef(b.typeId)
        if (!def) return null
        const [w, d] = footprintOf(def, b.rotation)
        return {
          b,
          def,
          x: (b.x + w / 2 - GRID / 2) * CELL,
          z: (b.z + d / 2 - GRID / 2) * CELL,
          seed: hashString(b.id),
        }
      })
      .filter((x): x is NonNullable<typeof x> => !!x)
  }, [buildings])

  if (screen !== 'game' && screen !== 'intro') return null

  return (
    <>
      <CityEnvironment />
      <CitySky />
      <CityPlatform />
      <Roads buildings={buildings} />
      <BuildGrid visible={settings.showGrid && buildOpen} />
      <DistantSkyline />
      <StreetTrees buildings={buildings} />
      <StreetLights buildings={buildings} />
      <StreetBazaar buildings={buildings} />
      <CityBillboards />
      <Skybridges />
      <MetroLine buildings={buildings} />
      <Pedestrians buildings={buildings} />
      <Traffic buildings={buildings} />
      <Drones />
      <FestivalLayer />
      <RainLayer />
      <CityLights />
      {cityBuildings.map(({ b, def, x, z, seed }) => (
        <group
          key={b.id}
          position={[x, 0, z]}
          rotation={[0, (b.rotation * Math.PI) / 2, 0]}
        >
          <BuildingModel def={def} tier={b.tier} seed={seed} />
        </group>
      ))}
      <SelectionMarker />
      <CityCamera />
      <CityInteraction />
      <PlayerController />
    </>
  )
}

/* ───────────────────────────────── lighting & sky ───────────────────────────── */

function CityLights() {
  const ambient = useRef<THREE.AmbientLight>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const sun = useRef<THREE.DirectionalLight>(null)
  const warm = useRef<THREE.PointLight>(null)
  const clock = useRef(0)
  const lastNight = useRef(-1)

  useFrame((_, dt) => {
    clock.current += dt
    const gs = useGame.getState()
    const day = dayLight(gs.clock)
    const night = 1 - day
    const rainy = gs.weather === 'rain' ? 0.62 : gs.weather === 'cloudy' ? 0.82 : 1
    if (ambient.current) ambient.current.intensity = 0.18 + day * 0.55 * rainy + night * 0.12
    if (hemi.current) {
      hemi.current.intensity = 0.25 + day * 0.7
      hemi.current.color.set(day > 0.5 ? '#cfe9ff' : '#2c3d65')
      hemi.current.groundColor.set(day > 0.5 ? '#33414a' : '#0a1524')
    }
    if (sun.current) {
      sun.current.intensity = 0.15 + day * 1.55 * rainy
      sun.current.color.set(day > 0.45 ? '#fff0d2' : '#ffb27a')
      const ang = (gs.clock.totalHours % 24) / 24 * Math.PI * 2 - Math.PI / 2
      sun.current.position.set(Math.cos(ang) * 60, Math.max(12, Math.sin(ang) * 80), 34)
    }
    if (warm.current) {
      warm.current.intensity = 50 + night * 190 + (gs.festival ? 80 : 0)
      const fest = gs.festival ? FESTIVAL_MAP[gs.festival.id] : null
      warm.current.color.set(fest?.glow ?? '#ffb769')
    }
    const nightRounded = Math.round(night * 20) / 20
    if (nightRounded !== lastNight.current) {
      lastNight.current = nightRounded
      updateCityLighting(night)
    }
  })

  return (
    <>
      <ambientLight ref={ambient} intensity={0.4} />
      <hemisphereLight ref={hemi} intensity={0.6} color="#cfe9ff" groundColor="#1b2430" />
      <directionalLight
        ref={sun}
        position={[45, 70, 34]}
        intensity={1.2}
        color="#fff0d2"
        castShadow={useGame.getState().settings.graphics !== 'low'}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-75}
        shadow-camera-right={75}
        shadow-camera-top={75}
        shadow-camera-bottom={-75}
        shadow-camera-near={1}
        shadow-camera-far={240}
        shadow-bias={-0.0006}
      />
      <pointLight ref={warm} position={[0, 22, 0]} intensity={140} distance={150} decay={1.5} color="#ffb769" />
      <pointLight position={[-34, 12, 26]} intensity={45} distance={70} decay={1.7} color="#22e3ff" />
      <pointLight position={[38, 14, -30]} intensity={45} distance={70} decay={1.7} color="#ff3d9a" />
    </>
  )
}

function CityEnvironment() {
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    const t = getEnvironmentTexture()
    scene.environment = t
    scene.environmentIntensity = 0.55
    return () => {
      scene.environment = null
    }
  }, [scene])
  return null
}

function CitySky() {
  const { scene } = useThree()
  const bg = useMemo(() => new THREE.Color('#050912'), [])
  const fog = useMemo(() => new THREE.FogExp2('#050912', 0.0042), [])
  const stars = useRef<THREE.Points>(null)

  const starPositions = useMemo(() => {
    const arr = new Float32Array(700 * 3)
    for (let i = 0; i < 700; i++) {
      const r = 260 + Math.random() * 160
      const theta = Math.random() * Math.PI * 2
      const phi = Math.random() * Math.PI * 0.46
      arr[i * 3] = Math.cos(theta) * Math.sin(phi) * r
      arr[i * 3 + 1] = 40 + Math.cos(phi) * r
      arr[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * r
    }
    return arr
  }, [])

  useEffect(() => {
    scene.fog = fog
    return () => {
      scene.fog = null
    }
  }, [scene, fog])

  useFrame(() => {
    const gs = useGame.getState()
    const day = dayLight(gs.clock)
    const night = 1 - day
    const rain = gs.weather === 'rain'
    const dusk = Math.max(0, 1 - Math.abs(day - 0.35) / 0.35)
    const c = bg
    c.set('#050912')
    c.lerp(new THREE.Color('#0d1730'), night)
    c.lerp(new THREE.Color('#7fb8d8'), day * 0.72)
    c.lerp(new THREE.Color('#5b2a5e'), dusk * 0.32)
    if (rain) c.lerp(new THREE.Color('#1a2430'), 0.45)
    scene.background = c
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(c)
      scene.fog.density = rain ? 0.009 : 0.0042
    }
    if (stars.current) {
      ;(stars.current.material as THREE.PointsMaterial).opacity = night * (rain ? 0.1 : 0.85)
    }
  })

  return (
    <points ref={stars}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[starPositions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color="#cfeaff"
        size={0.55}
        sizeAttenuation
        transparent
        opacity={0.6}
        depthWrite={false}
        toneMapped={false}
      />
    </points>
  )
}

/* ─────────────────────────────────── grid ──────────────────────────────────── */

function BuildGrid({ visible }: { visible: boolean }) {
  return (
    <gridHelper
      args={[WORLD, GRID, '#38d9ff', '#1b3347']}
      position={[0, 0.055, 0]}
      visible={visible}
    />
  )
}

/* ──────────────────────────────── distant skyline ──────────────────────────── */

function DistantSkyline() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const topRef = useRef<THREE.InstancedMesh>(null)
  const items = useMemo(() => {
    const out: { x: number; z: number; w: number; d: number; h: number; rot: number }[] = []
    for (let i = 0; i < 150; i++) {
      const side = i % 4
      const along = -110 + Math.random() * 220
      const dist = HALF + 22 + Math.random() * 90
      let x = 0
      let z = 0
      if (side === 0) {
        x = along
        z = -dist
      } else if (side === 1) {
        x = along
        z = dist
      } else if (side === 2) {
        x = -dist
        z = along
      } else {
        x = dist
        z = along
      }
      out.push({
        x,
        z,
        w: 5 + Math.random() * 12,
        d: 5 + Math.random() * 12,
        h: 10 + Math.random() * 62,
        rot: (Math.random() - 0.5) * 0.5,
      })
    }
    return out
  }, [])

  useLayoutEffect(() => {
    if (!ref.current || !topRef.current) return
    const dummy = new THREE.Object3D()
    items.forEach((b, i) => {
      dummy.position.set(b.x, b.h / 2 - 1, b.z)
      dummy.rotation.set(0, b.rot, 0)
      dummy.scale.set(b.w, b.h, b.d)
      dummy.updateMatrix()
      ref.current!.setMatrixAt(i, dummy.matrix)
      dummy.position.set(b.x, b.h - 0.6, b.z)
      dummy.scale.set(b.w * 0.94, 0.5, b.d * 0.94)
      dummy.updateMatrix()
      topRef.current!.setMatrixAt(i, dummy.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
    topRef.current.instanceMatrix.needsUpdate = true
  }, [items])

  return (
    <group>
      <instancedMesh ref={ref} args={[undefined, undefined, items.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          color="#0a1422"
          roughness={0.55}
          metalness={0.5}
          emissive="#0e2740"
          emissiveIntensity={0.35}
        />
      </instancedMesh>
      <instancedMesh ref={topRef} args={[undefined, undefined, items.length]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color="#22e3ff" transparent opacity={0.12} toneMapped={false} depthWrite={false} />
      </instancedMesh>
    </group>
  )
}

/* ────────────────────────────────── metro line ─────────────────────────────── */

function MetroLine({ buildings }: { buildings: PlacedBuilding[] }) {
  const train = useRef<THREE.Group>(null)
  const glow = useRef<THREE.Mesh>(null)
  const z = (15 - GRID / 2 + 0.5) * CELL
  const y = 9.4
  const supports = useMemo(() => {
    const out: number[] = []
    for (let x = -HALF + 8; x <= HALF - 8; x += 16) out.push(x)
    return out
  }, [])
  const stations = useMemo(
    () => buildings.filter((b) => b.typeId === 'metro').map((b) => (b.x + 1 - GRID / 2) * CELL),
    [buildings],
  )

  useFrame((state) => {
    if (train.current) {
      const t = state.clock.elapsedTime
      const span = WORLD + 40
      const x = ((t * 7) % span) - HALF - 20
      train.current.position.x = x
      train.current.position.y = y + 0.65
    }
    if (glow.current) {
      ;(glow.current.material as THREE.MeshBasicMaterial).opacity =
        0.18 + Math.sin(state.clock.elapsedTime * 2) * 0.06
    }
  })

  return (
    <group>
      <mesh position={[0, y, z]} castShadow>
        <boxGeometry args={[WORLD + 16, 0.5, 1.9]} />
        <meshStandardMaterial color="#28384b" roughness={0.35} metalness={0.75} />
      </mesh>
      <mesh position={[0, y + 0.28, z + 1]}>
        <boxGeometry args={[WORLD + 16, 0.05, 0.06]} />
        <primitive object={matNeon('#22e3ff')} attach="material" />
      </mesh>
      <mesh position={[0, y + 0.28, z - 1]}>
        <boxGeometry args={[WORLD + 16, 0.05, 0.06]} />
        <primitive object={matNeon('#ff3d9a')} attach="material" />
      </mesh>
      {supports.map((x) => (
        <group key={x} position={[x, 0, z]}>
          <mesh position={[0, y / 2, 0]} castShadow>
            <boxGeometry args={[0.6, y, 0.6]} />
            <meshStandardMaterial color="#2e3d50" roughness={0.4} metalness={0.7} />
          </mesh>
          <mesh position={[0, y - 0.5, 0]}>
            <boxGeometry args={[2.6, 0.25, 2.4]} />
            <meshStandardMaterial color="#1b2532" roughness={0.5} metalness={0.6} />
          </mesh>
          <mesh position={[0, y - 0.8, 0]}>
            <boxGeometry args={[1.4, 0.05, 0.05]} />
            <primitive object={matNeon('#2dffb3')} attach="material" />
          </mesh>
        </group>
      ))}
      {stations.map((x, i) => (
        <group key={i} position={[x, y, z]}>
          <mesh position={[0, 1.7, 0]}>
            <boxGeometry args={[5.6, 0.2, 3.4]} />
            <meshStandardMaterial color="#16222f" metalness={0.7} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.2, 1.6]}>
            <boxGeometry args={[5.2, 3.2, 0.1]} />
            <meshStandardMaterial
              color="#7feaff"
              transparent
              opacity={0.2}
              emissive="#22e3ff"
              emissiveIntensity={0.7}
            />
          </mesh>
          <mesh position={[0, 0.1, -1.6]}>
            <boxGeometry args={[5.2, 3.2, 0.1]} />
            <meshStandardMaterial
              color="#ff8ac8"
              transparent
              opacity={0.18}
              emissive="#ff3d9a"
              emissiveIntensity={0.6}
            />
          </mesh>
        </group>
      ))}
      <group ref={train}>
        {[0, 1, 2].map((i) => (
          <group key={i} position={[i * 4.4 - 4.4, 0, z]}>
            <mesh castShadow>
              <boxGeometry args={[4, 1.25, 1.6]} />
              <meshStandardMaterial
                color="#182839"
                roughness={0.25}
                metalness={0.8}
                emissive="#0d3c52"
                emissiveIntensity={0.5}
              />
            </mesh>
            <mesh position={[0, 0.05, 0.82]}>
              <boxGeometry args={[3.5, 0.5, 0.04]} />
              <primitive object={matNeon(i === 1 ? '#ffd24d' : '#7feaff')} attach="material" />
            </mesh>
            <mesh position={[0, -0.67, 0]}>
              <boxGeometry args={[3.7, 0.08, 0.1]} />
              <primitive object={matNeon(i === 1 ? '#ff3d9a' : '#22e3ff')} attach="material" />
            </mesh>
          </group>
        ))}
        <pointLight position={[0, 0, 0]} intensity={12} distance={16} color="#7feaff" />
      </group>
      <mesh ref={glow} position={[0, y + 0.34, z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[WORLD + 16, 2.6]} />
        <meshBasicMaterial
          color="#22e3ff"
          transparent
          opacity={0.2}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}

/* ────────────────────────────────── pedestrians ────────────────────────────── */

interface Ped {
  cx: number
  cz: number
  tx: number
  tz: number
  t: number
  speed: number
  color: string
  scale: number
  /** Which side of the road they keep to (+1 / -1). */
  side: number
  /** Current damped sidewalk offset (world units). */
  ox: number
  oz: number
}

function roadSet(buildings: PlacedBuilding[]) {
  const roads = new Set<string>()
  for (const b of buildings) if (b.typeId === 'road') roads.add(`${b.x},${b.z}`)
  return roads
}

function neighborOf(roads: Set<string>, x: number, z: number, avoidX: number, avoidZ: number) {
  const options: [number, number][] = []
  const dirs: [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]
  for (const [dx, dz] of dirs) {
    if (dx === avoidX && dz === avoidZ) continue
    if (roads.has(`${x + dx},${z + dz}`)) options.push([x + dx, z + dz])
  }
  if (!options.length) return null
  return options[Math.floor(Math.random() * options.length)]
}

function Pedestrians({ buildings }: { buildings: PlacedBuilding[] }) {
  const bodyRef = useRef<THREE.InstancedMesh>(null)
  const headRef = useRef<THREE.InstancedMesh>(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const roads = useMemo(() => roadSet(buildings), [buildings])
  const roadKeys = useMemo(() => [...roads], [roads])
  const peds = useRef<Ped[]>([])
  const initialized = useRef(false)

  const count = Math.min(34, Math.max(8, Math.floor(roadKeys.length / 3.2)))

  useEffect(() => {
    if (!roadKeys.length) return
    if (initialized.current) return
    initialized.current = true
    const colors = ['#ffb84d', '#ff5fd2', '#38d9ff', '#2dffb3', '#f2f2f2', '#ff8a3d', '#8b5cff']
    const list: Ped[] = []
    for (let i = 0; i < count; i++) {
      const key = roadKeys[Math.floor(Math.random() * roadKeys.length)]
      const [cx, cz] = key.split(',').map(Number)
      const n = neighborOf(roads, cx, cz, 0, 0)
      list.push({
        cx,
        cz,
        tx: n ? n[0] : cx,
        tz: n ? n[1] : cz,
        t: Math.random(),
        speed: 0.18 + Math.random() * 0.22,
        color: colors[i % colors.length],
        scale: 0.88 + Math.random() * 0.24,
        side: Math.random() < 0.5 ? -1 : 1,
        ox: 0,
        oz: 0,
      })
    }
    peds.current = list
  }, [roads, roadKeys, count])

  useFrame((_, dt) => {
    if (!bodyRef.current || !headRef.current) return
    const list = peds.current
    for (let i = 0; i < list.length; i++) {
      const p = list[i]
      p.t += dt * p.speed
      if (p.t >= 1) {
        p.cx = p.tx
        p.cz = p.tz
        p.t = 0
        const nx = neighborOf(roads, p.cx, p.cz, p.cx - p.tx, p.cz - p.tz)
        if (nx) {
          p.tx = nx[0]
          p.tz = nx[1]
        } else {
          const back = neighborOf(roads, p.cx, p.cz, 0, 0)
          if (back) {
            p.tx = back[0]
            p.tz = back[1]
          }
        }
      }
      const ax = (p.cx - GRID / 2 + 0.5) * CELL
      const az = (p.cz - GRID / 2 + 0.5) * CELL
      const bx = (p.tx - GRID / 2 + 0.5) * CELL
      const bz = (p.tz - GRID / 2 + 0.5) * CELL
      // Walk on the sidewalk band (offset from road centre), damping the
      // lateral offset so corners are rounded instead of teleporting sideways.
      const alongZ = bz !== az
      const targetOx = alongZ ? p.side * 1.45 : 0
      const targetOz = alongZ ? 0 : p.side * 1.45
      const k = 1 - Math.exp(-5 * dt)
      p.ox += (targetOx - p.ox) * k
      p.oz += (targetOz - p.oz) * k
      const x = ax + (bx - ax) * p.t + p.ox
      const z = az + (bz - az) * p.t + p.oz
      const yaw = Math.atan2(bx - ax, bz - az)
      const bob = Math.abs(Math.sin(p.t * Math.PI * 8)) * 0.06

      dummy.position.set(x, (0.47 + bob) * p.scale, z)
      dummy.rotation.set(0, yaw, 0)
      dummy.scale.set(p.scale, p.scale, p.scale)
      dummy.updateMatrix()
      bodyRef.current.setMatrixAt(i, dummy.matrix)
      bodyRef.current.setColorAt(i, new THREE.Color(p.color))

      dummy.position.set(x, (1.03 + bob) * p.scale, z)
      dummy.rotation.set(0, yaw, 0)
      dummy.scale.set(p.scale, p.scale, p.scale)
      dummy.updateMatrix()
      headRef.current.setMatrixAt(i, dummy.matrix)
    }
    bodyRef.current.instanceMatrix.needsUpdate = true
    if (bodyRef.current.instanceColor) bodyRef.current.instanceColor.needsUpdate = true
    headRef.current.instanceMatrix.needsUpdate = true
  })

  if (!roadKeys.length) return null
  return (
    <group>
      <instancedMesh ref={bodyRef} args={[undefined, undefined, count]} castShadow>
        <capsuleGeometry args={[0.16, 0.5, 4, 8]} />
        <meshStandardMaterial color="#ffffff" roughness={0.6} metalness={0.15} />
      </instancedMesh>
      <instancedMesh ref={headRef} args={[undefined, undefined, count]}>
        <sphereGeometry args={[0.14, 8, 8]} />
        <meshStandardMaterial color="#c88a61" roughness={0.6} />
      </instancedMesh>
    </group>
  )
}

/* ─────────────────────────────────── traffic ───────────────────────────────── */

interface Route {
  axis: 'x' | 'z'
  fixed: number
  from: number
  to: number
  lane: number
}

function trafficRoutes(roads: Set<string>): Route[] {
  const routes: Route[] = []
  const seen = new Set<string>()
  for (const key of roads) {
    const [x, z] = key.split(',').map(Number)
    if (!seen.has(`${x},${z},x`) && !roads.has(`${x - 1},${z}`) && roads.has(`${x + 1},${z}`)) {
      let end = x
      while (roads.has(`${end + 1},${z}`)) end++
      if (end - x >= 3) routes.push({ axis: 'x', fixed: z, from: x, to: end, lane: 0.7 })
      seen.add(`${x},${z},x`)
    }
    if (!seen.has(`${x},${z},z`) && !roads.has(`${x},${z - 1}`) && roads.has(`${x},${z + 1}`)) {
      let end = z
      while (roads.has(`${x},${end + 1}`)) end++
      if (end - z >= 3) routes.push({ axis: 'z', fixed: x, from: z, to: end, lane: 0.7 })
      seen.add(`${x},${z},z`)
    }
  }
  return routes.slice(0, 26)
}

function AutoRickshaw({ color, accent }: { color: string; accent: string }) {
  return (
    <group>
      <mesh position={[0, 0.52, 0]} castShadow>
        <boxGeometry args={[1.35, 0.72, 1.9]} />
        <meshStandardMaterial color={color} roughness={0.4} metalness={0.5} />
      </mesh>
      <mesh position={[0, 1.0, -0.25]} castShadow>
        <boxGeometry args={[1.3, 0.5, 1.35]} />
        <meshStandardMaterial color="#101820" roughness={0.2} metalness={0.6} />
      </mesh>
      <mesh position={[0, 1.3, -0.3]} castShadow>
        <boxGeometry args={[1.38, 0.12, 1.45]} />
        <meshStandardMaterial color={accent} roughness={0.5} metalness={0.3} />
      </mesh>
      <mesh position={[0, 0.75, 0.97]}>
        <boxGeometry args={[0.9, 0.24, 0.05]} />
        <primitive object={matNeon(accent)} attach="material" />
      </mesh>
      <mesh position={[0, 1.06, -0.95]}>
        <boxGeometry args={[1.0, 0.08, 0.05]} />
        <primitive object={matNeon('#ff3d9a')} attach="material" />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.67, 0.36, 0.62]} rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[0.28, 0.09, 6, 12]} />
            <meshStandardMaterial color="#0b0e14" roughness={0.7} />
          </mesh>
          <mesh position={[s * 0.5, 0.3, -0.55]} rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[0.22, 0.08, 6, 12]} />
            <meshStandardMaterial color="#0b0e14" roughness={0.7} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 2.0, 0]}>
        <sphereGeometry args={[0.06, 6, 6]} />
        <primitive object={matNeon('#ffd24d')} attach="material" />
      </mesh>
    </group>
  )
}

function CityCar({ color }: { color: string }) {
  return (
    <group>
      <mesh position={[0, 0.55, 0]} castShadow>
        <boxGeometry args={[1.5, 0.55, 3]} />
        <meshStandardMaterial color={color} roughness={0.22} metalness={0.78} />
      </mesh>
      <mesh position={[0, 0.94, -0.1]} castShadow>
        <boxGeometry args={[1.32, 0.42, 1.6]} />
        <meshStandardMaterial
          color="#0b1520"
          roughness={0.1}
          metalness={0.75}
          emissive="#0d2c44"
          emissiveIntensity={0.5}
        />
      </mesh>
      <mesh position={[0, 0.6, 1.5]}>
        <boxGeometry args={[1.2, 0.1, 0.05]} />
        <primitive object={matNeon('#d9fbff')} attach="material" />
      </mesh>
      <mesh position={[0, 0.62, -1.5]}>
        <boxGeometry args={[1.3, 0.11, 0.05]} />
        <primitive object={matNeon('#ff3d9a')} attach="material" />
      </mesh>
      <mesh position={[0, 0.28, 0]}>
        <boxGeometry args={[1.55, 0.05, 2.7]} />
        <primitive object={matNeon('#22e3ff')} attach="material" />
      </mesh>
    </group>
  )
}

function Traffic({ buildings }: { buildings: PlacedBuilding[] }) {
  const roads = useMemo(() => roadSet(buildings), [buildings])
  const routes = useMemo(() => trafficRoutes(roads), [roads])
  const refs = useRef<(THREE.Group | null)[]>([])
  const palette = ['#ffb84d', '#ff5fd2', '#38d9ff', '#2dffb3', '#f2f2f2', '#8b5cff', '#ff8a3d']
  const carColors = ['#1c2b3f', '#e7eaf2', '#d63b52', '#2477d4', '#1f8a63', '#2b2f3a']

  const vehicles = useMemo(() => {
    if (!routes.length) return []
    const n = Math.min(14, Math.max(4, routes.length))
    return Array.from({ length: n }).map((_, i) => ({
      route: i % routes.length,
      p: (i * 0.37) % 1,
      speed: 0.5 + ((i * 0.23) % 0.55),
      dir: i % 2 === 0 ? 1 : -1,
      kind: (i % 3 === 0 ? 'auto' : 'car') as 'auto' | 'car',
      color: carColors[i % carColors.length],
      accent: palette[i % palette.length],
    }))
    // palette/carColors are constant palettes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routes])

  const pos = useRef(vehicles.map((v) => v.p))

  useEffect(() => {
    pos.current = vehicles.map((v) => v.p)
  }, [vehicles])

  useFrame((_, dt) => {
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i]
      const r = routes[v.route]
      if (!r) continue
      // Vehicles are modelled facing +Z; yaw so the nose (+Z) points along
      // the direction of travel, and keep to the right-hand lane.
      pos.current[i] = (((pos.current[i] + dt * v.speed * 0.06 * v.dir) % 1) + 1) % 1
      const f = r.from + (r.to - r.from) * pos.current[i]
      const lane = v.dir * 0.7
      const g = refs.current[i]
      if (!g) continue
      if (r.axis === 'x') {
        // travelling along X: front (+Z local) must face ±X
        g.position.set((f - GRID / 2 + 0.5) * CELL, 0.06, (r.fixed - GRID / 2 + 0.5) * CELL + lane)
        g.rotation.y = v.dir > 0 ? Math.PI / 2 : -Math.PI / 2
      } else {
        // travelling along Z: front (+Z local) stays aligned with ±Z
        g.position.set((r.fixed - GRID / 2 + 0.5) * CELL - lane, 0.06, (f - GRID / 2 + 0.5) * CELL)
        g.rotation.y = v.dir > 0 ? 0 : Math.PI
      }
    }
  })

  return (
    <group>
      {vehicles.map((v, i) => (
        <group
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
        >
          {v.kind === 'auto' ? (
            <AutoRickshaw color={v.accent} accent={v.accent} />
          ) : (
            <CityCar color={v.color} />
          )}
        </group>
      ))}
    </group>
  )
}

/* ──────────────────────────────────── drones ───────────────────────────────── */

function Drones() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const count = 14
  useFrame((state) => {
    if (!ref.current) return
    const t = state.clock.elapsedTime
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + t * (0.06 + (i % 3) * 0.012)
      const r = 22 + (i % 5) * 9
      dummy.position.set(Math.cos(a) * r, 20 + Math.sin(t * 0.5 + i) * 4 + (i % 4) * 3, Math.sin(a) * r)
      dummy.rotation.set(0, -a, 0)
      dummy.scale.setScalar(0.8 + (i % 3) * 0.2)
      dummy.updateMatrix()
      ref.current.setMatrixAt(i, dummy.matrix)
    }
    ref.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]}>
      <sphereGeometry args={[0.14, 6, 6]} />
      <meshBasicMaterial color="#ffd24d" toneMapped={false} />
    </instancedMesh>
  )
}

/* ─────────────────────────────────── festival ──────────────────────────────── */

function FestivalLayer() {
  const festival = useGame((s) => s.festival)
  const refs = useRef<(THREE.Group | null)[]>([])
  const def = festival ? FESTIVAL_MAP[festival.id] : null
  const lanterns = useMemo(
    () =>
      Array.from({ length: 18 }).map((_, i) => {
        const a = (i / 18) * Math.PI * 2
        return { x: Math.cos(a) * 32, z: Math.sin(a) * 32, y: 16 + (i % 4) * 3, s: 0.4 + (i % 3) * 0.16 }
      }),
    [],
  )
  useFrame((state) => {
    refs.current.forEach((c, i) => {
      if (!c || !lanterns[i]) return
      c.position.y = lanterns[i].y + Math.sin(state.clock.elapsedTime * 0.9 + i) * 1.2
      c.rotation.y += 0.004
    })
  })
  if (!def) return null
  return (
    <group>
      {lanterns.map((l, i) => (
        <group
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
          position={[l.x, l.y, l.z]}
          scale={l.s}
        >
          <mesh>
            <sphereGeometry args={[0.55, 10, 10]} />
            <meshBasicMaterial color={i % 2 ? def.neon : def.glow} toneMapped={false} transparent opacity={0.85} />
          </mesh>
          <mesh position={[0, 0, 0]}>
            <sphereGeometry args={[1.1, 8, 8]} />
            <meshBasicMaterial
              color={def.glow}
              transparent
              opacity={0.09}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
      <pointLight position={[0, 26, 0]} color={def.glow} intensity={110} distance={100} decay={1.6} />
      <mesh position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[30, 34, 64]} />
        <meshBasicMaterial
          color={def.neon}
          transparent
          opacity={0.22}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  )
}

/* ───────────────────────────────────── rain ────────────────────────────────── */

function RainLayer() {
  const weather = useGame((s) => s.weather)
  const points = useRef<THREE.Points>(null)
  const count = 1100
  const data = useMemo(() => {
    const pos = new Float32Array(count * 3)
    const speed = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * WORLD * 1.3
      pos[i * 3 + 1] = Math.random() * 45
      pos[i * 3 + 2] = (Math.random() - 0.5) * WORLD * 1.3
      speed[i] = 22 + Math.random() * 22
    }
    return { pos, speed }
  }, [])

  useFrame((_, dt) => {
    if (!points.current || weather !== 'rain') return
    const attr = points.current.geometry.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < count; i++) {
      let y = attr.getY(i) - data.speed[i] * dt
      if (y < 0) {
        y = 45
        attr.setX(i, (Math.random() - 0.5) * WORLD * 1.3)
        attr.setZ(i, (Math.random() - 0.5) * WORLD * 1.3)
      }
      attr.setY(i, y)
    }
    attr.needsUpdate = true
  })

  if (weather !== 'rain') return null
  return (
    <points ref={points}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[data.pos, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color="#a9dfff"
        size={0.13}
        transparent
        opacity={0.55}
        depthWrite={false}
        sizeAttenuation
        toneMapped={false}
      />
    </points>
  )
}
