import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useGame } from '../game/store'
import { dayLight } from '../game/sim'
import { getBuildingDef, footprintOf } from '../game/catalog'
import { CELL, GRID, WORLD, HALF } from '../game/constants'
import { FESTIVAL_MAP } from '../game/festivals'
import type { FestivalDef, PlacedBuilding } from '../game/types'
import { cellToWorld } from '../game/sim'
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
import { Crowd } from './Crowd'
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
      <Crowd />
      <Traffic buildings={buildings} />
      <Drones />
      <Birds />
      <FestivalLayer buildings={buildings} />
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

/* ───────────────────────── sky: sun, moon, clouds, stars, comets ───────────────────────── */

function makeGlowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.25, 'rgba(255,255,255,0.55)')
  g.addColorStop(0.6, 'rgba(255,255,255,0.16)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c)
  return t
}
let sharedGlow: THREE.Texture | null = null
const glowTexture = () => (sharedGlow ??= makeGlowTexture())

const hourOfDay = (clock: { totalHours: number }) => clock.totalHours % 24
const nightFactorOf = (clock: Parameters<typeof dayLight>[0]) => {
  const day = dayLight(clock)
  return Math.max(0, Math.min(1, (0.28 - day) / 0.28))
}

/** Sky gradient stops by hour: [hour, top, horizon]. */
const SKY_STOPS: [number, string, string][] = [
  [0, '#02040c', '#0a1226'],
  [5, '#02040c', '#0a1226'],
  [6.5, '#2c4a7d', '#ff9e64'],
  [8, '#4f9fd8', '#ffd9a8'],
  [12, '#2f7fd0', '#bfe6ff'],
  [16.5, '#3a76c4', '#cfe4f5'],
  [18.3, '#4a3a7a', '#ff8a5c'],
  [19.3, '#1c2447', '#7a3a63'],
  [20.5, '#02040c', '#0a1226'],
  [24, '#02040c', '#0a1226'],
]

function SunAndMoon() {
  const sun = useRef<THREE.Group>(null)
  const moon = useRef<THREE.Group>(null)
  const sunMat = useRef<THREE.MeshBasicMaterial>(null)
  const sunGlow = useRef<THREE.SpriteMaterial>(null)
  const moonGlow = useRef<THREE.SpriteMaterial>(null)
  const warm = useMemo(() => new THREE.Color('#ff8a3c'), [])
  const noon = useMemo(() => new THREE.Color('#fff2b8'), [])
  const tmp = useMemo(() => new THREE.Color(), [])

  useFrame(() => {
    const gs = useGame.getState()
    const h = hourOfDay(gs.clock)
    if (sun.current) {
      const sp = (h - 6) / 12
      const elev = Math.sin(sp * Math.PI)
      const vis = sp > -0.04 && sp < 1.04 && elev > 0.015
      sun.current.visible = vis
      if (vis) {
        const x = Math.cos(sp * Math.PI) * 420
        const y = Math.max(6, elev * 300)
        sun.current.position.set(x, y, -190)
        tmp.copy(warm).lerp(noon, Math.min(1, elev * 1.6))
        if (sunMat.current) sunMat.current.color.copy(tmp)
        if (sunGlow.current) {
          sunGlow.current.color.copy(tmp)
          sunGlow.current.opacity = 0.35 + elev * 0.5
        }
      }
    }
    if (moon.current) {
      const nightHour = h >= 18.5 ? h - 18.5 : h + 5.5
      const mp = nightHour / 11
      const nf = nightFactorOf(gs.clock)
      const elev = Math.sin(mp * Math.PI)
      moon.current.visible = mp >= 0 && mp <= 1 && nf > 0.04
      if (moon.current.visible) {
        moon.current.position.set(-Math.cos(mp * Math.PI) * 410, Math.max(10, elev * 300), -170)
      }
      if (moonGlow.current) moonGlow.current.opacity = nf * 0.4
    }
  })

  return (
    <>
      <group ref={sun}>
        <mesh>
          <sphereGeometry args={[17, 20, 16]} />
          <meshBasicMaterial ref={sunMat} color="#fff2b8" fog={false} toneMapped={false} />
        </mesh>
        <sprite scale={[155, 155, 1]}>
          <spriteMaterial ref={sunGlow} map={glowTexture()} color="#ffb84d" transparent opacity={0.7} depthWrite={false} fog={false} toneMapped={false} />
        </sprite>
      </group>
      <group ref={moon}>
        <mesh>
          <sphereGeometry args={[10, 20, 16]} />
          <meshBasicMaterial color="#e6eeff" fog={false} toneMapped={false} />
        </mesh>
        <sprite scale={[52, 52, 1]}>
          <spriteMaterial ref={moonGlow} map={glowTexture()} color="#bcd4ff" transparent opacity={0.3} depthWrite={false} fog={false} toneMapped={false} />
        </sprite>
      </group>
    </>
  )
}

function SkyClouds() {
  const group = useRef<THREE.Group>(null)
  const overhead = useRef<THREE.Group>(null)
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.88,
        roughness: 1,
        metalness: 0,
        depthWrite: false,
        fog: false,
        emissive: '#ffffff',
        emissiveIntensity: 0.12,
      }),
    [],
  )
  const clouds = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2 + Math.sin(i * 37.7) * 0.35
      const r = 160 + ((Math.sin(i * 91.3) * 0.5 + 0.5) * 110)
      const s = 15 + ((Math.sin(i * 57.1) * 0.5 + 0.5) * 15)
      return {
        x: Math.cos(a) * r,
        z: Math.sin(a) * r,
        y: 38 + ((Math.sin(i * 23.9) * 0.5 + 0.5) * 30),
        s,
        puffs: [
          { x: 0, y: 0, z: 0, k: 1 },
          { x: 0.72, y: 0.1, z: 0.12, k: 0.72 },
          { x: -0.66, y: 0.06, z: -0.08, k: 0.78 },
          { x: 0.24, y: 0.24, z: -0.3, k: 0.62 },
          { x: -0.28, y: 0.18, z: 0.34, k: 0.66 },
        ],
      }
    })
  }, [])
  const overheadClouds = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => ({
        x: -240 + i * 95 + Math.sin(i * 41.3) * 30,
        z: Math.sin(i * 71.7) * 190,
        y: 88 + ((Math.sin(i * 13.1) * 0.5 + 0.5) * 36),
        s: 24 + ((Math.sin(i * 29.3) * 0.5 + 0.5) * 16),
        puffs: [
          { x: 0, y: 0, z: 0, k: 1 },
          { x: 0.72, y: 0.1, z: 0.12, k: 0.72 },
          { x: -0.66, y: 0.06, z: -0.08, k: 0.78 },
          { x: 0.24, y: 0.24, z: -0.3, k: 0.62 },
        ],
      })),
    [],
  )
  const dayCol = useMemo(() => new THREE.Color('#ffffff'), [])
  const nightCol = useMemo(() => new THREE.Color('#333f63'), [])
  const warmCol = useMemo(() => new THREE.Color('#ffb98a'), [])
  const rainCol = useMemo(() => new THREE.Color('#5a6673'), [])
  const tmp = useMemo(() => new THREE.Color(), [])

  useFrame((state, dt) => {
    if (group.current) group.current.rotation.y += dt * 0.0045
    // Overhead deck drifts straight across the zenith for sky-gazing from below.
    if (overhead.current) overhead.current.position.x = ((state.clock.elapsedTime * 1.7) % 580) - 290
    const gs = useGame.getState()
    const day = dayLight(gs.clock)
    const h = hourOfDay(gs.clock)
    tmp.copy(nightCol).lerp(dayCol, day)
    const dawn = Math.max(0, 1 - Math.abs(h - 7) / 1.8)
    const dusk = Math.max(0, 1 - Math.abs(h - 18.4) / 1.6)
    tmp.lerp(warmCol, Math.max(dawn, dusk) * 0.65)
    if (gs.weather === 'rain') tmp.lerp(rainCol, 0.7)
    mat.color.copy(tmp)
    mat.emissive.copy(tmp)
    mat.opacity = gs.weather === 'rain' ? 0.95 : 0.45 + day * 0.45
  })

  return (
    <group ref={group}>
      {clouds.map((c, i) => (
        <group key={i} position={[c.x, c.y, c.z]}>
          {c.puffs.map((p, j) => (
            <mesh key={j} position={[p.x * c.s, p.y * c.s, p.z * c.s]} scale={[c.s * p.k, c.s * p.k * 0.42, c.s * p.k * 0.72]}>
              <sphereGeometry args={[1, 14, 10]} />
              <primitive object={mat} attach="material" />
            </mesh>
          ))}
        </group>
      ))}
      {/* overhead deck for looking straight up */}
      <group ref={overhead}>
        {overheadClouds.map((c, i) => (
          <group key={i} position={[c.x, c.y, c.z]}>
            {c.puffs.map((p, j) => (
              <mesh key={j} position={[p.x * c.s, p.y * c.s, p.z * c.s]} scale={[c.s * p.k, c.s * p.k * 0.4, c.s * p.k * 0.72]}>
                <sphereGeometry args={[1, 14, 10]} />
                <primitive object={mat} attach="material" />
              </mesh>
            ))}
          </group>
        ))}
      </group>
    </group>
  )
}

const CONSTELLATIONS: { pts: [number, number][]; lines: [number, number][] }[] = [
  {
    pts: [[335, 30], [343, 36], [351, 33], [359, 39], [7, 35], [4, 25], [357, 24], [350, 27]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 2], [6, 7], [7, 2]],
  },
  {
    pts: [[205, 26], [213, 34], [221, 30], [229, 37], [237, 32], [244, 24]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 5]],
  },
  {
    pts: [[272, 16], [280, 24], [287, 20], [295, 27], [303, 22], [310, 15]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [1, 5]],
  },
]

function Constellations() {
  const lineMat = useRef<THREE.LineBasicMaterial>(null)
  const ptMat = useRef<THREE.PointsMaterial>(null)
  const { starPos, linePos } = useMemo(() => {
    const sph = (azD: number, elD: number, r = 435): [number, number, number] => {
      const az = (azD * Math.PI) / 180
      const el = (elD * Math.PI) / 180
      return [Math.cos(el) * Math.sin(az) * r, Math.sin(el) * r, Math.cos(el) * Math.cos(az) * r]
    }
    const sp: number[] = []
    const lp: number[] = []
    for (const c of CONSTELLATIONS) {
      const pts = c.pts.map(([az, el]) => sph(az, el))
      for (const p of pts) sp.push(...p)
      for (const [a, b] of c.lines) lp.push(...pts[a], ...pts[b])
    }
    return { starPos: new Float32Array(sp), linePos: new Float32Array(lp) }
  }, [])

  useFrame((state) => {
    const gs = useGame.getState()
    const nf = nightFactorOf(gs.clock) * (gs.weather === 'rain' ? 0.05 : 1)
    const tw = 0.9 + Math.sin(state.clock.elapsedTime * 1.6) * 0.1
    if (lineMat.current) lineMat.current.opacity = nf * 0.5 * tw
    if (ptMat.current) ptMat.current.opacity = nf * tw
  })

  return (
    <group>
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[starPos, 3]} />
        </bufferGeometry>
        <pointsMaterial ref={ptMat} color="#eaf6ff" size={2.6} sizeAttenuation transparent opacity={0} depthWrite={false} fog={false} toneMapped={false} />
      </points>
      <lineSegments>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[linePos, 3]} />
        </bufferGeometry>
        <lineBasicMaterial ref={lineMat} color="#7fd8ff" transparent opacity={0} depthWrite={false} fog={false} toneMapped={false} />
      </lineSegments>
    </group>
  )
}

function Comet({ period, offset, a, c, b }: { period: number; offset: number; a: [number, number, number]; c: [number, number, number]; b: [number, number, number] }) {
  const group = useRef<THREE.Group>(null)
  const tail = useRef<THREE.Mesh>(null)
  const headMat = useRef<THREE.MeshBasicMaterial>(null)
  const tailMat = useRef<THREE.MeshBasicMaterial>(null)
  const glowMat = useRef<THREE.SpriteMaterial>(null)
  const A = useMemo(() => new THREE.Vector3(...a), [a])
  const C = useMemo(() => new THREE.Vector3(...c), [c])
  const B = useMemo(() => new THREE.Vector3(...b), [b])
  const pos = useMemo(() => new THREE.Vector3(), [])
  const tan = useMemo(() => new THREE.Vector3(), [])
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), [])

  useFrame((state) => {
    const gs = useGame.getState()
    const nf = nightFactorOf(gs.clock) * (gs.weather === 'rain' ? 0.05 : 1)
    const cycle = ((state.clock.elapsedTime + offset) % period) / period
    const active = cycle < 0.3 && nf > 0.04
    if (group.current) group.current.visible = active
    if (!active) return
    const u = cycle / 0.3
    // quadratic bezier A → C → B and its tangent
    pos.copy(A).multiplyScalar((1 - u) * (1 - u)).addScaledVector(C, 2 * (1 - u) * u).addScaledVector(B, u * u)
    tan.copy(C).sub(A).multiplyScalar(2 * (1 - u)).addScaledVector(new THREE.Vector3().subVectors(B, C), 2 * u)
    const fade = Math.sin(u * Math.PI)
    if (group.current) group.current.position.copy(pos)
    if (tail.current) {
      const dir = tan.clone().normalize()
      tail.current.quaternion.setFromUnitVectors(up, dir)
      tail.current.position.copy(dir.multiplyScalar(-52))
      ;(tail.current.material as THREE.MeshBasicMaterial).opacity = fade * nf * 0.4
    }
    if (headMat.current) headMat.current.opacity = fade * nf
    if (tailMat.current) tailMat.current.opacity = fade * nf * 0.4
    if (glowMat.current) glowMat.current.opacity = fade * nf * 0.85
  })

  return (
    <group ref={group} visible={false}>
      <mesh ref={tail}>
        <coneGeometry args={[7, 110, 12, 1, true]} />
        <meshBasicMaterial ref={tailMat} color="#9feaff" transparent opacity={0} depthWrite={false} fog={false} toneMapped={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh>
        <sphereGeometry args={[3.2, 12, 10]} />
        <meshBasicMaterial ref={headMat} color="#eafcff" transparent opacity={0} depthWrite={false} fog={false} toneMapped={false} />
      </mesh>
      <sprite scale={[30, 30, 1]}>
        <spriteMaterial ref={glowMat} map={glowTexture()} color="#a8ecff" transparent opacity={0} depthWrite={false} fog={false} toneMapped={false} />
      </sprite>
    </group>
  )
}

function CitySky() {
  const { scene } = useThree()
  const fog = useMemo(() => new THREE.FogExp2('#0a1226', 0.0042), [])
  const stars = useRef<THREE.Points>(null)
  const brightStars = useRef<THREE.Points>(null)
  const stops = useMemo(
    () => SKY_STOPS.map(([h, top, hor]) => ({ h, top: new THREE.Color(top), hor: new THREE.Color(hor) })),
    [],
  )
  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          top: { value: new THREE.Color('#02040c') },
          horizon: { value: new THREE.Color('#0a1226') },
        },
        vertexShader: /* glsl */ `
          varying vec3 vPos;
          void main() {
            vPos = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 top;
          uniform vec3 horizon;
          varying vec3 vPos;
          void main() {
            float h = normalize(vPos).y;
            float t = pow(max(h, 0.0), 0.55);
            vec3 col = mix(horizon, top, t);
            col = mix(horizon * 0.45, col, smoothstep(-0.18, 0.03, h));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    [],
  )
  const tmpTop = useMemo(() => new THREE.Color(), [])
  const tmpHor = useMemo(() => new THREE.Color(), [])
  const rainGray = useMemo(() => new THREE.Color('#2b3644'), [])

  const starData = useMemo(() => {
    const make = (count: number, rMin: number, rMax: number) => {
      const arr = new Float32Array(count * 3)
      const col = new Float32Array(count * 3)
      const palette = [new THREE.Color('#ffffff'), new THREE.Color('#bcd8ff'), new THREE.Color('#ffe9c4'), new THREE.Color('#d6ccff')]
      const c = new THREE.Color()
      for (let i = 0; i < count; i++) {
        const r = rMin + Math.random() * (rMax - rMin)
        const theta = Math.random() * Math.PI * 2
        const phi = Math.random() * Math.PI * 0.48
        arr[i * 3] = Math.cos(theta) * Math.sin(phi) * r
        arr[i * 3 + 1] = 30 + Math.cos(phi) * r
        arr[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * r
        c.copy(palette[i % palette.length]).multiplyScalar(0.7 + Math.random() * 0.3)
        col[i * 3] = c.r
        col[i * 3 + 1] = c.g
        col[i * 3 + 2] = c.b
      }
      return { arr, col }
    }
    return {
      dim: make(2600, 300, 440),
      bright: make(340, 290, 420),
    }
  }, [])

  useEffect(() => {
    scene.fog = fog
    return () => {
      scene.fog = null
    }
  }, [scene, fog])

  useFrame((state) => {
    const gs = useGame.getState()
    const h = hourOfDay(gs.clock)
    const rain = gs.weather === 'rain'
    // interpolate gradient stops
    let i = 0
    while (i < stops.length - 2 && h > stops[i + 1].h) i++
    const s0 = stops[i]
    const s1 = stops[i + 1]
    const f = Math.max(0, Math.min(1, (h - s0.h) / Math.max(0.001, s1.h - s0.h)))
    tmpTop.copy(s0.top).lerp(s1.top, f)
    tmpHor.copy(s0.hor).lerp(s1.hor, f)
    if (rain) {
      tmpTop.lerp(rainGray, 0.6)
      tmpHor.lerp(rainGray, 0.45)
    }
    ;(skyMat.uniforms.top.value as THREE.Color).copy(tmpTop)
    ;(skyMat.uniforms.horizon.value as THREE.Color).copy(tmpHor)
    scene.background = tmpHor
    if (scene.fog instanceof THREE.FogExp2) {
      // Desaturate the fog colour so sunsets tint the air, not dye the whole city
      scene.fog.color.copy(tmpHor).lerp(new THREE.Color('#7d8aa0'), rain ? 0.25 : 0.45).lerp(tmpTop, 0.2)
      scene.fog.density = rain ? 0.009 : 0.0034
    }
    const nf = nightFactorOf(gs.clock) * (rain ? 0.06 : 1)
    const tw = 0.9 + Math.sin(state.clock.elapsedTime * 1.7) * 0.1
    if (stars.current) (stars.current.material as THREE.PointsMaterial).opacity = nf * 0.95 * tw
    if (brightStars.current) (brightStars.current.material as THREE.PointsMaterial).opacity = nf * tw
  })

  return (
    <group>
      <mesh material={skyMat} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[470, 24, 16]} />
      </mesh>
      <points ref={stars}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[starData.dim.arr, 3]} />
          <bufferAttribute attach="attributes-color" args={[starData.dim.col, 3]} />
        </bufferGeometry>
        <pointsMaterial size={0.85} vertexColors transparent opacity={0} depthWrite={false} fog={false} toneMapped={false} />
      </points>
      <points ref={brightStars}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[starData.bright.arr, 3]} />
          <bufferAttribute attach="attributes-color" args={[starData.bright.col, 3]} />
        </bufferGeometry>
        <pointsMaterial size={1.9} vertexColors transparent opacity={0} depthWrite={false} fog={false} toneMapped={false} />
      </points>
      <Constellations />
      <Comet period={27} offset={4} a={[-280, 150, -175]} c={[-40, 215, -110]} b={[285, 95, -60]} />
      <Comet period={43} offset={19} a={[300, 165, -140]} c={[40, 230, -70]} b={[-275, 105, -30]} />
      <SkyClouds />
      <SunAndMoon />
    </group>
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

function roadSet(buildings: PlacedBuilding[]) {
  const roads = new Set<string>()
  for (const b of buildings) if (b.typeId === 'road') roads.add(`${b.x},${b.z}`)
  return roads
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
    const gs = useGame.getState()
    const festDef = gs.festival ? FESTIVAL_MAP[gs.festival.id] : undefined
    const calm = festDef?.trafficCalm ?? 0
    const speedFactor = gs.festival ? 1 - calm * 0.7 : 1
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i]
      const r = routes[v.route]
      if (!r) continue
      // festival streets: slower traffic, and some vehicles parked up entirely
      const parked = !!festDef && calm >= 0.25 && i % 3 === 0
      // Vehicles are modelled facing +Z; yaw so the nose (+Z) points along
      // the direction of travel, and keep to the right-hand lane.
      pos.current[i] = (((pos.current[i] + dt * v.speed * 0.06 * v.dir * speedFactor) % 1) + 1) % 1
      const f = r.from + (r.to - r.from) * pos.current[i]
      const lane = v.dir * 0.7
      const g = refs.current[i]
      if (!g) continue
      g.visible = !parked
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

function Birds() {
  const groups = useRef<(THREE.Group | null)[]>([])
  const wingsL = useRef<(THREE.Group | null)[]>([])
  const wingsR = useRef<(THREE.Group | null)[]>([])
  const mat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#16202e', transparent: true, opacity: 0.9, fog: false }),
    [],
  )
  const birds = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        r: 30 + ((Math.sin(i * 37.7) * 0.5 + 0.5) * 55),
        h: 24 + ((Math.sin(i * 61.3) * 0.5 + 0.5) * 22),
        speed: 0.035 + ((Math.sin(i * 17.9) * 0.5 + 0.5) * 0.045),
        phase: (i / 14) * Math.PI * 2 + Math.sin(i * 7.3) * 0.4,
        flap: 7 + (i % 4) * 1.3,
        s: 0.8 + ((Math.sin(i * 47.1) * 0.5 + 0.5) * 0.5),
      })),
    [],
  )

  useFrame((state) => {
    const gs = useGame.getState()
    const nf = nightFactorOf(gs.clock)
    const t = state.clock.elapsedTime
    mat.opacity = 0.92 * (1 - nf * 0.85) * (gs.weather === 'rain' ? 0.35 : 1)
    birds.forEach((b, i) => {
      const g = groups.current[i]
      if (!g) return
      const a = b.phase + t * b.speed
      const x = Math.cos(a) * b.r
      const z = Math.sin(a) * b.r
      const y = b.h + Math.sin(t * 0.7 + i * 1.7) * 1.6
      g.position.set(x, y, z)
      // heading tangent to the circle (counter-clockwise)
      g.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a))
      const flap = 0.15 + Math.sin(t * b.flap + i * 2.1) * 0.62
      if (wingsL.current[i]) wingsL.current[i]!.rotation.z = flap
      if (wingsR.current[i]) wingsR.current[i]!.rotation.z = -flap
    })
  })

  return (
    <group>
      {birds.map((b, i) => (
        <group
          key={i}
          ref={(el) => {
            groups.current[i] = el
          }}
          scale={b.s}
        >
          <mesh scale={[0.09, 0.09, 0.3]}>
            <sphereGeometry args={[1, 8, 6]} />
            <primitive object={mat} attach="material" />
          </mesh>
          <group
            ref={(el) => {
              wingsL.current[i] = el
            }}
            position={[0.05, 0.05, 0]}
          >
            <mesh position={[0.55, 0, 0]} scale={[1.05, 0.05, 0.3]}>
              <sphereGeometry args={[1, 8, 6]} />
              <primitive object={mat} attach="material" />
            </mesh>
          </group>
          <group
            ref={(el) => {
              wingsR.current[i] = el
            }}
            position={[-0.05, 0.05, 0]}
          >
            <mesh position={[-0.55, 0, 0]} scale={[1.05, 0.05, 0.3]}>
              <sphereGeometry args={[1, 8, 6]} />
              <primitive object={mat} attach="material" />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  )
}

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

function FestivalLayer({ buildings }: { buildings: PlacedBuilding[] }) {
  const festival = useGame((s) => s.festival)
  const refs = useRef<(THREE.Group | null)[]>([])
  const spin = useRef<THREE.Group>(null)
  const def = festival ? FESTIVAL_MAP[festival.id] : null
  const pattern = def?.pattern ?? 'lanterns'
  const palette = def?.colors?.length ? def.colors : [def?.neon ?? '#ffb84d', def?.glow ?? '#ff8a3d']

  const items = useMemo(() => {
    const mk = (count: number, radius: number, yBase: number, yVar: number) =>
      Array.from({ length: count }).map((_, i) => {
        const a = (i / count) * Math.PI * 2 + (i % 3) * 0.13
        const r = radius + ((i * 37) % 10) - 5
        return {
          x: Math.cos(a) * r,
          z: Math.sin(a) * r,
          y: yBase + (i % 5) * yVar,
          s: 0.5 + (i % 3) * 0.18,
          c: palette[i % palette.length],
        }
      })
    switch (pattern) {
      case 'kites':
        return mk(26, 34, 22, 3.5)
      case 'diyas':
        return mk(36, 30, 7, 2.2)
      case 'colors':
        return mk(30, 32, 9, 3)
      case 'garba':
        return mk(28, 26, 5, 1.2)
      case 'rain':
        return mk(24, 33, 12, 2.5)
      case 'tech':
        return mk(20, 36, 15, 4)
      case 'tricolour':
        return Array.from({ length: 27 }).map((_, i) => {
          const band = Math.floor(i / 9)
          const a = ((i % 9) / 9) * Math.PI * 2
          return { x: Math.cos(a) * 30, z: Math.sin(a) * 30, y: 9 + band * 4.5, s: 0.7, c: palette[band % palette.length] }
        })
      case 'marigold':
        return mk(38, 31, 10, 3.2)
      case 'pandal':
        return mk(24, 28, 9, 2.5)
      case 'crescent':
        return mk(20, 34, 18, 3)
      case 'standards':
        return mk(16, 30, 6, 1)
      case 'trees':
        return mk(18, 30, 8, 2)
      case 'candles':
        return mk(30, 28, 4, 1.2)
      case 'eggs':
        return mk(22, 28, 5, 1.5)
      case 'rings':
        return mk(24, 30, 12, 3)
      case 'harvest':
        return mk(20, 30, 7, 2)
      case 'peacock':
        return mk(22, 30, 9, 2.5)
      case 'effigy':
        return mk(7, 26, 13, 4)
      case 'fireworks':
        return mk(24, 38, 24, 5)
      default:
        return mk(18, 32, 16, 3)
    }
  }, [pattern, palette])

  useFrame((state) => {
    refs.current.forEach((c, i) => {
      if (!c || !items[i]) return
      c.position.y = items[i].y + Math.sin(state.clock.elapsedTime * 0.9 + i) * 1.1
      if (pattern === 'kites') {
        c.rotation.z = Math.sin(state.clock.elapsedTime * 1.4 + i) * 0.5
        c.rotation.y += 0.01
      } else {
        c.rotation.y += 0.004
      }
    })
    if (spin.current) {
      if (pattern === 'garba' || pattern === 'tech' || pattern === 'tricolour' || pattern === 'rings' || pattern === 'crescent' || pattern === 'fireworks') spin.current.rotation.y += 0.0016
      if (pattern === 'marigold') spin.current.rotation.y += 0.0007
    }
  })
  if (!def) return null

  const spinning = pattern === 'garba' || pattern === 'tech' || pattern === 'tricolour' || pattern === 'marigold' || pattern === 'rings' || pattern === 'crescent' || pattern === 'fireworks'

  return (
    <group>
      <group ref={spinning ? spin : undefined}>
        {items.map((l, i) => (
          <group
            key={i}
            ref={(el) => {
              refs.current[i] = el
            }}
            position={[l.x, l.y, l.z]}
            scale={l.s}
          >
            {pattern === 'kites' ? (
              <mesh rotation={[0.2, 0, Math.PI / 4]}>
                <coneGeometry args={[0.85, 1.35, 4]} />
                <meshBasicMaterial color={l.c} toneMapped={false} transparent opacity={0.92} />
              </mesh>
            ) : pattern === 'diyas' ? (
              <>
                <mesh position={[0, -0.22, 0]}>
                  <cylinderGeometry args={[0.5, 0.28, 0.34, 10]} />
                  <meshBasicMaterial color={l.c} toneMapped={false} />
                </mesh>
                <mesh position={[0, 0.18, 0]}>
                  <sphereGeometry args={[0.2, 8, 8]} />
                  <meshBasicMaterial color="#fff3c4" toneMapped={false} transparent opacity={0.95} />
                </mesh>
              </>
            ) : pattern === 'rain' ? (
              <mesh rotation={[Math.PI, 0, 0]}>
                <coneGeometry args={[0.95, 0.55, 10]} />
                <meshBasicMaterial color={l.c} toneMapped={false} transparent opacity={0.9} />
              </mesh>
            ) : pattern === 'tech' || pattern === 'fireworks' ? (
              <mesh>
                <octahedronGeometry args={[0.65, 0]} />
                <meshBasicMaterial color={l.c} toneMapped={false} wireframe transparent opacity={0.85} />
              </mesh>
            ) : pattern === 'pandal' ? (
              <mesh>
                <coneGeometry args={[0.8, 1.7, 4]} />
                <meshBasicMaterial color={l.c} toneMapped={false} transparent opacity={0.92} />
              </mesh>
            ) : pattern === 'crescent' ? (
              <>
                <mesh rotation={[0, 0, 2.4]}>
                  <torusGeometry args={[0.5, 0.14, 8, 20, Math.PI * 1.35]} />
                  <meshBasicMaterial color={l.c} toneMapped={false} />
                </mesh>
                <mesh position={[0.45, 0.35, 0]}>
                  <sphereGeometry args={[0.11, 8, 8]} />
                  <meshBasicMaterial color="#fff3c4" toneMapped={false} />
                </mesh>
              </>
            ) : pattern === 'standards' ? (
              <>
                <mesh position={[0, -0.4, 0]}>
                  <cylinderGeometry args={[0.035, 0.035, 2.2, 6]} />
                  <meshBasicMaterial color="#cbb98a" toneMapped={false} />
                </mesh>
                <mesh position={[0.3, 0.45, 0]}>
                  <boxGeometry args={[0.65, 0.9, 0.05]} />
                  <meshBasicMaterial color={l.c} toneMapped={false} side={THREE.DoubleSide} />
                </mesh>
              </>
            ) : pattern === 'trees' ? (
              <>
                <mesh position={[0, -0.1, 0]}>
                  <coneGeometry args={[0.62, 1.5, 10]} />
                  <meshBasicMaterial color={l.c} toneMapped={false} />
                </mesh>
                <mesh position={[0, 0.85, 0]}>
                  <sphereGeometry args={[0.13, 8, 8]} />
                  <meshBasicMaterial color="#ffd24d" toneMapped={false} />
                </mesh>
              </>
            ) : pattern === 'candles' ? (
              <>
                <mesh position={[0, -0.25, 0]}>
                  <cylinderGeometry args={[0.09, 0.11, 0.6, 8]} />
                  <meshBasicMaterial color={l.c} toneMapped={false} />
                </mesh>
                <mesh position={[0, 0.18, 0]}>
                  <sphereGeometry args={[0.09, 8, 8]} />
                  <meshBasicMaterial color="#fff3c4" toneMapped={false} />
                </mesh>
              </>
            ) : pattern === 'eggs' ? (
              <mesh scale={[1, 1.35, 1]}>
                <sphereGeometry args={[0.34, 10, 10]} />
                <meshBasicMaterial color={l.c} toneMapped={false} transparent opacity={0.92} />
              </mesh>
            ) : pattern === 'rings' ? (
              <mesh rotation={[0.3, 0, 0]}>
                <torusGeometry args={[0.55, 0.1, 8, 24]} />
                <meshBasicMaterial color={l.c} toneMapped={false} />
              </mesh>
            ) : pattern === 'harvest' ? (
              <mesh rotation={[Math.PI, 0, 0]}>
                <coneGeometry args={[0.45, 1.2, 8]} />
                <meshBasicMaterial color={l.c} toneMapped={false} />
              </mesh>
            ) : pattern === 'peacock' ? (
              <>
                <mesh scale={[1, 1.4, 0.35]}>
                  <coneGeometry args={[0.5, 1.1, 10]} />
                  <meshBasicMaterial color={l.c} toneMapped={false} transparent opacity={0.92} />
                </mesh>
                <mesh position={[0, 0.15, 0.22]}>
                  <sphereGeometry args={[0.1, 8, 8]} />
                  <meshBasicMaterial color="#ffd24d" toneMapped={false} />
                </mesh>
              </>
            ) : pattern === 'effigy' ? (
              <>
                <mesh position={[0, -0.3, 0]}>
                  <coneGeometry args={[0.55, 2.1, 8]} />
                  <meshBasicMaterial color={l.c} toneMapped={false} transparent opacity={0.95} />
                </mesh>
                <mesh position={[0, 0.95, 0]}>
                  <sphereGeometry args={[0.26, 8, 8]} />
                  <meshBasicMaterial color="#ffd24d" toneMapped={false} />
                </mesh>
              </>
            ) : (
              <>
                <mesh>
                  <sphereGeometry args={[(pattern === 'colors' ? 0.34 : 0.55), 10, 10]} />
                  <meshBasicMaterial color={l.c} toneMapped={false} transparent opacity={0.85} />
                </mesh>
                <mesh position={[0, 0, 0]}>
                  <sphereGeometry args={[1.1, 8, 8]} />
                  <meshBasicMaterial
                    color={l.c}
                    transparent
                    opacity={0.09}
                    depthWrite={false}
                    blending={THREE.AdditiveBlending}
                    toneMapped={false}
                  />
                </mesh>
              </>
            )}
          </group>
        ))}
      </group>
      <pointLight position={[0, 26, 0]} color={def.glow} intensity={pattern === 'marigold' ? 170 : 110} distance={110} decay={1.6} />
      <mesh position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={pattern === 'marigold' ? [26, 34, 64] : [30, 34, 64]} />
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
      {pattern === 'garba' && (
        <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[12, 15, 48]} />
          <meshBasicMaterial color={palette[0]} transparent opacity={0.3} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      )}
          <FestivalStreetDecor def={def} buildings={buildings} />
    </group>
  )
}

/* ─────────────────────── festival street dressing ───────────────────────
   Banners, entrance arches, string lights, temporary stalls and a stage,
   anchored to the city's cultural building (or central plaza). */

function makeFestivalSignTexture(def: FestivalDef) {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 260
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#081120'
    ctx.fillRect(0, 0, 640, 260)
    ctx.strokeStyle = def.neon
    ctx.lineWidth = 10
    ctx.strokeRect(14, 14, 612, 232)
    ctx.strokeStyle = def.glow
    ctx.lineWidth = 3
    ctx.strokeRect(34, 34, 572, 192)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#f4fbff'
    ctx.font = '700 74px Rajdhani, Mukta, sans-serif'
    ctx.fillText(def.name.toUpperCase(), 320, 124)
    ctx.fillStyle = def.neon
    ctx.font = '500 52px "Tiro Devanagari Hindi", Mukta, serif'
    ctx.fillText(def.hindi, 320, 196)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function FestivalStreetDecor({ def, buildings }: { def: FestivalDef; buildings: PlacedBuilding[] }) {
  const signTex = useMemo(() => makeFestivalSignTexture(def), [def])
  const bulbsRef = useRef<THREE.InstancedMesh>(null)

  const layout = useMemo(() => {
    const roadCells = buildings.filter((b) => b.typeId === 'road')
    const roadSetLocal = new Set(roadCells.map((b) => `${b.x},${b.z}`))
    const anchorB =
      buildings.find((b) => getBuildingDef(b.typeId)?.category === 'culture') ??
      buildings.find((b) => b.typeId === 'stadium') ??
      buildings.find((b) => b.typeId === 'park') ??
      buildings.find((b) => b.typeId === 'market')
    let anchor = { x: 0, z: 0 }
    if (anchorB) {
      const bd = getBuildingDef(anchorB.typeId)
      const [w, d] = bd ? footprintOf(bd, anchorB.rotation) : [1, 1]
      anchor = cellToWorld(anchorB.x + Math.floor(w / 2), anchorB.z + Math.floor(d / 2))
    }
    const sortedRoads = roadCells
      .map((b) => ({ b, p: cellToWorld(b.x, b.z) }))
      .sort((a, z) => Math.hypot(a.p.x - anchor.x, a.p.z - anchor.z) - Math.hypot(z.p.x - anchor.x, z.p.z - anchor.z))
    const banners = sortedRoads.filter((_, i) => i % 5 === 0).slice(0, 8).map((r) => r.p)
    const intersections = sortedRoads
      .filter(({ b }) => roadSetLocal.has(`${b.x + 1},${b.z}`) && roadSetLocal.has(`${b.x - 1},${b.z}`) && roadSetLocal.has(`${b.x},${b.z + 1}`) && roadSetLocal.has(`${b.x},${b.z - 1}`))
      .slice(0, 3)
      .map((r) => r.p)
    const bulbs: { x: number; y: number; z: number; c: string }[] = []
    sortedRoads.slice(0, 30).forEach((r, ci) => {
      for (let k = 0; k < 3; k++) {
        bulbs.push({
          x: r.p.x - 1.4 + k * 1.4,
          y: 5.4 - Math.sin((k / 2) * Math.PI) * 0.5,
          z: r.p.z + (ci % 2 === 0 ? 1.6 : -1.6),
          c: def.colors[(ci * 3 + k) % def.colors.length],
        })
      }
    })
    const stalls = Array.from({ length: 6 }).map((_, i) => {
      const a = 0.5 + i * 1.05
      const r = 11 + ((i * 29) % 5)
      return {
        x: anchor.x + Math.cos(a) * r,
        z: anchor.z + Math.sin(a) * r,
        rot: -a + Math.PI / 2,
        canopy: def.colors[i % def.colors.length],
        counter: def.colors[(i + 2) % def.colors.length],
      }
    })
    return { anchor, banners, intersections, bulbs, stalls, stage: { x: anchor.x + 10, z: anchor.z - 8 } }
  }, [buildings, def])

  useLayoutEffect(() => {
    const mesh = bulbsRef.current
    if (!mesh) return
    const dummy = new THREE.Object3D()
    layout.bulbs.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z)
      dummy.scale.setScalar(1)
      dummy.rotation.set(0, 0, 0)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      mesh.setColorAt(i, new THREE.Color(b.c))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [layout])

  const stageFace = Math.atan2(layout.anchor.x - layout.stage.x, layout.anchor.z - layout.stage.z)

  return (
    <group>
      {/* celebration stage facing the anchor building */}
      <group position={[layout.stage.x, 0, layout.stage.z]} rotation={[0, stageFace, 0]}>
        <mesh position={[0, 0.55, 0]} receiveShadow>
          <boxGeometry args={[11, 1.1, 6]} />
          <meshStandardMaterial color="#101c2c" roughness={0.5} metalness={0.4} />
        </mesh>
        <mesh position={[0, 1.14, 3.02]}>
          <boxGeometry args={[11, 0.16, 0.08]} />
          <meshBasicMaterial color={def.neon} toneMapped={false} />
        </mesh>
        <mesh position={[0, 3.4, -2.9]}>
          <planeGeometry args={[12.5, 4.6]} />
          <meshBasicMaterial map={signTex} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
        {[-5.6, 5.6].map((x) => (
          <group key={x}>
            <mesh position={[x, 3, -2.9]}>
              <cylinderGeometry args={[0.09, 0.09, 6, 6]} />
              <meshStandardMaterial color="#8fa3b8" roughness={0.4} metalness={0.7} />
            </mesh>
            <mesh position={[x, 6.2, -2.9]}>
              <sphereGeometry args={[0.34, 10, 10]} />
              <meshBasicMaterial color={def.glow} toneMapped={false} />
            </mesh>
          </group>
        ))}
        <pointLight position={[0, 5, 2]} color={def.glow} intensity={60} distance={30} decay={1.7} />
      </group>

      {/* temporary festival stalls around the anchor */}
      {layout.stalls.map((s, i) => (
        <group key={i} position={[s.x, 0, s.z]} rotation={[0, s.rot, 0]}>
          <mesh position={[0, 0.55, 0]} castShadow>
            <boxGeometry args={[2.5, 1.1, 1.3]} />
            <meshStandardMaterial color="#1c2b3f" roughness={0.6} metalness={0.25} />
          </mesh>
          <mesh position={[0, 1.35, 0]}>
            <boxGeometry args={[2.5, 0.14, 1.3]} />
            <meshBasicMaterial color={s.counter} toneMapped={false} />
          </mesh>
          <mesh position={[0, 2.35, 0]} rotation={[0.16, 0, 0]} castShadow>
            <boxGeometry args={[3, 0.12, 2]} />
            <meshBasicMaterial color={s.canopy} toneMapped={false} side={THREE.DoubleSide} />
          </mesh>
          {[-1.3, 1.3].map((x) => (
            <mesh key={x} position={[x, 1.15, 0.8]}>
              <cylinderGeometry args={[0.045, 0.045, 2.3, 6]} />
              <meshStandardMaterial color="#8fa3b8" roughness={0.4} metalness={0.7} />
            </mesh>
          ))}
          {[-0.8, 0, 0.8].map((x, gi) => (
            <mesh key={x} position={[x, 1.55, 0.2]}>
              <sphereGeometry args={[0.17, 8, 8]} />
              <meshBasicMaterial color={def.colors[(i + gi) % def.colors.length]} toneMapped={false} />
            </mesh>
          ))}
        </group>
      ))}

      {/* street banners with festival signage */}
      {layout.banners.map((p, i) => (
        <group key={i} position={[p.x + 1.7, 0, p.z - 1.7]} rotation={[0, (i % 2 === 0 ? 0 : Math.PI / 2) + 0.35, 0]}>
          <mesh position={[0, 3.1, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.09, 6.2, 6]} />
            <meshStandardMaterial color="#8fa3b8" roughness={0.4} metalness={0.7} />
          </mesh>
          <mesh position={[1.25, 5.15, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.045, 0.045, 2.5, 6]} />
            <meshStandardMaterial color="#8fa3b8" roughness={0.4} metalness={0.7} />
          </mesh>
          <mesh position={[1.25, 4.35, 0]}>
            <planeGeometry args={[2.4, 1.5]} />
            <meshBasicMaterial map={signTex} toneMapped={false} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[1.25, 5.35, 0]}>
            <sphereGeometry args={[0.14, 8, 8]} />
            <meshBasicMaterial color={def.neon} toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* entrance arches over intersections */}
      {layout.intersections.map((p, i) => (
        <group key={i} position={[p.x, 0, p.z]} rotation={[0, i % 2 === 0 ? Math.PI / 2 : 0, 0]}>
          <mesh position={[0, 0.1, 0]}>
            <torusGeometry args={[3.4, 0.16, 8, 24, Math.PI]} />
            <meshBasicMaterial color={def.colors[i % def.colors.length]} toneMapped={false} />
          </mesh>
          {[-3.4, 3.4].map((x) => (
            <mesh key={x} position={[x, 0.6, 0]}>
              <cylinderGeometry args={[0.12, 0.14, 1.3, 6]} />
              <meshStandardMaterial color="#8fa3b8" roughness={0.4} metalness={0.7} />
            </mesh>
          ))}
          <mesh position={[0, 3.65, 0]}>
            <sphereGeometry args={[0.3, 10, 10]} />
            <meshBasicMaterial color={def.glow} toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* string lights along nearby streets */}
      <instancedMesh ref={bulbsRef} args={[undefined, undefined, Math.max(1, layout.bulbs.length)]}>
        <sphereGeometry args={[0.1, 6, 6]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </instancedMesh>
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
