import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { BUILDINGS } from '../game/catalog'
import { Avatar } from './Avatar'
import { BuildingModel } from './BuildingModels'
import { useGame } from '../game/store'
import { getEnvironmentTexture } from './textures'
import { matNeon, updateCityLighting } from './materials'
import { useEffect } from 'react'

const HERO: { id: string; x: number; z: number; rot: number; tier: number }[] = [
  { id: 'tower', x: 0, z: -3, rot: 0, tier: 2 },
  { id: 'apartment', x: -9, z: -6, rot: 0, tier: 2 },
  { id: 'mall', x: 9, z: -4, rot: 1, tier: 1 },
  { id: 'chai', x: -8, z: 4, rot: 0, tier: 2 },
  { id: 'techpark', x: 8, z: 7, rot: 0, tier: 2 },
  { id: 'cinema', x: -13, z: 10, rot: 1, tier: 1 },
  { id: 'park', x: 2, z: 10, rot: 0, tier: 2 },
  { id: 'metro', x: 15, z: 12, rot: 1, tier: 1 },
]

function ShowcaseCity() {
  const group = useRef<THREE.Group>(null)
  useFrame((state) => {
    if (!group.current) return
    group.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.09) * 0.16
    group.current.position.y = Math.sin(state.clock.elapsedTime * 0.4) * 0.25
  })
  return (
    <group ref={group} position={[0, -1, 0]}>
      <mesh position={[0, -0.9, 0]} receiveShadow>
        <cylinderGeometry args={[30, 31.2, 1.8, 64]} />
        <meshStandardMaterial color="#070d18" roughness={0.55} metalness={0.6} />
      </mesh>
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[29.6, 64]} />
        <meshStandardMaterial color="#0a1424" roughness={0.7} metalness={0.45} />
      </mesh>
      {[12, 20, 28].map((r, i) => (
        <mesh key={r} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[r, r + 0.14, 72]} />
          <primitive object={matNeon(i === 1 ? '#ff3d9a' : '#22e3ff')} attach="material" />
        </mesh>
      ))}
      {Array.from({ length: 28 }).map((_, i) => {
        const a = (i / 28) * Math.PI * 2
        const r = 29
        return (
          <mesh key={i} position={[Math.cos(a) * r, 0.12, Math.sin(a) * r]}>
            <boxGeometry args={[1.4, 0.12, 0.18]} />
            <primitive object={matNeon(i % 3 === 0 ? '#ffd24d' : '#22e3ff')} attach="material" />
          </mesh>
        )
      })}
      {HERO.map((h) => {
        const def = BUILDINGS[h.id]
        if (!def) return null
        return (
          <group key={h.id} position={[h.x, 0, h.z]} rotation={[0, (h.rot * Math.PI) / 2, 0]}>
            <BuildingModel def={def} tier={h.tier} seed={h.x * 17 + h.z * 7} />
          </group>
        )
      })}
      {/* neon street paths */}
      {[
        { x: 0, z: -8, w: 1.2, d: 18 },
        { x: -5, z: 1, w: 12, d: 1.1 },
        { x: 7, z: 2, w: 1.1, d: 14 },
      ].map((p, i) => (
        <mesh key={i} position={[p.x, 0.05, p.z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[p.w, p.d]} />
          <meshStandardMaterial color="#111b2c" roughness={0.35} metalness={0.7} />
        </mesh>
      ))}
      {[
        { x: 0, z: -8, w: 0.1, d: 18 },
        { x: 7, z: 2, w: 0.1, d: 14 },
      ].map((p, i) => (
        <mesh key={i} position={[p.x, 0.08, p.z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[p.w, p.d]} />
          <primitive object={matNeon('#ffc46b')} attach="material" />
        </mesh>
      ))}
    </group>
  )
}

function ShowcaseAvatar() {
  const avatar = useGame((s) => s.avatar)
  return (
    <group position={[0, 0.85, 18]} rotation={[0, Math.PI, 0]} scale={1.55}>
      <mesh position={[0, -0.16, 0]} receiveShadow>
        <cylinderGeometry args={[2.1, 2.3, 0.24, 32]} />
        <meshStandardMaterial color="#0b1524" roughness={0.4} metalness={0.65} />
      </mesh>
      <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.75, 1.95, 40]} />
        <primitive object={matNeon('#38d9ff')} attach="material" />
      </mesh>
      <Avatar config={avatar} showGlow={false} />
      <pointLight position={[0, 2.3, 1.2]} intensity={22} distance={10} decay={1.7} color="#d8f2ff" />
    </group>
  )
}

function FloatingRing() {
  const ref = useRef<THREE.Mesh>(null)
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.z += dt * 0.12
  })
  return (
    <mesh ref={ref} position={[0, 18, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[24, 0.16, 6, 96]} />
      <primitive object={matNeon('#8b5cff')} attach="material" />
    </mesh>
  )
}

function FloatingLights() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const items = useMemo(
    () =>
      Array.from({ length: 40 }).map((_, i) => ({
        a: (i / 40) * Math.PI * 2,
        r: 16 + (i % 6) * 2.6,
        y: 5 + (i % 9) * 2.2 + Math.random() * 3,
        s: 0.5 + Math.random() * 0.7,
      })),
    [],
  )
  useFrame((state) => {
    if (!ref.current) return
    items.forEach((p, i) => {
      const a = p.a + state.clock.elapsedTime * 0.03
      dummy.position.set(Math.cos(a) * p.r, p.y + Math.sin(state.clock.elapsedTime * 0.6 + i) * 0.8, Math.sin(a) * p.r)
      dummy.scale.setScalar(p.s)
      dummy.updateMatrix()
      ref.current!.setMatrixAt(i, dummy.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, 40]}>
      <sphereGeometry args={[0.12, 6, 6]} />
      <meshBasicMaterial color="#ffd9a8" toneMapped={false} />
    </instancedMesh>
  )
}

function Env() {
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    scene.environment = getEnvironmentTexture()
    scene.environmentIntensity = 0.7
    scene.fog = new THREE.FogExp2('#050912', 0.012)
    return () => {
      scene.environment = null
      scene.fog = null
    }
  }, [scene])
  return null
}

/* ───────────────── title day/night cycle ─────────────────
   The home screen runs its own accelerated day (90s loop) starting at
   golden hour: sunset → starry night → sunrise → morning → noon → dusk… */

const TITLE_CYCLE = 90
const titleHour = (t: number) => (17.5 + (t * 24) / TITLE_CYCLE) % 24

function daylightOfHour(h: number) {
  const sm = (a: number, b: number, x: number) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
  }
  if (h < 5) return 0
  if (h < 7) return sm(5, 7, h)
  if (h < 17) return 1
  if (h < 19) return 1 - sm(17, 19, h)
  return 0
}

const TITLE_SKY_STOPS: [number, string, string][] = [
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

function skyColorsAt(h: number, top: THREE.Color, hor: THREE.Color) {
  let i = 0
  while (i < TITLE_SKY_STOPS.length - 2 && h > TITLE_SKY_STOPS[i + 1][0]) i++
  const [h0, t0, o0] = TITLE_SKY_STOPS[i]
  const [h1, t1, o1] = TITLE_SKY_STOPS[i + 1]
  const f = Math.max(0, Math.min(1, (h - h0) / Math.max(0.001, h1 - h0)))
  top.set(t0).lerp(new THREE.Color(t1), f)
  hor.set(o0).lerp(new THREE.Color(o1), f)
}

function makeTitleGlowTexture() {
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
  return new THREE.CanvasTexture(c)
}

function TitleSkyDome() {
  const scene = useThree((s) => s.scene)
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          top: { value: new THREE.Color('#1c2447') },
          horizon: { value: new THREE.Color('#ff8a5c') },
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
  const top = useMemo(() => new THREE.Color(), [])
  const hor = useMemo(() => new THREE.Color(), [])
  const lastNight = useRef(-1)

  useFrame((state) => {
    const h = titleHour(state.clock.elapsedTime)
    skyColorsAt(h, top, hor)
    ;(mat.uniforms.top.value as THREE.Color).copy(top)
    ;(mat.uniforms.horizon.value as THREE.Color).copy(hor)
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.copy(hor).lerp(new THREE.Color('#93a7bd'), 0.35)
      scene.fog.density = 0.0062
    }
    const night = 1 - daylightOfHour(h)
    const rounded = Math.round(night * 20) / 20
    if (rounded !== lastNight.current) {
      lastNight.current = rounded
      updateCityLighting(night)
    }
  })

  return (
    <mesh material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[470, 24, 16]} />
    </mesh>
  )
}

function TitleStars() {
  const ref = useRef<THREE.Points>(null)
  const positions = useMemo(() => {
    const arr = new Float32Array(1500 * 3)
    for (let i = 0; i < 1500; i++) {
      const r = 300 + Math.random() * 140
      const theta = Math.random() * Math.PI * 2
      const phi = Math.random() * Math.PI * 0.5
      arr[i * 3] = Math.cos(theta) * Math.sin(phi) * r
      arr[i * 3 + 1] = 25 + Math.cos(phi) * r
      arr[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * r
    }
    return arr
  }, [])
  useFrame((state) => {
    if (!ref.current) return
    const h = titleHour(state.clock.elapsedTime)
    const nf = Math.max(0, Math.min(1, (0.28 - daylightOfHour(h)) / 0.28))
    ;(ref.current.material as THREE.PointsMaterial).opacity =
      nf * (0.88 + Math.sin(state.clock.elapsedTime * 1.7) * 0.12)
  })
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#d8ecff" size={1.1} sizeAttenuation transparent opacity={0} depthWrite={false} fog={false} toneMapped={false} />
    </points>
  )
}

function TitleClouds() {
  const group = useRef<THREE.Group>(null)
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.88,
        roughness: 1,
        depthWrite: false,
        fog: false,
        emissive: '#ffffff',
        emissiveIntensity: 0.14,
      }),
    [],
  )
  const clouds = useMemo(
    () =>
      Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2 + Math.sin(i * 37.7) * 0.35
        const r = 170 + ((Math.sin(i * 91.3) * 0.5 + 0.5) * 130)
        const s = 17 + ((Math.sin(i * 57.1) * 0.5 + 0.5) * 15)
        return {
          x: Math.cos(a) * r,
          z: Math.sin(a) * r,
          y: 46 + ((Math.sin(i * 23.9) * 0.5 + 0.5) * 38),
          s,
          puffs: [
            { x: 0, y: 0, z: 0, k: 1 },
            { x: 0.72, y: 0.1, z: 0.12, k: 0.72 },
            { x: -0.66, y: 0.06, z: -0.08, k: 0.78 },
            { x: 0.24, y: 0.24, z: -0.3, k: 0.62 },
          ],
        }
      }),
    [],
  )
  const top = useMemo(() => new THREE.Color(), [])
  const hor = useMemo(() => new THREE.Color(), [])
  const tmp = useMemo(() => new THREE.Color(), [])
  useFrame((state, dt) => {
    if (group.current) group.current.rotation.y += dt * 0.005
    const h = titleHour(state.clock.elapsedTime)
    skyColorsAt(h, top, hor)
    const day = daylightOfHour(h)
    tmp.copy(hor).lerp(new THREE.Color('#ffffff'), 0.35 + day * 0.55)
    mat.color.copy(tmp)
    mat.emissive.copy(tmp)
    mat.opacity = 0.5 + day * 0.4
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
    </group>
  )
}

function TitleSunMoon() {
  const sun = useRef<THREE.Group>(null)
  const moon = useRef<THREE.Group>(null)
  const sunMat = useRef<THREE.MeshBasicMaterial>(null)
  const sunGlow = useRef<THREE.SpriteMaterial>(null)
  const glowTex = useMemo(() => makeTitleGlowTexture(), [])
  const warm = useMemo(() => new THREE.Color('#ff8a3c'), [])
  const noon = useMemo(() => new THREE.Color('#fff2b8'), [])
  const tmp = useMemo(() => new THREE.Color(), [])

  useFrame((state) => {
    const h = titleHour(state.clock.elapsedTime)
    if (sun.current) {
      const sp = (h - 6) / 12
      const elev = Math.sin(sp * Math.PI)
      sun.current.visible = sp > -0.04 && sp < 1.04 && elev > 0.015
      if (sun.current.visible) {
        sun.current.position.set(Math.cos(sp * Math.PI) * 420, Math.max(7, elev * 300), -190)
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
      const nf = Math.max(0, Math.min(1, (0.28 - daylightOfHour(h)) / 0.28))
      const elev = Math.sin(mp * Math.PI)
      moon.current.visible = mp >= 0 && mp <= 1 && nf > 0.04
      if (moon.current.visible) {
        moon.current.position.set(-Math.cos(mp * Math.PI) * 410, Math.max(12, elev * 300), -170)
      }
    }
  })

  return (
    <>
      <group ref={sun}>
        <mesh>
          <sphereGeometry args={[16, 20, 16]} />
          <meshBasicMaterial ref={sunMat} color="#fff2b8" fog={false} toneMapped={false} />
        </mesh>
        <sprite scale={[150, 150, 1]}>
          <spriteMaterial ref={sunGlow} map={glowTex} color="#ffb84d" transparent opacity={0.7} depthWrite={false} fog={false} toneMapped={false} />
        </sprite>
      </group>
      <group ref={moon}>
        <mesh>
          <sphereGeometry args={[11, 20, 16]} />
          <meshBasicMaterial color="#e6eeff" fog={false} toneMapped={false} />
        </mesh>
        <sprite scale={[58, 58, 1]}>
          <spriteMaterial map={glowTex} color="#bcd4ff" transparent opacity={0.32} depthWrite={false} fog={false} toneMapped={false} />
        </sprite>
      </group>
    </>
  )
}

function TitleLights() {
  const sun = useRef<THREE.DirectionalLight>(null)
  const amb = useRef<THREE.AmbientLight>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const p1 = useRef<THREE.PointLight>(null)
  const p2 = useRef<THREE.PointLight>(null)
  const warm = useMemo(() => new THREE.Color('#ff9a4c'), [])
  const noon = useMemo(() => new THREE.Color('#fff1d6'), [])
  const moonlight = useMemo(() => new THREE.Color('#9db8ff'), [])
  const hemiDay = useMemo(() => new THREE.Color('#bfe3ff'), [])
  const hemiNight = useMemo(() => new THREE.Color('#44507a'), [])
  const tmp = useMemo(() => new THREE.Color(), [])

  useFrame((state) => {
    const h = titleHour(state.clock.elapsedTime)
    const day = daylightOfHour(h)
    const sp = (h - 6) / 12
    const elev = Math.sin(sp * Math.PI)
    if (sun.current) {
      if (day > 0.03) {
        sun.current.position.set(Math.cos(sp * Math.PI) * 60, Math.max(9, elev * 70), -35)
        sun.current.color.copy(warm).lerp(noon, Math.min(1, elev * 1.5))
        sun.current.intensity = 0.3 + day * 1.45
      } else {
        const nightHour = h >= 18.5 ? h - 18.5 : h + 5.5
        const mp = Math.max(0, Math.min(1, nightHour / 11))
        sun.current.position.set(-Math.cos(mp * Math.PI) * 50, 55, -25)
        sun.current.color.copy(moonlight)
        sun.current.intensity = 0.4
      }
    }
    if (amb.current) amb.current.intensity = 0.24 + day * 0.3
    if (hemi.current) {
      hemi.current.intensity = 0.32 + day * 0.45
      hemi.current.color.copy(tmp.copy(hemiNight).lerp(hemiDay, day))
    }
    if (p1.current) p1.current.intensity = 90 * (0.72 + (1 - day) * 0.45)
    if (p2.current) p2.current.intensity = 70 * (0.72 + (1 - day) * 0.45)
  })

  return (
    <>
      <ambientLight ref={amb} intensity={0.4} />
      <hemisphereLight ref={hemi} intensity={0.55} color="#9fd8ff" groundColor="#1a2030" />
      <directionalLight ref={sun} position={[26, 40, 20]} intensity={1.35} color="#ffe6c2" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-40} shadow-camera-right={40} shadow-camera-top={40} shadow-camera-bottom={-40} />
      <pointLight ref={p1} position={[-18, 16, 18]} intensity={90} distance={60} decay={1.6} color="#22e3ff" />
      <pointLight ref={p2} position={[20, 12, -14]} intensity={70} distance={60} decay={1.6} color="#ff3d9a" />
    </>
  )
}

export function TitleScene() {
  return (
    <>
      <color attach="background" args={['#050912']} />
      <fogExp2 attach="fog" args={['#050912', 0.011]} />
      <Env />
      <TitleSkyDome />
      <TitleStars />
      <TitleClouds />
      <TitleSunMoon />
      <TitleLights />
      <ShowcaseCity />
      <ShowcaseAvatar />
      <FloatingRing />
      <FloatingLights />
      <OrbitControls
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.06}
        autoRotate
        autoRotateSpeed={0.32}
        minDistance={28}
        maxDistance={62}
        minPolarAngle={0.55}
        maxPolarAngle={1.38}
        target={[0, 4, 0]}
      />
    </>
  )
}
