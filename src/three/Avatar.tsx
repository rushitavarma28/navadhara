import { memo, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import type { AvatarConfig } from '../game/types'
import { getFabricTexture, getHairTexture, getRadialGlowTexture, getSkinTexture } from './textures'
import {
  IDLE_POSE,
  addPoseScaled,
  damp,
  lerp,
  sampleAir,
  sampleRun,
  sampleWalk,
  smoothstep,
  zeroPose,
  type AvatarPose,
} from './avatarAnim'

export interface AvatarMotion {
  speed: number
  running: boolean
  grounded: boolean
  vy: number
  /** Planar ground speed in world units/sec (drives the locomotion blend tree + stride phase). */
  worldSpeed?: number
}

interface Props {
  config: AvatarConfig
  motion?: React.MutableRefObject<AvatarMotion>
  showGlow?: boolean
}

const SKIN_TONES = ['#e6b28c', '#c88a61', '#9a6244']

/* ───────────────── sculpted geometry helpers ─────────────────
   The body is built from lathe profiles (continuous torso/garment silhouettes)
   and vertex-tapered capsules (limbs with muscle taper) instead of raw
   primitives, then deformed for the head — seamless overlaps at the joints
   (deltoid caps, shoulder bridges, hip blend) hide the segment seams. */

type TaperFn = (u: number) => number // u: 0 at bottom → 1 at top
const _v = new THREE.Vector3()

function taperGeometry(geo: THREE.BufferGeometry, fn: TaperFn, zScale = 1) {
  geo.computeBoundingBox()
  const bb = geo.boundingBox!
  const minY = bb.min.y
  const height = Math.max(0.0001, bb.max.y - bb.min.y)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    _v.fromBufferAttribute(pos, i)
    const u = (_v.y - minY) / height
    const s = fn(Math.max(0, Math.min(1, u)))
    pos.setXYZ(i, _v.x * s, _v.y, _v.z * s * zScale)
  }
  geo.computeVertexNormals()
  return geo
}

const gauss = (u: number, c: number, w: number) => Math.exp(-((u - c) * (u - c)) / (w * w))
const TAPERS: Record<string, TaperFn> = {
  thigh: (u) => 0.72 + 0.42 * Math.pow(u, 0.85), // hip thick → knee narrow
  shin: (u) => 0.6 + 0.34 * u + 0.14 * gauss(u, 0.74, 0.2), // calf bulge → slim ankle
  upperArm: (u) => 0.76 + 0.44 * Math.pow(u, 1.1), // deltoid → elbow
  forearm: (u) => 0.64 + 0.3 * u + 0.13 * gauss(u, 0.68, 0.22), // muscle → wrist
  hairBack: (u) => 0.68 + 0.45 * Math.pow(u, 0.8),
  ponytail: (u) => 0.4 + 0.72 * Math.pow(u, 1.2),
  finger: (u) => 0.78 + 0.26 * u,
  limb: (u) => 0.8 + 0.25 * u,
}

const geoCache = new Map<string, THREE.BufferGeometry>()
function taperedCapsule(key: string, r: number, len: number, zScale = 1) {
  const id = `${key}-${r}-${len}-${zScale}`
  const hit = geoCache.get(id)
  if (hit) return hit
  const g = taperGeometry(new THREE.CapsuleGeometry(r, len, 5, 14), TAPERS[key] ?? TAPERS.limb, zScale)
  geoCache.set(id, g)
  return g
}

function latheFromProfile(profile: [number, number][], segments = 28, phiStart = 0, phiLength = Math.PI * 2) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y))
  return new THREE.LatheGeometry(pts, segments, phiStart, phiLength)
}

/** Continuous female torso silhouette (pelvis → waist → bust → shoulders → neck). */
const TORSO_PROFILE: [number, number][] = [
  [0.012, -0.30], [0.10, -0.29], [0.15, -0.25], [0.172, -0.18], [0.167, -0.11],
  [0.14, -0.02], [0.131, 0.05], [0.138, 0.13], [0.152, 0.21], [0.149, 0.28],
  [0.132, 0.35], [0.105, 0.41], [0.07, 0.45], [0.052, 0.47],
]
const garmentProfile = (pad: number, topY = 0.43): [number, number][] =>
  TORSO_PROFILE.filter(([, y]) => y <= topY + 0.001).map(([r, y]) => [r + pad, y] as [number, number])

const KURTA_PROFILE: [number, number][] = [
  [0.205, -0.62], [0.208, -0.52], [0.196, -0.38], [0.184, -0.22],
  ...TORSO_PROFILE.filter(([, y]) => y > -0.22 && y <= 0.431).map(([r, y]) => [r + 0.016, y] as [number, number]),
]

/** Sphere deformed into a head: tapered jaw/chin, flatter face plane, narrower temples. */
function makeHeadGeometry() {
  const r = 0.14
  const geo = new THREE.SphereGeometry(r, 32, 24)
  const pos = geo.attributes.position
  const sstep = (a: number, b: number, x: number) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
  }
  for (let i = 0; i < pos.count; i++) {
    _v.fromBufferAttribute(pos, i)
    const ny = _v.y / r
    if (ny < 0) {
      const t = -ny
      const jaw = 1 - 0.3 * sstep(0, 1, t)
      _v.x *= jaw
      _v.z *= 1 - 0.16 * sstep(0.2, 1, t)
      if (_v.z > 0 && ny < -0.68) _v.z += 0.006 * ((-ny - 0.68) / 0.32) // chin
    }
    if (ny > 0.25) _v.x *= 1 - 0.07 * sstep(0.25, 1, ny) // temples
    if (_v.z > 0.08) _v.z = 0.08 + (_v.z - 0.08) * 0.9 // flatter face plane
    if (_v.z > 0 && ny > -0.2 && ny < 0.35) _v.z *= 1.0 // keep mid-face curve
    pos.setXYZ(i, _v.x, _v.y, _v.z)
  }
  geo.computeVertexNormals()
  return geo
}

function Finger({ material, total = 0.08, curl = 0.55, r = 0.0085 }: { material: THREE.Material; total?: number; curl?: number; r?: number }) {
  const segLens = [total * 0.42, total * 0.33, total * 0.25]
  const segGeo = (len: number) => taperedCapsule('finger', r, Math.max(0.004, len - r * 1.2))
  return (
    <group>
      <group rotation={[curl * 0.7, 0, 0]}>
        <mesh position={[0, -segLens[0] / 2, 0]} castShadow>
          <primitive object={segGeo(segLens[0])} attach="geometry" />
          <primitive object={material} attach="material" />
        </mesh>
        <group position={[0, -segLens[0], 0]} rotation={[curl * 0.55, 0, 0]}>
          <mesh position={[0, -segLens[1] / 2, 0]} castShadow>
            <primitive object={segGeo(segLens[1])} attach="geometry" />
            <primitive object={material} attach="material" />
          </mesh>
          <group position={[0, -segLens[1], 0]} rotation={[curl * 0.45, 0, 0]}>
            <mesh position={[0, -segLens[2] / 2, 0]} castShadow>
              <primitive object={segGeo(segLens[2])} attach="geometry" />
              <primitive object={material} attach="material" />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  )
}

function AvatarImpl({ config, motion, showGlow = true }: Props) {
  const hipL = useRef<THREE.Group>(null)
  const hipR = useRef<THREE.Group>(null)
  const kneeL = useRef<THREE.Group>(null)
  const kneeR = useRef<THREE.Group>(null)
  const shoulderL = useRef<THREE.Group>(null)
  const shoulderR = useRef<THREE.Group>(null)
  const elbowL = useRef<THREE.Group>(null)
  const elbowR = useRef<THREE.Group>(null)
  const torso = useRef<THREE.Group>(null)
  const head = useRef<THREE.Group>(null)
  const hair = useRef<THREE.Group>(null)
  const phase = useRef(0)
  const weights = useRef({ walk: 0, run: 0, air: 0 })
  const landT = useRef(0)
  const prevGrounded = useRef(true)
  const prevVy = useRef(0)
  const hairSpring = useRef({ pitch: 0, velPitch: 0, roll: 0, velRoll: 0 })

  const skin = SKIN_TONES[config.skinTone] ?? SKIN_TONES[0]
  const materials = useMemo(() => {
    const skinTex = getSkinTexture()
    const hairTex = getHairTexture()
    const fabricTex = getFabricTexture()
    const baseOutfit = new THREE.Color(config.outfitColor)
    const outfit = new THREE.MeshStandardMaterial({
      color: config.outfitColor,
      roughness: 0.78,
      metalness: 0.02,
      bumpMap: fabricTex,
      bumpScale: 0.35,
      envMapIntensity: 0.45,
      emissive: baseOutfit.clone().multiplyScalar(0.1),
      emissiveIntensity: 1,
    })
    outfit.color.offsetHSL(0, 0, 0.02)
    const outfitDark = new THREE.MeshStandardMaterial({
      color: new THREE.Color(config.outfitColor).multiplyScalar(0.42),
      roughness: 0.85,
      metalness: 0.02,
      bumpMap: fabricTex,
      bumpScale: 0.35,
      envMapIntensity: 0.4,
      emissive: baseOutfit.clone().multiplyScalar(0.04),
      emissiveIntensity: 1,
    })
    const pants =
      config.outfit === 'jacket'
        ? new THREE.MeshStandardMaterial({ color: '#2f5480', roughness: 0.85, metalness: 0.02, bumpMap: fabricTex, bumpScale: 0.3, emissive: '#0a1828', emissiveIntensity: 1 })
        : config.outfit === 'ethnic'
          ? new THREE.MeshStandardMaterial({ color: config.outfitColor, roughness: 0.82, metalness: 0.02, bumpMap: fabricTex, bumpScale: 0.3, emissive: baseOutfit.clone().multiplyScalar(0.1), emissiveIntensity: 1 })
          : new THREE.MeshStandardMaterial({ color: '#26344d', roughness: 0.88, metalness: 0.02, bumpMap: fabricTex, bumpScale: 0.3, emissive: '#0d1a2e', emissiveIntensity: 1 })
    const shoes = new THREE.MeshStandardMaterial({ color: '#14161c', roughness: 0.42, metalness: 0.08, envMapIntensity: 0.7 })
    const skinMat = new THREE.MeshPhysicalMaterial({
      color: skin,
      map: skinTex,
      bumpMap: skinTex,
      bumpScale: 0.25,
      roughness: 0.55,
      metalness: 0,
      sheen: 0.55,
      sheenRoughness: 0.6,
      sheenColor: new THREE.Color(skin).offsetHSL(0, -0.05, 0.12),
      envMapIntensity: 0.55,
    })
    const skinShadow = new THREE.MeshStandardMaterial({
      color: new THREE.Color(skin).multiplyScalar(0.86),
      map: skinTex,
      roughness: 0.62,
      envMapIntensity: 0.45,
    })
    const hairMat = new THREE.MeshStandardMaterial({
      color: config.hairColor,
      map: hairTex,
      bumpMap: hairTex,
      bumpScale: 0.5,
      roughness: 0.42,
      metalness: 0.04,
      envMapIntensity: 0.6,
    })
    const hairShine = new THREE.MeshStandardMaterial({
      color: new THREE.Color(config.hairColor).offsetHSL(0, 0, 0.1),
      map: hairTex,
      bumpMap: hairTex,
      bumpScale: 0.4,
      roughness: 0.3,
      metalness: 0.05,
      envMapIntensity: 0.8,
    })
    const neon = new THREE.MeshBasicMaterial({ color: '#40eaff', toneMapped: false })
    const gold = new THREE.MeshBasicMaterial({ color: '#ffd27a', toneMapped: false })
    const lip = new THREE.MeshPhysicalMaterial({ color: '#a34a56', roughness: 0.35, sheen: 0.4, sheenColor: new THREE.Color('#c9707d') })
    const white = new THREE.MeshPhysicalMaterial({ color: '#f2f4f6', roughness: 0.18, clearcoat: 0.6 })
    const iris = new THREE.MeshBasicMaterial({ color: '#241611' })
    const brow = new THREE.MeshStandardMaterial({ color: new THREE.Color(config.hairColor).multiplyScalar(1.4), roughness: 0.6 })
    const glasses = new THREE.MeshStandardMaterial({
      color: '#10151e',
      roughness: 0.15,
      metalness: 0.7,
      transparent: true,
      opacity: 0.82,
    })
    return { outfit, outfitDark, pants, shoes, skinMat, skinShadow, hairMat, hairShine, neon, gold, lip, white, iris, brow, glasses }
  }, [config.outfitColor, config.outfit, config.hairColor, skin])

  const geos = useMemo(
    () => ({
      torsoBody: latheFromProfile(TORSO_PROFILE),
      garment: latheFromProfile(garmentProfile(0.015)),
      kurta: latheFromProfile(KURTA_PROFILE),
      panelR: latheFromProfile(garmentProfile(0.021, 0.4), 16, 0.28, 1.15),
      panelL: latheFromProfile(garmentProfile(0.021, 0.4), 16, -1.43, 1.15),
      neck: latheFromProfile(
        [
          [0.058, -0.1], [0.052, -0.04], [0.048, 0.02], [0.052, 0.07], [0.06, 0.1],
        ] as [number, number][],
        20,
      ),
      head: makeHeadGeometry(),
      hairCap: new THREE.SphereGeometry(0.15, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.47),
      thigh: taperedCapsule('thigh', 0.082, 0.24, 0.9),
      shin: taperedCapsule('shin', 0.06, 0.26, 0.9),
      shinWide: taperedCapsule('shin', 0.078, 0.28, 1),
      upperArm: taperedCapsule('upperArm', 0.05, 0.18),
      forearm: taperedCapsule('forearm', 0.042, 0.16),
      hairBack: taperedCapsule('hairBack', 0.105, 0.42, 0.62),
      hairSide: taperedCapsule('hairBack', 0.055, 0.3, 0.75),
      hairShoulder: taperedCapsule('hairBack', 0.09, 0.22, 0.62),
      ponytail: taperedCapsule('ponytail', 0.062, 0.4, 0.85),
      palm: new THREE.SphereGeometry(1, 18, 14),
      shoeBody: new THREE.SphereGeometry(1, 20, 14),
    }),
    [],
  )

  const garmentMat = config.outfit === 'jacket' ? materials.outfitDark : materials.outfit
  const upperArmMat =
    config.outfit === 'hoodie' || config.outfit === 'street' || config.outfit === 'ethnic'
      ? materials.outfit
      : materials.outfitDark
  const forearmMat =
    config.outfit === 'ethnic'
      ? materials.skinMat
      : config.outfit === 'hoodie' || config.outfit === 'street'
        ? materials.outfit
        : materials.outfitDark

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const m = motion?.current
    const grounded = m?.grounded ?? true
    const vy = m?.vy ?? 0
    const t = state.clock.elapsedTime
    const hasMotion = !!m
    // World-space ground speed → locomotion blend tree (idle / walk / run).
    const ws = Math.max(0, m?.worldSpeed ?? (hasMotion ? (m?.speed ?? 0) * 7.6 : 0))
    const wRunTarget = smoothstep(4.0, 7.0, ws)
    const wWalkTarget = smoothstep(0.25, 1.7, ws) * (1 - wRunTarget)
    const w = weights.current
    w.walk = damp(w.walk, wWalkTarget, 7, dt)
    w.run = damp(w.run, wRunTarget, 7, dt)
    w.air = damp(w.air, grounded ? 0 : 1, 11, dt)
    const wIdle = Math.max(0, 1 - w.walk - w.run)
    const locoAmt = w.walk + w.run

    // Stride phase locked to ground distance so feet don't skate.
    if (grounded && ws > 0.05) {
      const strideCycle = lerp(2.5, 3.6, smoothstep(3.5, 7.5, ws))
      phase.current += (dt * ws * Math.PI * 2) / strideCycle
    }
    const p = phase.current

    // Landing detection: touching down with downward velocity triggers a crouch recovery.
    if (grounded && !prevGrounded.current && prevVy.current < -1.6) landT.current = 1
    prevGrounded.current = grounded
    prevVy.current = vy
    landT.current *= Math.exp(-5.5 * dt)
    const land = landT.current

    // ── Blend tree ──────────────────────────────────────────────────────────
    const pose: AvatarPose = zeroPose()
    const groundScale = 1 - w.air
    addPoseScaled(pose, IDLE_POSE, wIdle * groundScale)
    if (w.walk > 0.001) addPoseScaled(pose, sampleWalk(p), w.walk * groundScale)
    if (w.run > 0.001) addPoseScaled(pose, sampleRun(p), w.run * groundScale)
    if (w.air > 0.001) {
      const vyNorm = Math.max(-1, Math.min(1, vy / 4.1))
      addPoseScaled(pose, sampleAir(vyNorm), w.air)
    }

    // ── Procedural layers ───────────────────────────────────────────────────
    const breath = Math.sin(t * 1.5)
    const landCrouch = land * (1 - w.air)
    pose.kneeL += landCrouch * 0.65
    pose.kneeR += landCrouch * 0.65
    pose.hipL -= landCrouch * 0.3
    pose.hipR -= landCrouch * 0.3
    pose.torsoPitch += landCrouch * 0.28
    pose.bob -= landCrouch * 0.085
    pose.torsoPitch += breath * 0.016 * (1 - locoAmt * 0.55)
    pose.torsoRoll += Math.sin(t * 0.8) * 0.01 * (1 - locoAmt)
    pose.bob += breath * 0.004 * (1 - locoAmt * 0.5)

    if (hipL.current) hipL.current.rotation.x = pose.hipL
    if (hipR.current) hipR.current.rotation.x = pose.hipR
    if (kneeL.current) kneeL.current.rotation.x = pose.kneeL
    if (kneeR.current) kneeR.current.rotation.x = pose.kneeR
    if (shoulderL.current) {
      shoulderL.current.rotation.x = pose.shL
      shoulderL.current.rotation.z = 0.08 + w.air * 0.42 + breath * 0.012
    }
    if (shoulderR.current) {
      shoulderR.current.rotation.x = pose.shR
      shoulderR.current.rotation.z = -0.08 - w.air * 0.42 - breath * 0.012
    }
    if (elbowL.current) elbowL.current.rotation.x = pose.elL
    if (elbowR.current) elbowR.current.rotation.x = pose.elR
    if (torso.current) {
      torso.current.position.y = 1.0 + pose.bob
      torso.current.rotation.y = pose.torsoYaw
      torso.current.rotation.z = pose.torsoRoll
      torso.current.rotation.x = pose.torsoPitch
    }
    if (head.current) {
      // Head stabilisation: counter torso yaw/pitch, gentle idle look-around when standing.
      head.current.rotation.y = pose.headYaw - pose.torsoYaw * 0.55 + Math.sin(t * 0.45) * 0.045 * (1 - locoAmt)
      head.current.rotation.x = pose.headPitch - pose.torsoPitch * 0.45 + Math.sin(t * 0.7) * 0.018
    }
    if (hair.current) {
      // Secondary dynamics: spring-damper hair lag driven by speed and stride bob.
      const s = hairSpring.current
      const targetPitch = -0.04 - locoAmt * 0.3 + Math.sin(p * 2) * 0.045 * locoAmt - w.air * 0.22
      const targetRoll = Math.sin(p) * 0.06 * locoAmt + Math.sin(t * 1.1) * 0.012 * (1 - locoAmt)
      const k = 85
      const c = 11
      s.velPitch += (k * (targetPitch - s.pitch) - c * s.velPitch) * dt
      s.pitch += s.velPitch * dt
      s.velRoll += (k * (targetRoll - s.roll) - c * s.velRoll) * dt
      s.roll += s.velRoll * dt
      hair.current.rotation.x = s.pitch
      hair.current.rotation.z = s.roll
    }
  })

  return (
    <group>
      {showGlow && (
        <group position={[0, 0.02, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[2.2, 2.2]} />
            <meshBasicMaterial
              map={getRadialGlowTexture('#22e3ff')}
              transparent
              opacity={0.32}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
            <ringGeometry args={[0.34, 0.38, 32]} />
            <meshBasicMaterial color="#43e7ff" transparent opacity={0.7} toneMapped={false} />
          </mesh>
        </group>
      )}

      {/* legs — tapered thigh/shin with knee blend and sculpted shoes */}
      {[
        { side: -1, hip: hipL, knee: kneeL },
        { side: 1, hip: hipR, knee: kneeR },
      ].map(({ side, hip, knee }) => (
        <group key={side} ref={hip} position={[side * 0.105, 0.89, 0]}>
          {/* hip blend into pelvis */}
          <mesh position={[0, -0.03, 0]} scale={[0.09, 0.115, 0.085]} castShadow>
            <primitive object={geos.palm} attach="geometry" />
            <primitive object={materials.pants} attach="material" />
          </mesh>
          <mesh position={[0, -0.19, 0]} castShadow>
            <primitive object={geos.thigh} attach="geometry" />
            <primitive object={materials.pants} attach="material" />
          </mesh>
          <group ref={knee} position={[0, -0.4, 0]}>
            {/* kneecap blend */}
            <mesh position={[0, -0.01, 0.034]} scale={[0.044, 0.052, 0.034]} castShadow>
              <primitive object={geos.palm} attach="geometry" />
              <primitive object={materials.pants} attach="material" />
            </mesh>
            <mesh position={[0, -0.19, 0]} castShadow>
              <primitive object={config.outfit === 'ethnic' ? geos.shinWide : geos.shin} attach="geometry" />
              <primitive object={materials.pants} attach="material" />
            </mesh>
            {/* sculpted shoe: ankle blend + rounded body + toe + sole + heel */}
            <group position={[0, -0.4, 0.01]}>
              <mesh position={[0, -0.008, 0.004]} scale={[0.048, 0.056, 0.05]} castShadow>
                <primitive object={geos.palm} attach="geometry" />
                <primitive object={materials.shoes} attach="material" />
              </mesh>
              <mesh position={[0, -0.028, 0.02]} scale={[0.054, 0.046, 0.115]} castShadow>
                <primitive object={geos.shoeBody} attach="geometry" />
                <primitive object={materials.shoes} attach="material" />
              </mesh>
              <mesh position={[0, -0.055, 0.105]} scale={[0.05, 0.03, 0.055]} castShadow>
                <primitive object={geos.shoeBody} attach="geometry" />
                <primitive object={materials.shoes} attach="material" />
              </mesh>
              <mesh position={[0, -0.082, 0.035]} scale={[0.057, 0.014, 0.125]}>
                <primitive object={geos.shoeBody} attach="geometry" />
                <primitive object={materials.shoes} attach="material" />
              </mesh>
              <mesh position={[0, -0.08, 0.035]} scale={[0.058, 0.006, 0.126]}>
                <primitive object={geos.shoeBody} attach="geometry" />
                <primitive object={materials.neon} attach="material" />
              </mesh>
              <mesh position={[0, -0.05, -0.075]} scale={[0.048, 0.038, 0.04]} castShadow>
                <primitive object={geos.shoeBody} attach="geometry" />
                <primitive object={materials.shoes} attach="material" />
              </mesh>
            </group>
          </group>
        </group>
      ))}

      {/* hips / torso — continuous lathe body with fitted garment shell */}
      <group ref={torso} position={[0, 1.0, 0]}>
        {/* skin body underneath (visible at neckline/throat above the garment) */}
        <mesh scale={[1, 1, 0.8]} castShadow>
          <primitive object={geos.torsoBody} attach="geometry" />
          <primitive object={materials.skinMat} attach="material" />
        </mesh>
        {/* fitted garment following the same silhouette */}
        <mesh
          scale={config.outfit === 'street' ? [1.07, 1, 0.88] : [1, 1, 0.82]}
          castShadow
        >
          <primitive object={config.outfit === 'ethnic' ? geos.kurta : geos.garment} attach="geometry" />
          <primitive object={garmentMat} attach="material" />
        </mesh>
        {/* waist belt hugging the waistline */}
        <mesh position={[0, 0.04, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.82, 1]}>
          <torusGeometry args={[0.15, 0.02, 8, 28]} />
          <primitive object={materials.outfitDark} attach="material" />
        </mesh>
        <mesh position={[0, 0.04, 0.128]}>
          <boxGeometry args={[0.055, 0.04, 0.018]} />
          <primitive object={materials.neon} attach="material" />
        </mesh>
        {/* trouser waistband where the top meets the pants */}
        {config.outfit !== 'ethnic' && (
          <mesh position={[0, -0.15, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.84, 1]}>
            <torusGeometry args={[0.172, 0.02, 8, 28]} />
            <primitive object={materials.outfitDark} attach="material" />
          </mesh>
        )}
        {/* neon spine strip on the back of the garment */}
        <mesh position={[0, 0.2, -0.125]} rotation={[0.06, 0, 0]}>
          <boxGeometry args={[0.016, 0.28, 0.01]} />
          <primitive object={materials.neon} attach="material" />
        </mesh>

        {config.outfit === 'casual' && (
          <>
            {/* open vest panels wrapped over the garment front */}
            {[geos.panelL, geos.panelR].map((g, i) => (
              <mesh key={i} scale={[1, 1, 0.82]} castShadow>
                <primitive object={g} attach="geometry" />
                <primitive object={materials.outfitDark} attach="material" />
              </mesh>
            ))}
            <mesh position={[0, 0.22, 0.138]}>
              <boxGeometry args={[0.018, 0.3, 0.01]} />
              <primitive object={materials.neon} attach="material" />
            </mesh>
          </>
        )}
        {config.outfit === 'street' && (
          <>
            <mesh position={[0, 0.2, 0.142]} rotation={[-0.06, 0, 0]}>
              <planeGeometry args={[0.21, 0.17]} />
              <meshStandardMaterial color="#f5e7c8" roughness={0.75} />
            </mesh>
            <mesh position={[0, 0.325, 0.132]} rotation={[0.12, 0, 0]}>
              <boxGeometry args={[0.24, 0.022, 0.01]} />
              <primitive object={materials.neon} attach="material" />
            </mesh>
          </>
        )}
        {config.outfit === 'ethnic' && (
          <>
            <mesh position={[0, -0.595, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.82, 1]}>
              <torusGeometry args={[0.206, 0.015, 6, 32]} />
              <primitive object={materials.gold} attach="material" />
            </mesh>
            <mesh position={[0.05, 0.19, 0.145]} rotation={[0.08, 0, -0.42]}>
              <boxGeometry args={[0.055, 0.3, 0.012]} />
              <primitive object={materials.neon} attach="material" />
            </mesh>
            <mesh position={[0, 0.405, 0.1]}>
              <boxGeometry args={[0.2, 0.022, 0.018]} />
              <primitive object={materials.gold} attach="material" />
            </mesh>
          </>
        )}
        {config.outfit === 'hoodie' && (
          <>
            <mesh position={[0, 0.46, -0.075]} rotation={[0.55, 0, 0]} castShadow>
              <torusGeometry args={[0.125, 0.042, 8, 20, Math.PI]} />
              <primitive object={materials.outfit} attach="material" />
            </mesh>
            <mesh position={[0.05, 0.37, 0.118]}>
              <boxGeometry args={[0.035, 0.045, 0.018]} />
              <primitive object={materials.neon} attach="material" />
            </mesh>
            <mesh position={[-0.05, 0.37, 0.118]}>
              <boxGeometry args={[0.035, 0.045, 0.018]} />
              <primitive object={materials.neon} attach="material" />
            </mesh>
            <mesh position={[0, 0.13, 0.124]} rotation={[0.08, 0, 0]}>
              <boxGeometry args={[0.2, 0.13, 0.024]} />
              <primitive object={materials.outfitDark} attach="material" />
            </mesh>
          </>
        )}
        {config.outfit === 'jacket' && (
          <>
            {[geos.panelL, geos.panelR].map((g, i) => (
              <mesh key={i} scale={[1, 1, 0.82]} castShadow>
                <primitive object={g} attach="geometry" />
                <primitive object={materials.outfit} attach="material" />
              </mesh>
            ))}
            <mesh position={[0, 0.2, 0.14]}>
              <boxGeometry args={[0.018, 0.3, 0.01]} />
              <primitive object={materials.neon} attach="material" />
            </mesh>
          </>
        )}

        {/* arms — deltoid caps + shoulder bridges blend torso into tapered arms; hands have fingers */}
        {[
          { side: -1, shoulder: shoulderL, elbow: elbowL },
          { side: 1, shoulder: shoulderR, elbow: elbowR },
        ].map(({ side, shoulder, elbow }) => (
          <group key={side} ref={shoulder} position={[side * 0.205, 0.365, 0]}>
            {/* bridge from torso shoulder line into the joint */}
            <mesh position={[-side * 0.055, 0.03, 0]} scale={[0.105, 0.058, 0.062]} castShadow>
              <primitive object={geos.palm} attach="geometry" />
              <primitive object={garmentMat} attach="material" />
            </mesh>
            {/* deltoid */}
            <mesh scale={[0.066, 0.084, 0.066]} castShadow>
              <primitive object={geos.palm} attach="geometry" />
              <primitive object={upperArmMat} attach="material" />
            </mesh>
            <mesh position={[0, -0.135, 0]} castShadow>
              <primitive object={geos.upperArm} attach="geometry" />
              <primitive object={upperArmMat} attach="material" />
            </mesh>
            <group ref={elbow} position={[0, -0.285, 0]}>
              {/* elbow blend */}
              <mesh scale={[0.046, 0.052, 0.046]} castShadow>
                <primitive object={geos.palm} attach="geometry" />
                <primitive object={forearmMat} attach="material" />
              </mesh>
              <mesh position={[0, -0.125, 0]} castShadow>
                <primitive object={geos.forearm} attach="geometry" />
                <primitive object={forearmMat} attach="material" />
              </mesh>
              {config.accessories.wrist && side === 1 && (
                <mesh position={[0, -0.235, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.04, 0.011, 6, 14]} />
                  <primitive object={materials.neon} attach="material" />
                </mesh>
              )}
              {/* hand: rounded palm, four fingers, thumb */}
              <group position={[0, -0.27, 0.005]}>
                <mesh scale={[0.041, 0.052, 0.018]} castShadow>
                  <primitive object={geos.palm} attach="geometry" />
                  <primitive object={materials.skinMat} attach="material" />
                </mesh>
                {[
                  { x: 0.026, len: 0.056, curl: 0.62 },
                  { x: 0.009, len: 0.074, curl: 0.46 },
                  { x: -0.0085, len: 0.08, curl: 0.4 },
                  { x: -0.025, len: 0.067, curl: 0.52 },
                ].map((f, i) => (
                  <group key={i} position={[f.x * side, -0.042, 0.002]}>
                    <Finger material={materials.skinMat} total={f.len} curl={f.curl} />
                  </group>
                ))}
                <group position={[-side * 0.038, -0.012, 0.014]} rotation={[0.35, 0, side * 0.85]}>
                  <Finger material={materials.skinMat} total={0.056} curl={0.35} r={0.0105} />
                </group>
              </group>
            </group>
          </group>
        ))}
      </group>

      {/* neck + head — neck rides with the head group so the seam stays closed */}
      <group ref={head} position={[0, 1.5, 0]}>
        <mesh castShadow>
          <primitive object={geos.neck} attach="geometry" />
          <primitive object={materials.skinMat} attach="material" />
        </mesh>
        <mesh position={[0, 0.1, 0]} scale={[0.94, 1.08, 0.92]} castShadow>
          <primitive object={geos.head} attach="geometry" />
          <primitive object={materials.skinMat} attach="material" />
        </mesh>
        {/* ears with inner-ear shading */}
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.126, 0.095, -0.002]}>
            <mesh scale={[0.012, 0.034, 0.021]} castShadow>
              <primitive object={geos.palm} attach="geometry" />
              <primitive object={materials.skinMat} attach="material" />
            </mesh>
            <mesh position={[s * 0.006, 0, 0.002]} scale={[0.012, 0.02, 0.013]}>
              <primitive object={geos.palm} attach="geometry" />
              <primitive object={materials.skinShadow} attach="material" />
            </mesh>
          </group>
        ))}
        {/* eyes — small almond whites, iris, catchlight, lash line */}
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.052, 0.135, 0.116]}>
            <mesh scale={[1.15, 0.62, 0.35]}>
              <sphereGeometry args={[0.019, 12, 10]} />
              <primitive object={materials.white} attach="material" />
            </mesh>
            <mesh position={[0, 0, 0.0075]} scale={[1, 1, 0.5]}>
              <sphereGeometry args={[0.0105, 10, 8]} />
              <primitive object={materials.iris} attach="material" />
            </mesh>
            <mesh position={[0.0035, 0.0035, 0.013]}>
              <sphereGeometry args={[0.0032, 6, 6]} />
              <primitive object={materials.white} attach="material" />
            </mesh>
            <mesh position={[0, 0.004, 0.006]} rotation={[0, 0, 0.42 - s * 0.1]}>
              <torusGeometry args={[0.019, 0.0026, 4, 12, 2.2]} />
              <primitive object={materials.iris} attach="material" />
            </mesh>
            {/* brow */}
            <mesh position={[0, 0.034, -0.002]} rotation={[-0.3, s * 0.12, 0.6 - s * 0.07]}>
              <torusGeometry args={[0.027, 0.0042, 5, 12, 1.9]} />
              <primitive object={materials.brow} attach="material" />
            </mesh>
          </group>
        ))}
        {/* nose — bridge, tip base and nostrils */}
        <mesh position={[0, 0.075, 0.124]} scale={[0.55, 1.15, 0.8]} castShadow>
          <sphereGeometry args={[0.02, 10, 8]} />
          <primitive object={materials.skinShadow} attach="material" />
        </mesh>
        <mesh position={[0, 0.052, 0.12]} scale={[1.3, 0.5, 0.7]}>
          <sphereGeometry args={[0.015, 10, 8]} />
          <primitive object={materials.skinShadow} attach="material" />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.0085, 0.049, 0.13]} scale={[1, 0.7, 0.6]}>
            <sphereGeometry args={[0.0042, 6, 6]} />
            <primitive object={materials.iris} attach="material" />
          </mesh>
        ))}
        {/* lips — subtle upper/lower volumes */}
        <mesh position={[0, 0.031, 0.117]} scale={[1.3, 0.3, 0.42]}>
          <sphereGeometry args={[0.025, 12, 8]} />
          <primitive object={materials.lip} attach="material" />
        </mesh>
        <mesh position={[0, 0.015, 0.115]} scale={[1.2, 0.36, 0.45]}>
          <sphereGeometry args={[0.023, 12, 8]} />
          <primitive object={materials.lip} attach="material" />
        </mesh>

        {config.accessories.glasses && (
          <group position={[0, 0.136, 0.132]}>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * 0.054, 0, 0]} scale={[1, 0.82, 0.2]} rotation={[0, s * 0.1, 0]}>
                <torusGeometry args={[0.031, 0.0038, 5, 16]} />
                <primitive object={materials.glasses} attach="material" />
              </mesh>
            ))}
            <mesh>
              <boxGeometry args={[0.038, 0.004, 0.004]} />
              <primitive object={materials.glasses} attach="material" />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * 0.1, 0.008, -0.045]} rotation={[0, -s * 0.5, 0]}>
                <boxGeometry args={[0.09, 0.0035, 0.0035]} />
                <primitive object={materials.glasses} attach="material" />
              </mesh>
            ))}
          </group>
        )}
        {config.accessories.earrings &&
          [-1, 1].map((s) => (
            <group key={s} position={[s * 0.13, 0.062, 0]}>
              <mesh>
                <sphereGeometry args={[0.011, 8, 8]} />
                <primitive object={materials.gold} attach="material" />
              </mesh>
              <mesh position={[0, -0.016, 0]}>
                <sphereGeometry args={[0.008, 8, 8]} />
                <primitive object={materials.gold} attach="material" />
              </mesh>
            </group>
          ))}

        {/* hair */}
        <group ref={hair}>
          {config.hairstyle === 'long' && (
            <>
              <mesh position={[0, 0.124, -0.016]} rotation={[-0.3, 0, 0]} castShadow>
                <primitive object={geos.hairCap} attach="geometry" />
                <primitive object={materials.hairMat} attach="material" />
              </mesh>
              <mesh position={[0, -0.18, -0.088]} scale={[1.32, 1, 1]} castShadow>
                <primitive object={geos.hairBack} attach="geometry" />
                <primitive object={materials.hairMat} attach="material" />
              </mesh>
              <mesh position={[0, -0.02, -0.11]} scale={[1.3, 1, 1]}>
                <primitive object={geos.hairShoulder} attach="geometry" />
                <primitive object={materials.hairMat} attach="material" />
              </mesh>
              {[-1, 1].map((s) => (
                <mesh
                  key={s}
                  position={[s * 0.121, -0.1, -0.015]}
                  rotation={[0.05, 0, s * 0.1]}
                  castShadow
                >
                  <primitive object={geos.hairSide} attach="geometry" />
                  <primitive object={materials.hairMat} attach="material" />
                </mesh>
              ))}
            </>
          )}
          {config.hairstyle === 'ponytail' && (
            <>
              <mesh position={[0, 0.124, -0.016]} rotation={[-0.3, 0, 0]} castShadow>
                <primitive object={geos.hairCap} attach="geometry" />
                <primitive object={materials.hairMat} attach="material" />
              </mesh>
              {[-1, 1].map((s) => (
                <mesh key={s} position={[s * 0.122, -0.05, -0.01]} rotation={[0, 0, s * 0.08]} scale={[0.75, 0.8, 0.85]} castShadow>
                  <primitive object={geos.hairSide} attach="geometry" />
                  <primitive object={materials.hairMat} attach="material" />
                </mesh>
              ))}
              <mesh position={[0, 0.06, -0.145]} rotation={[0.5, 0, 0]}>
                <torusGeometry args={[0.034, 0.011, 6, 14]} />
                <primitive object={materials.gold} attach="material" />
              </mesh>
              <mesh position={[0, -0.22, -0.195]} rotation={[0.3, 0, 0]} castShadow>
                <primitive object={geos.ponytail} attach="geometry" />
                <primitive object={materials.hairMat} attach="material" />
              </mesh>
            </>
          )}
          {config.hairstyle === 'shoulder' && (
            <>
              <mesh position={[0, 0.124, -0.016]} rotation={[-0.3, 0, 0]} castShadow>
                <primitive object={geos.hairCap} attach="geometry" />
                <primitive object={materials.hairMat} attach="material" />
              </mesh>
              <mesh position={[0, -0.07, -0.105]} scale={[1.35, 1, 1]} castShadow>
                <primitive object={geos.hairShoulder} attach="geometry" />
                <primitive object={materials.hairMat} attach="material" />
              </mesh>
              {[-1, 1].map((s) => (
                <mesh
                  key={s}
                  position={[s * 0.12, -0.06, 0.005]}
                  rotation={[0, 0, s * 0.09]}
                  castShadow
                >
                  <primitive object={geos.hairSide} attach="geometry" />
                  <primitive object={materials.hairMat} attach="material" />
                </mesh>
              ))}
            </>
          )}
          {config.hairstyle === 'wavy' && (
            <>
              <mesh position={[0, 0.124, -0.016]} rotation={[-0.26, 0, 0]} scale={[1.03, 1.04, 1.03]} castShadow>
                <primitive object={geos.hairCap} attach="geometry" />
                <primitive object={materials.hairMat} attach="material" />
              </mesh>
              <mesh position={[0, -0.1, -0.1]} scale={[1.28, 0.9, 1]} castShadow>
                <primitive object={geos.hairShoulder} attach="geometry" />
                <primitive object={materials.hairMat} attach="material" />
              </mesh>
              {[-1, 1].map((s) => (
                <mesh
                  key={s}
                  position={[s * 0.128, -0.04, 0.02]}
                  rotation={[0.06, 0, s * 0.16]}
                  scale={[1.1, 0.95, 1]}
                  castShadow
                >
                  <primitive object={geos.hairSide} attach="geometry" />
                  <primitive object={materials.hairMat} attach="material" />
                </mesh>
              ))}
            </>
          )}
          {config.hairstyle === 'short' && (
            <>
              <mesh position={[0, 0.128, -0.014]} rotation={[-0.2, 0, 0]} scale={[1.02, 1.02, 1.02]} castShadow>
                <primitive object={geos.hairCap} attach="geometry" />
                <primitive object={materials.hairMat} attach="material" />
              </mesh>
              <mesh position={[0, 0.238, -0.01]} scale={[0.125, 0.05, 0.12]}>
                <primitive object={geos.palm} attach="geometry" />
                <primitive object={materials.hairShine} attach="material" />
              </mesh>
            </>
          )}
        </group>
      </group>
    </group>
  )
}

export const Avatar = memo(AvatarImpl)
