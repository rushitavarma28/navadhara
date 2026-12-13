import { memo, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import type { BuildingDef } from '../game/types'
import { CELL } from '../game/constants'
import {
  MAT,
  getBillboardMaterial,
  getFacadeMaterial,
  getSignMaterial,
  matBody,
  matGlass,
  matGlowTransparent,
  matNeon,
} from './materials'

function hash(str: string) {
  let h = 0
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0
  return Math.abs(h)
}

function facadeGeometry(w: number, h: number, d: number, seed: number) {
  const g = new THREE.BoxGeometry(w, h, d)
  const uv = g.attributes.uv as THREE.BufferAttribute
  const faceW = [d, d, w, w, w, w]
  const faceH = [h, h, d, d, h, h]
  const offU = (seed % 100) / 100
  const offV = ((seed * 7) % 100) / 100
  for (let face = 0; face < 6; face++) {
    for (let v = 0; v < 4; v++) {
      const i = face * 4 + v
      const u = uv.getX(i) * (faceW[face] / 8) + offU
      const vv = uv.getY(i) * (faceH[face] / 8) + offV
      uv.setXY(i, u, vv)
    }
  }
  uv.needsUpdate = true
  return g
}

function FacadeBox({
  def,
  w,
  h,
  d,
  y,
  seed,
  rotation = 0,
}: {
  def: BuildingDef
  w: number
  h: number
  d: number
  y: number
  seed: number
  rotation?: number
}) {
  const geo = useMemo(() => facadeGeometry(w, h, d, seed), [w, h, d, seed])
  const facade = getFacadeMaterial(def)
  const mats = useMemo(
    () => [facade, facade, MAT.roof, MAT.roof, facade, facade],
    [facade],
  )
  return (
    <mesh
      geometry={geo}
      material={mats}
      position={[0, y + h / 2, 0]}
      rotation={[0, rotation, 0]}
      castShadow
      receiveShadow
    />
  )
}

function NeonBar({
  color,
  position,
  size,
  rotation,
}: {
  color: string
  position: [number, number, number]
  size: [number, number, number]
  rotation?: [number, number, number]
}) {
  return (
    <mesh position={position} rotation={rotation}>
      <boxGeometry args={size} />
      <primitive object={matNeon(color)} attach="material" />
    </mesh>
  )
}

function SignPanel({
  def,
  width,
  y,
  z,
  rotationY = 0,
  vertical = false,
}: {
  def: BuildingDef
  width: number
  y: number
  z: number
  rotationY?: number
  vertical?: boolean
}) {
  const height = vertical ? width * 2.4 : width / 4
  const mat = getSignMaterial(def, vertical)
  return (
    <group position={[0, y, z]} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 0, -0.05]} castShadow>
        <boxGeometry args={[width + 0.16, height + 0.16, 0.12]} />
        <primitive object={MAT.dark} attach="material" />
      </mesh>
      <mesh>
        <planeGeometry args={[width, height]} />
        <primitive object={mat} attach="material" />
      </mesh>
    </group>
  )
}

function BillboardPanel({
  index,
  width,
  position,
  rotation = [0, 0, 0],
}: {
  index: number
  width: number
  position: [number, number, number]
  rotation?: [number, number, number]
}) {
  const mat = getBillboardMaterial(index)
  const height = width / 2
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0, -0.09]}>
        <boxGeometry args={[width + 0.24, height + 0.24, 0.16]} />
        <primitive object={MAT.dark} attach="material" />
      </mesh>
      <mesh>
        <planeGeometry args={[width, height]} />
        <primitive object={mat} attach="material" />
      </mesh>
      <NeonBar
        color="#22e3ff"
        position={[-width / 2 - 0.16, 0, 0]}
        size={[0.07, height + 0.3, 0.16]}
      />
      <NeonBar
        color="#ff3d9a"
        position={[width / 2 + 0.16, 0, 0]}
        size={[0.07, height + 0.3, 0.16]}
      />
    </group>
  )
}

function Blink({
  color,
  position,
  scale = 0.18,
  speed = 1.2,
}: {
  color: string
  position: [number, number, number]
  scale?: number
  speed?: number
}) {
  const ref = useRef<THREE.Mesh>(null)
  const mat = useMemo(
    () => new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true }),
    [color],
  )
  useFrame((state) => {
    if (ref.current) {
      const s = 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * speed)
      ;(ref.current.material as THREE.MeshBasicMaterial).opacity = 0.25 + s * 0.75
    }
  })
  return (
    <mesh ref={ref} position={position} material={mat}>
      <sphereGeometry args={[scale, 8, 8]} />
    </mesh>
  )
}

function SpinRing({
  color,
  radius,
  y,
  tube = 0.06,
  speed = 0.5,
}: {
  color: string
  radius: number
  y: number
  tube?: number
  speed?: number
}) {
  const ref = useRef<THREE.Mesh>(null)
  const mat = useMemo(() => matNeon(color), [color])
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.z += dt * speed
  })
  return (
    <mesh ref={ref} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} material={mat}>
      <torusGeometry args={[radius, tube, 6, 32]} />
    </mesh>
  )
}

function Steam({
  position,
  color = '#d8f6ff',
  scale = 1,
}: {
  position: [number, number, number]
  color?: string
  scale?: number
}) {
  const group = useRef<THREE.Group>(null)
  useFrame((state) => {
    if (!group.current) return
    group.current.children.forEach((child, i) => {
      const t = (state.clock.elapsedTime * 0.34 + i / 3) % 1
      child.position.y = t * 3 * scale
      child.position.x = Math.sin(t * 4 + i) * 0.24 * scale
      const s = (0.34 + t * 0.7) * scale
      child.scale.setScalar(s)
      ;((child as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.15 * (1 - t)
    })
  })
  return (
    <group ref={group} position={position}>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[0, i, 0]}>
          <sphereGeometry args={[0.6, 7, 7]} />
          <meshBasicMaterial
            color={color}
            transparent
            opacity={0.12}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  )
}

function Tree({
  position,
  scale = 1,
  color = '#2fae74',
  neon = false,
}: {
  position: [number, number, number]
  scale?: number
  color?: string
  neon?: boolean
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.85, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.16, 1.7, 6]} />
        <primitive object={MAT.trunk} attach="material" />
      </mesh>
      <mesh position={[0, 2.1, 0]} castShadow>
        <icosahedronGeometry args={[0.95, 1]} />
        <primitive object={matBody(color, 0.9, 0.02)} attach="material" />
      </mesh>
      <mesh position={[0.32, 2.75, 0.1]} castShadow>
        <icosahedronGeometry args={[0.62, 1]} />
        <primitive object={matBody(color, 0.9, 0.02)} attach="material" />
      </mesh>
      {neon && (
        <mesh position={[0, 2.05, 0]}>
          <icosahedronGeometry args={[1.05, 1]} />
          <primitive object={matGlowTransparent('#22e3ff', 0.12)} attach="material" />
        </mesh>
      )}
    </group>
  )
}

function Bench({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.38, 0]}>
        <boxGeometry args={[1.3, 0.09, 0.4]} />
        <primitive object={MAT.warm} attach="material" />
      </mesh>
      <mesh position={[0, 0.68, -0.18]}>
        <boxGeometry args={[1.3, 0.3, 0.07]} />
        <primitive object={MAT.warm} attach="material" />
      </mesh>
      <mesh position={[-0.45, 0.2, 0]}>
        <boxGeometry args={[0.08, 0.4, 0.34]} />
        <primitive object={MAT.metal} attach="material" />
      </mesh>
      <mesh position={[0.45, 0.2, 0]}>
        <boxGeometry args={[0.08, 0.4, 0.34]} />
        <primitive object={MAT.metal} attach="material" />
      </mesh>
    </group>
  )
}

function Umbrella({ position, color }: { position: [number, number, number]; color: string }) {
  return (
    <group position={position}>
      <mesh position={[0, 1.05, 0]}>
        <cylinderGeometry args={[0.04, 0.05, 2.1, 6]} />
        <primitive object={MAT.metal} attach="material" />
      </mesh>
      <mesh position={[0, 2.1, 0]}>
        <coneGeometry args={[1.05, 0.55, 8]} />
        <primitive object={matBody(color, 0.7, 0.1)} attach="material" />
      </mesh>
      <mesh position={[0, 2.36, 0]}>
        <sphereGeometry args={[0.07, 6, 6]} />
        <primitive object={matNeon('#ffd24d')} attach="material" />
      </mesh>
    </group>
  )
}

function Base({ w, d, color = '#22e3ff' }: { w: number; d: number; color?: string }) {
  return (
    <group>
      <mesh position={[0, 0.16, 0]} receiveShadow castShadow>
        <boxGeometry args={[w + 0.45, 0.32, d + 0.45]} />
        <primitive object={MAT.dark} attach="material" />
      </mesh>
      <NeonBar color={color} position={[0, 0.33, d / 2 + 0.24]} size={[w + 0.2, 0.05, 0.05]} />
      <NeonBar color={color} position={[0, 0.33, -d / 2 - 0.24]} size={[w + 0.2, 0.05, 0.05]} />
      <NeonBar color={color} position={[w / 2 + 0.24, 0.33, 0]} size={[0.05, 0.05, d + 0.2]} />
      <NeonBar color={color} position={[-w / 2 - 0.24, 0.33, 0]} size={[0.05, 0.05, d + 0.2]} />
    </group>
  )
}

function RooftopKit({
  w,
  d,
  h,
  neon,
  tier,
}: {
  w: number
  d: number
  h: number
  neon: string
  tier: number
}) {
  return (
    <>
      <mesh position={[0, h + 0.18, 0]} castShadow>
        <boxGeometry args={[w * 0.98, 0.3, d * 0.98]} />
        <primitive object={MAT.roof} attach="material" />
      </mesh>
      <NeonBar color={neon} position={[0, h + 0.36, d / 2 - 0.1]} size={[w * 0.8, 0.05, 0.05]} />
      <mesh position={[-w * 0.24, h + 0.65, d * 0.12]}>
        <cylinderGeometry args={[0.42, 0.42, 0.8, 10]} />
        <primitive object={matBody('#c9d7de', 0.5, 0.4)} attach="material" />
      </mesh>
      <mesh position={[w * 0.26, h + 0.6, -d * 0.1]}>
        <boxGeometry args={[0.8, 0.55, 0.6]} />
        <primitive object={MAT.metal} attach="material" />
      </mesh>
      {tier > 1 && (
        <mesh position={[0, h + 1.1, -d * 0.24]}>
          <cylinderGeometry args={[0.07, 0.07, 2.2, 6]} />
          <primitive object={MAT.metal} attach="material" />
        </mesh>
      )}
      {tier > 2 && <SpinRing color={neon} radius={Math.min(w, d) * 0.33} y={h + 2.2} speed={0.7} />}
    </>
  )
}

/* ─────────────────────────── individual buildings ────────────────────────── */

function Apartment({ def, tier, seed }: ModelProps) {
  const w = def.footprint[0] * CELL - 0.7
  const d = def.footprint[1] * CELL - 0.7
  const h = def.height * (1 + (tier - 1) * 0.2)
  const neon = def.colors.neon
  const mainW = w * 0.92
  const mainD = d * 0.8
  return (
    <group>
      <Base w={mainW} d={mainD} color={neon} />
      <FacadeBox def={def} w={mainW} h={h} d={mainD} y={0.32} seed={seed} />
      <mesh position={[-mainW / 2 - 0.28, h * 0.58 + 0.3, 0]} castShadow>
        <boxGeometry args={[0.55, h * 1.16, mainD * 0.55]} />
        <primitive object={matBody(def.colors.body, 0.7, 0.3)} attach="material" />
      </mesh>
      {[0.28, 0.5, 0.72, 0.9].map((f, i) => (
        <group key={i} position={[0, h * f + 0.3, mainD / 2 + 0.15]}>
          <mesh castShadow>
            <boxGeometry args={[mainW + 0.6, 0.14, 0.55]} />
            <primitive object={MAT.roofLight} attach="material" />
          </mesh>
          <mesh position={[0, 0.35, 0.22]}>
            <boxGeometry args={[mainW + 0.4, 0.56, 0.06]} />
            <primitive object={matGlass(def.colors.glass, 0.55)} attach="material" />
          </mesh>
          <NeonBar color={neon} position={[0, 0.64, 0.24]} size={[mainW + 0.4, 0.035, 0.035]} />
        </group>
      ))}
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          position={[-mainW * 0.3 + i * mainW * 0.3, 2.4, mainD / 2 + 0.82]}
          rotation={[-0.3, 0, 0]}
          castShadow
        >
          <boxGeometry args={[mainW * 0.26, 0.08, 1.3]} />
          <primitive object={matBody(i % 2 === 0 ? '#d9663f' : '#e0b05a', 0.85, 0.05)} attach="material" />
        </mesh>
      ))}
      <RooftopKit w={mainW} d={mainD} h={h + 0.3} neon={neon} tier={tier} />
      <SignPanel def={def} width={Math.min(3.2, w * 0.52)} y={h * 0.64 + 0.3} z={mainD / 2 + 0.62} />
      {tier > 1 &&
        [0, 1].map((i) => (
          <mesh key={i} position={[mainW / 2 + 0.06, h * (0.45 + i * 0.22), 0]}>
            <boxGeometry args={[0.16, h * 0.18, mainD * 0.32]} />
            <primitive object={MAT.green} attach="material" />
          </mesh>
        ))}
      {tier > 2 && (
        <NeonBar
          color={neon}
          position={[0, h * 0.5 + 0.3, mainD / 2 + 0.07]}
          size={[0.06, h * 0.85, 0.06]}
        />
      )}
    </group>
  )
}

function Tower({ def, tier, seed }: ModelProps) {
  const w = def.footprint[0] * CELL - 0.6
  const d = def.footprint[1] * CELL - 0.6
  const h = def.height * (1 + (tier - 1) * 0.22)
  const neon = def.colors.neon
  const bodyW = w * (def.variant === 'luxury' ? 0.68 : 0.64)
  const bodyD = d * (def.variant === 'luxury' ? 0.68 : 0.64)
  const podiumH = 4.2
  const bodyH = h * 0.68
  const upperH = h * 0.24
  return (
    <group>
      <Base w={w} d={d} color={neon} />
      <FacadeBox def={def} w={w} h={podiumH} d={d} y={0.32} seed={seed} />
      <FacadeBox def={def} w={bodyW} h={bodyH} d={bodyD} y={podiumH + 0.32} seed={seed + 3} />
      <FacadeBox
        def={def}
        w={bodyW * 0.7}
        h={upperH}
        d={bodyD * 0.7}
        y={podiumH + bodyH + 0.32}
        seed={seed + 7}
      />
      {[0.28, 0.55, 0.82].map((f, i) => (
        <NeonBar
          key={i}
          color={neon}
          position={[0, podiumH + bodyH * f, bodyD / 2 + 0.05]}
          size={[bodyW * 0.92, 0.06, 0.06]}
        />
      ))}
      <NeonBar
        color={def.colors.accent}
        position={[-bodyW / 2 + 0.06, podiumH + bodyH * 0.6, bodyD / 2 + 0.06]}
        size={[0.06, bodyH * 0.9, 0.06]}
      />
      <NeonBar
        color={neon}
        position={[bodyW / 2 - 0.06, podiumH + bodyH * 0.6, bodyD / 2 + 0.06]}
        size={[0.06, bodyH * 0.9, 0.06]}
      />
      <mesh position={[0, podiumH + bodyH + upperH + 0.7, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.13, 1.6, 6]} />
        <primitive object={MAT.metal} attach="material" />
      </mesh>
      <Blink color={def.colors.accent} position={[0, podiumH + bodyH + upperH + 1.6, 0]} />
      <mesh position={[0, podiumH + bodyH + upperH + 0.3, 0]} castShadow>
        <boxGeometry args={[bodyW * 0.72, 0.25, bodyD * 0.72]} />
        <primitive object={MAT.roof} attach="material" />
      </mesh>
      {def.variant === 'luxury' && (
        <>
          <mesh position={[0, podiumH + bodyH * 0.62, 0]} castShadow>
            <boxGeometry args={[bodyW * 1.18, 0.22, bodyD * 1.18]} />
            <primitive object={matBody('#4a3820', 0.4, 0.7)} attach="material" />
          </mesh>
          <mesh position={[0, podiumH + bodyH * 0.62 + 0.35, bodyD * 0.6]}>
            <boxGeometry args={[bodyW * 1.1, 0.55, 0.06]} />
            <primitive object={matGlass('#ffd27a', 0.55)} attach="material" />
          </mesh>
          <SpinRing color="#ffd27a" radius={bodyW * 0.5} y={podiumH + bodyH + upperH + 0.9} speed={0.3} />
        </>
      )}
      {def.variant === 'smart' && (
        <>
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[bodyW / 2 + 0.12, podiumH + bodyH * (0.3 + i * 0.2), 0]}>
              <boxGeometry args={[0.22, bodyH * 0.24, bodyD * 0.3]} />
              <primitive object={MAT.green} attach="material" />
            </mesh>
          ))}
          <SpinRing color={neon} radius={bodyW * 0.42} y={podiumH + bodyH * 0.78} speed={0.4} />
        </>
      )}
      {(def.variant === 'tower' || def.variant === 'luxury') && (
        <BillboardPanel
          index={def.variant === 'luxury' ? 5 : 4}
          width={Math.min(4.6, w * 0.62)}
          position={[0, podiumH + bodyH * 0.48, bodyD / 2 + 0.12]}
        />
      )}
      <SignPanel def={def} width={Math.min(3.8, w * 0.44)} y={3.5} z={d / 2 + 0.08} />
      <SignPanel def={def} width={Math.min(1.25, w * 0.16)} y={podiumH + bodyH * 0.34} z={bodyD / 2 + 0.08} vertical />
    </group>
  )
}

function Shop({ def, tier, seed }: ModelProps) {
  const w = def.footprint[0] * CELL - 0.6
  const d = def.footprint[1] * CELL - 0.6
  const h = def.height * (1 + (tier - 1) * 0.16)
  const neon = def.colors.neon
  const mainH = h * 0.66
  return (
    <group>
      <Base w={w} d={d} color={neon} />
      <FacadeBox def={def} w={w * 0.9} h={mainH} d={d * 0.78} y={0.32} seed={seed} />
      <mesh position={[0, mainH + 0.5, 0]} castShadow>
        <boxGeometry args={[w + 0.3, 0.2, d + 0.2]} />
        <primitive object={MAT.roof} attach="material" />
      </mesh>
      <NeonBar color={neon} position={[0, mainH + 0.62, d / 2 + 0.08]} size={[w * 0.9, 0.07, 0.07]} />
      <SignPanel def={def} width={Math.min(w * 0.8, 4.4)} y={mainH + 1.15} z={d / 2 + 0.06} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh
          key={i}
          position={[-w * 0.36 + i * (w * 0.72) / 5, mainH + 0.18, d / 2 + 0.55]}
          rotation={[-0.24, 0, 0]}
          castShadow
        >
          <boxGeometry args={[(w * 0.72) / 5.1, 0.06, 1.15]} />
          <primitive
            object={matBody(i % 2 === 0 ? '#c9503f' : '#e8d7b0', 0.8, 0.05)}
            attach="material"
          />
        </mesh>
      ))}
      <mesh position={[0, 0.9, d / 2 + 0.1]} castShadow>
        <boxGeometry args={[w * 0.62, 1.2, 0.4]} />
        <primitive object={MAT.warm} attach="material" />
      </mesh>
      <mesh position={[0, 1.55, d / 2 + 0.12]}>
        <boxGeometry args={[w * 0.55, 0.1, 0.4]} />
        <primitive object={matNeon(neon)} attach="material" />
      </mesh>
      {def.variant === 'chai' && (
        <>
          <Steam position={[0.15, 1.7, d / 2 + 0.2]} scale={0.55} />
          {[0, 1].map((i) => (
            <mesh key={i} position={[-w * 0.24 + i * w * 0.48, 0.42, d / 2 + 1.15]}>
              <cylinderGeometry args={[0.18, 0.24, 0.8, 7]} />
              <primitive object={MAT.metal} attach="material" />
            </mesh>
          ))}
          <mesh position={[w * 0.33, 0.55, d / 2 + 0.9]}>
            <boxGeometry args={[0.5, 1.1, 0.5]} />
            <primitive object={matBody('#7a3a12', 0.9, 0.05)} attach="material" />
          </mesh>
        </>
      )}
      {def.variant === 'food' && (
        <>
          <Steam position={[-w * 0.2, 2.2, d / 2 + 0.2]} color="#ffd9a8" />
          <Steam position={[w * 0.25, 2.2, d / 2 + 0.2]} color="#ffd9a8" />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <mesh key={i} position={[-w * 0.44 + i * (w * 0.88) / 7, mainH + 0.8, -d * 0.3]}>
              <sphereGeometry args={[0.1, 6, 6]} />
              <primitive object={matNeon(i % 2 ? '#ffd24d' : '#ff8a3d')} attach="material" />
            </mesh>
          ))}
        </>
      )}
      {def.variant === 'market' && (
        <group position={[0, 0, -d * 0.1]}>
          <mesh position={[0, 0.07, 0]} receiveShadow>
            <boxGeometry args={[w * 0.9, 0.12, 1.7]} />
            <primitive object={MAT.greenDark} attach="material" />
          </mesh>
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[-w * 0.28 + i * w * 0.28, 0.55, 0]}>
              <boxGeometry args={[0.9, 0.7, 0.9]} />
              <primitive object={MAT.warm} attach="material" />
            </mesh>
          ))}
        </group>
      )}
    </group>
  )
}

function Mall({ def, tier, seed }: ModelProps) {
  const w = def.footprint[0] * CELL - 0.6
  const d = def.footprint[1] * CELL - 0.6
  const h = def.height * (1 + (tier - 1) * 0.2)
  const neon = def.colors.neon
  return (
    <group>
      <Base w={w} d={d} color={neon} />
      <FacadeBox def={def} w={w} h={h * 0.52} d={d} y={0.32} seed={seed} />
      <FacadeBox def={def} w={w * 0.78} h={h * 0.42} d={d * 0.78} y={h * 0.52 + 0.32} seed={seed + 9} />
      <mesh position={[0, h * 0.52 + 0.48, 0]} castShadow>
        <boxGeometry args={[w * 1.08, 0.26, d * 1.08]} />
        <primitive object={MAT.roof} attach="material" />
      </mesh>
      <mesh position={[0, h * 0.52 + 0.64, d * 0.54]}>
        <boxGeometry args={[w * 0.32, 0.06, 0.25]} />
        <primitive object={matNeon(neon)} attach="material" />
      </mesh>
      <mesh position={[0, 4.2, d / 2 + 1]} castShadow>
        <boxGeometry args={[w * 0.6, 0.35, 2.3]} />
        <primitive object={MAT.roofLight} attach="material" />
      </mesh>
      <NeonBar color={neon} position={[0, 4.02, d / 2 + 1]} size={[w * 0.58, 0.08, 2.1]} />
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[-w * 0.27 + i * w * 0.18, 3.6, d / 2 + 0.08]}>
          <boxGeometry args={[0.14, 3.4, 0.14]} />
          <primitive object={matNeon(i % 2 ? def.colors.accent : neon)} attach="material" />
        </mesh>
      ))}
      <BillboardPanel
        index={6}
        width={Math.min(6, w * 0.72)}
        position={[0, h * 0.4, d / 2 + 1.25]}
      />
      <SignPanel def={def} width={Math.min(5.2, w * 0.55)} y={h * 0.72} z={d / 2 + 0.08} />
      <SpinRing color={neon} radius={w * 0.2} y={h + 1.1} speed={0.3} />
      <mesh position={[0, h + 2.6, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 3.4, 6]} />
        <primitive object={MAT.metal} attach="material" />
      </mesh>
      <Blink color={def.colors.accent} position={[0, h + 4.3, 0]} scale={0.22} />
    </group>
  )
}

function Cinema({ def, tier, seed }: ModelProps) {
  const w = def.footprint[0] * CELL - 0.6
  const d = def.footprint[1] * CELL - 0.6
  const h = def.height * (1 + (tier - 1) * 0.15)
  const neon = def.colors.neon
  return (
    <group>
      <Base w={w} d={d} color={neon} />
      <FacadeBox def={def} w={w * 0.94} h={h * 0.82} d={d * 0.84} y={0.32} seed={seed} />
      <mesh position={[0, 4.8, d / 2 + 1.4]} castShadow>
        <boxGeometry args={[w * 0.55, 0.3, 2.8]} />
        <primitive object={MAT.dark} attach="material" />
      </mesh>
      <NeonBar color={neon} position={[0, 4.6, d / 2 + 1.4]} size={[w * 0.5, 0.07, 2.5]} />
      <BillboardPanel
        index={1}
        width={Math.min(6.4, w * 0.78)}
        position={[0, h * 0.82 + 2.4, d / 2 + 0.3]}
        rotation={[-0.08, 0, 0]}
      />
      <SignPanel def={def} width={Math.min(4.4, w * 0.5)} y={5.6} z={d / 2 + 1.45} />
      {Array.from({ length: 12 }).map((_, i) => (
        <mesh
          key={i}
          position={[-w * 0.34 + (i % 6) * (w * 0.68) / 5, 6.6, d / 2 + 0.1]}
        >
          <sphereGeometry args={[0.09, 6, 6]} />
          <primitive object={matNeon(i % 2 ? '#ffd24d' : neon)} attach="material" />
        </mesh>
      ))}
      <mesh position={[0, h * 0.82 + 0.4, 0]} castShadow>
        <boxGeometry args={[w * 0.96, 0.24, d * 0.86]} />
        <primitive object={MAT.roof} attach="material" />
      </mesh>
    </group>
  )
}

function Rooftop({ def, tier, seed }: ModelProps) {
  const w = def.footprint[0] * CELL - 0.6
  const d = def.footprint[1] * CELL - 0.6
  const h = def.height * (1 + (tier - 1) * 0.2)
  const neon = def.colors.neon
  const deck = h * 0.72
  return (
    <group>
      <Base w={w} d={d} color={neon} />
      <FacadeBox def={def} w={w * 0.86} h={deck} d={d * 0.8} y={0.32} seed={seed} />
      <mesh position={[0, deck + 0.5, 0]} castShadow>
        <boxGeometry args={[w * 0.96, 0.24, d * 0.92]} />
        <primitive object={MAT.roofLight} attach="material" />
      </mesh>
      <NeonBar color={neon} position={[0, deck + 0.66, d * 0.46]} size={[w * 0.9, 0.05, 0.05]} />
      {[
        [-w * 0.3, deck + 1.1, -d * 0.25],
        [w * 0.24, deck + 1.1, -d * 0.2],
        [-w * 0.05, deck + 1.1, d * 0.12],
      ].map((p, i) => (
        <Umbrella key={i} position={p as [number, number, number]} color={i % 2 ? '#ffb84d' : '#ff6a6a'} />
      ))}
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[-w * 0.28 + i * w * 0.26, deck + 0.85, -d * 0.16 + i * d * 0.12]}>
          <cylinderGeometry args={[0.42, 0.42, 0.08, 10]} />
          <primitive object={MAT.warm} attach="material" />
        </mesh>
      ))}
      {Array.from({ length: 9 }).map((_, i) => (
        <mesh key={i} position={[-w * 0.42 + i * (w * 0.84) / 8, deck + 1.15 + Math.sin(i) * 0.25, d * 0.44]}>
          <sphereGeometry args={[0.07, 6, 6]} />
          <primitive object={matNeon(i % 3 === 0 ? '#ff3d9a' : '#ffd24d')} attach="material" />
        </mesh>
      ))}
      <SignPanel def={def} width={Math.min(3.8, w * 0.5)} y={deck * 0.82} z={d * 0.4 + 0.08} />
      <NeonBar color={neon} position={[0, deck + 0.7, -d * 0.45]} size={[w * 0.94, 0.05, 0.05]} />
    </group>
  )
}

function TechPark({ def, tier, seed }: ModelProps) {
  const w = def.footprint[0] * CELL - 0.6
  const d = def.footprint[1] * CELL - 0.6
  const h = def.height * (1 + (tier - 1) * 0.2)
  const neon = def.colors.neon
  return (
    <group>
      <Base w={w} d={d} color={neon} />
      <FacadeBox def={def} w={w} h={3.8} d={d} y={0.32} seed={seed} />
      <mesh position={[-w * 0.1, 7, -d * 0.06]} rotation={[0, 0.12, 0.03]} castShadow>
        <boxGeometry args={[w * 0.52, h * 0.7, d * 0.5]} />
        <primitive object={getFacadeMaterial(def)} attach="material" />
      </mesh>
      <mesh position={[w * 0.3, 5.4, d * 0.18]} rotation={[0, -0.2, -0.04]} castShadow>
        <boxGeometry args={[w * 0.3, h * 0.45, d * 0.32]} />
        <primitive object={getFacadeMaterial(def)} attach="material" />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <NeonBar
          key={i}
          color={i % 2 ? def.colors.accent : neon}
          position={[-w * 0.1, 4.8 + i * h * 0.15, -d * 0.06 + d * 0.25 + 0.06]}
          size={[w * 0.48, 0.06, 0.06]}
        />
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * w * 0.34, 4.6, d * 0.3]} rotation={[0.3, s * 0.5, 0]}>
          <boxGeometry args={[0.06, h * 0.55, 1.15]} />
          <primitive object={matGlass(def.colors.glass, 0.6)} attach="material" />
        </mesh>
      ))}
      <SpinRing color={neon} radius={w * 0.26} y={h + 2.2} speed={0.6} />
      <mesh position={[0, h + 1.2, 0]}>
        <cylinderGeometry args={[0.06, 0.1, 2.4, 6]} />
        <primitive object={MAT.metal} attach="material" />
      </mesh>
      <Blink color={def.colors.accent} position={[0, h + 2.5, 0]} />
      <SignPanel def={def} width={Math.min(4.6, w * 0.5)} y={3.2} z={d / 2 + 0.08} />
      <BillboardPanel index={4} width={Math.min(3.4, w * 0.32)} position={[w * 0.2, 6.5, -d / 2 - 0.1]} rotation={[0, Math.PI, 0]} />
    </group>
  )
}

function DataCenter({ def, tier, seed }: ModelProps) {
  const w = def.footprint[0] * CELL - 0.6
  const d = def.footprint[1] * CELL - 0.6
  const h = def.height * (1 + (tier - 1) * 0.16)
  const neon = def.colors.neon
  return (
    <group>
      <Base w={w} d={d} color={neon} />
      <FacadeBox def={def} w={w * 0.94} h={h * 0.76} d={d * 0.9} y={0.32} seed={seed} />
      <mesh position={[0, h * 0.76 + 0.55, 0]} castShadow>
        <boxGeometry args={[w * 0.98, 0.28, d * 0.96]} />
        <primitive object={MAT.roof} attach="material" />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[-w * 0.3 + i * w * 0.2, h * 0.76 + 0.95, -d * 0.2]}>
          <boxGeometry args={[0.8, 0.5, 1.1]} />
          <primitive object={MAT.metal} attach="material" />
        </mesh>
      ))}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <NeonBar
          key={i}
          color={i % 2 ? '#22e3ff' : '#2dffb3'}
          position={[0, 1.1 + i * 0.9, d * 0.45 + 0.05]}
          size={[w * 0.9, 0.055, 0.05]}
        />
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * w * 0.32, h * 0.76 + 1.3, d * 0.22]} rotation={[0.5, 0, 0]}>
          <cylinderGeometry args={[0.55, 0.55, 0.12, 14]} />
          <primitive object={MAT.white} attach="material" />
        </mesh>
      ))}
      <SignPanel def={def} width={Math.min(3.8, w * 0.6)} y={3.0} z={d / 2 + 0.08} />
      <Blink color="#22e3ff" position={[w * 0.4, h * 0.76 + 1.9, -d * 0.2]} speed={2.1} scale={0.1} />
    </group>
  )
}

function Research({ def, tier, seed }: ModelProps) {
  const w = def.footprint[0] * CELL - 0.6
  const d = def.footprint[1] * CELL - 0.6
  const h = def.height * (1 + (tier - 1) * 0.2)
  const neon = def.colors.neon
  return (
    <group>
      <Base w={w} d={d} color={neon} />
      <FacadeBox def={def} w={w} h={4} d={d} y={0.32} seed={seed} />
      <FacadeBox def={def} w={w * 0.5} h={h * 0.7} d={d * 0.5} y={4.3} seed={seed + 2} />
      <mesh position={[0, 4.3 + h * 0.7, 0]} scale={[1, 0.55, 1]}>
        <sphereGeometry args={[w * 0.22, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <primitive object={matGlass('#c4b5ff', 0.55)} attach="material" />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * w * 0.34, 4.3 + h * 0.26, 0]} castShadow>
          <boxGeometry args={[w * 0.24, h * 0.5, d * 0.34]} />
          <primitive object={getFacadeMaterial(def)} attach="material" />
        </mesh>
      ))}
      <SpinRing color={neon} radius={w * 0.34} y={h + 5.3} speed={0.45} />
      <mesh position={[w * 0.25, h * 0.4, d * 0.35]} rotation={[0.4, 0, 0]}>
        <cylinderGeometry args={[0.8, 0.8, 0.1, 16]} />
        <primitive object={MAT.white} attach="material" />
      </mesh>
      {[0, 1, 2].map((i) => (
        <Blink key={i} color={neon} position={[-w * 0.3 + i * w * 0.3, h + 4.8, d * 0.1]} speed={1 + i * 0.5} scale={0.1} />
      ))}
      <SignPanel def={def} width={Math.min(4.2, w * 0.48)} y={3.2} z={d / 2 + 0.08} />
    </group>
  )
}

function Solar({ def, tier }: ModelProps) {
  const w = def.footprint[0] * CELL - 0.4
  const d = def.footprint[1] * CELL - 0.4
  const neon = def.colors.neon
  const rows = 3 + tier
  const panels = 3
  return (
    <group>
      <mesh position={[0, 0.12, 0]} receiveShadow>
        <boxGeometry args={[w, 0.24, d]} />
        <primitive object={matBody('#1c2838', 0.85, 0.3)} attach="material" />
      </mesh>
      {Array.from({ length: rows }).map((_, r) =>
        Array.from({ length: panels }).map((_, p) => {
          const px = (p - (panels - 1) / 2) * (w / (panels + 0.4))
          const pz = (r - (rows - 1) / 2) * (d / (rows + 0.8))
          return (
            <group key={`${r}-${p}`} position={[px, 0.82, pz]} rotation={[-0.5, 0, 0]}>
              <mesh castShadow>
                <boxGeometry args={[w / (panels + 0.8), 0.08, d / (rows + 1.1)]} />
                <primitive object={MAT.solar} attach="material" />
              </mesh>
              <mesh position={[0, 0.055, 0]}>
                <boxGeometry args={[w / (panels + 0.85), 0.015, 0.04]} />
                <primitive object={matNeon(iColorAxis(p))} attach="material" />
              </mesh>
              <mesh position={[0, -0.5, 0]}>
                <boxGeometry args={[0.08, 1, 0.08]} />
                <primitive object={MAT.metal} attach="material" />
              </mesh>
            </group>
          )
        }),
      )}
      <mesh position={[w * 0.32, 0.9, -d * 0.3]}>
        <boxGeometry args={[1, 1.3, 0.7]} />
        <primitive object={MAT.metal} attach="material" />
      </mesh>
      <NeonBar color={neon} position={[0, 0.4, d / 2 - 0.05]} size={[w * 0.8, 0.05, 0.05]} />
      <SignPanel def={def} width={Math.min(2.6, w * 0.4)} y={0.9} z={d / 2 + 0.2} />
    </group>
  )
}

function iColorAxis(i: number) {
  return i === 0 ? '#22e3ff' : i === 1 ? '#ffd24d' : '#2dffb3'
}

function Fusion({ def, tier, seed }: ModelProps) {
  const w = def.footprint[0] * CELL - 0.6
  const d = def.footprint[1] * CELL - 0.6
  const neon = def.colors.neon
  return (
    <group>
      <Base w={w} d={d} color={neon} />
      <mesh position={[0, 0.8, 0]} castShadow>
        <cylinderGeometry args={[w * 0.28, w * 0.32, 1.4, 16]} />
        <primitive object={MAT.dark} attach="material" />
      </mesh>
      <mesh position={[0, 2.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[w * 0.2, 0.22, 8, 40]} />
        <primitive object={matNeon('#2dffb3')} attach="material" />
      </mesh>
      <mesh position={[0, 2.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[w * 0.26, 0.06, 6, 40]} />
        <primitive object={matNeon('#22e3ff')} attach="material" />
      </mesh>
      <mesh position={[-w * 0.3, 3.2, -d * 0.26]} castShadow>
        <cylinderGeometry args={[1, 1.3, 6.4, 10]} />
        <primitive object={matBody('#203440', 0.8, 0.3)} attach="material" />
      </mesh>
      <mesh position={[w * 0.3, 2.8, -d * 0.26]} castShadow>
        <cylinderGeometry args={[0.9, 1.15, 5.6, 10]} />
        <primitive object={matBody('#203440', 0.8, 0.3)} attach="material" />
      </mesh>
      <mesh position={[-w * 0.3, 6.5, -d * 0.26]}>
        <cylinderGeometry args={[0.9, 0.9, 0.1, 10]} />
        <primitive object={matNeon(neon)} attach="material" />
      </mesh>
      <Steam position={[-w * 0.3, 6.6, -d * 0.26]} scale={0.7} />
      <Steam position={[w * 0.3, 5.8, -d * 0.26]} scale={0.6} />
      <mesh position={[w * 0.28, 1.4, d * 0.3]} castShadow>
        <boxGeometry args={[w * 0.32, 2.6, d * 0.32]} />
        <primitive object={getFacadeMaterial(def)} attach="material" />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[w * 0.28, 0.9 + i * 0.5, d * 0.47]}>
          <boxGeometry args={[w * 0.26, 0.05, 0.05]} />
          <primitive object={matNeon(i % 2 ? '#2dffb3' : neon)} attach="material" />
        </mesh>
      ))}
      <SignPanel def={def} width={Math.min(3.6, w * 0.42)} y={2.2} z={d * 0.3 + 0.08} />
      <SpinRing color="#2dffb3" radius={w * 0.16} y={3.4} speed={0.8} tube={0.04} />
    </group>
  )
}

function WaterPlant({ def, tier, seed }: ModelProps) {
  const w = def.footprint[0] * CELL - 0.6
  const d = def.footprint[1] * CELL - 0.6
  const neon = def.colors.neon
  return (
    <group>
      <Base w={w} d={d} color={neon} />
      {[-1, 1].map((s) => (
        <group key={s} position={[s * w * 0.26, 0, 0]}>
          <mesh position={[0, 2.1, 0]} castShadow>
            <cylinderGeometry args={[w * 0.19, w * 0.19, 4.2, 14]} />
            <primitive object={matBody('#25414d', 0.55, 0.5)} attach="material" />
          </mesh>
          <mesh position={[0, 4.22, 0]}>
            <cylinderGeometry args={[w * 0.17, w * 0.17, 0.06, 14]} />
            <primitive object={matGlass('#38d9ff', 0.75)} attach="material" />
          </mesh>
          <mesh position={[0, 4.07, 0]}>
            <cylinderGeometry args={[w * 0.16, w * 0.16, 0.12, 14]} />
            <primitive object={matNeon('#22e3ff')} attach="material" />
          </mesh>
          <mesh position={[0, 2.1, 0]}>
            <torusGeometry args={[w * 0.195, 0.035, 6, 20]} />
            <primitive object={matNeon(neon)} attach="material" />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 3.1, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.16, 0.16, w * 0.48, 8]} />
        <primitive object={MAT.metal} attach="material" />
      </mesh>
      <mesh position={[w * 0.15, 0.9, d * 0.32]} castShadow>
        <boxGeometry args={[1.4, 1.5, 1.1]} />
        <primitive object={getFacadeMaterial(def)} attach="material" />
      </mesh>
      <mesh position={[w * 0.15, 1.7, d * 0.32]}>
        <boxGeometry args={[1.2, 0.08, 0.9]} />
        <primitive object={matNeon(neon)} attach="material" />
      </mesh>
      <SignPanel def={def} width={Math.min(3.2, w * 0.42)} y={1.45} z={d / 2 + 0.18} />
      {[0, 1, 2, 3, 4].map((i) => (
        <Blink key={i} color={neon} position={[-w * 0.3 + i * w * 0.15, 4.5, d * 0.05]} speed={0.8 + i * 0.4} scale={0.08} />
      ))}
    </group>
  )
}

function Manufacturing({ def, tier, seed }: ModelProps) {
  const w = def.footprint[0] * CELL - 0.6
  const d = def.footprint[1] * CELL - 0.6
  const h = def.height * (1 + (tier - 1) * 0.15)
  const neon = def.colors.neon
  return (
    <group>
      <Base w={w} d={d} color={neon} />
      <FacadeBox def={def} w={w} h={h * 0.55} d={d * 0.8} y={0.32} seed={seed} />
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          position={[-w * 0.28 + i * w * 0.28, h * 0.55 + 0.75, 0]}
          rotation={[0, 0, 0.32]}
          castShadow
        >
          <boxGeometry args={[w * 0.3, 0.14, d * 0.82]} />
          <primitive object={MAT.roofLight} attach="material" />
        </mesh>
      ))}
      <mesh position={[w * 0.33, h * 0.55 + 3.2, -d * 0.24]} castShadow>
        <cylinderGeometry args={[0.5, 0.7, 5, 10]} />
        <primitive object={matBody('#4b3a2a', 0.8, 0.3)} attach="material" />
      </mesh>
      <mesh position={[w * 0.33, h * 0.55 + 4.2, -d * 0.24]}>
        <cylinderGeometry args={[0.53, 0.53, 0.15, 10]} />
        <primitive object={matNeon(neon)} attach="material" />
      </mesh>
      <Steam position={[w * 0.33, h * 0.55 + 5.8, -d * 0.24]} scale={0.8} color="#c7d4dd" />
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[-w * 0.32 + i * 0.9, 0.55, d * 0.32]}>
          <boxGeometry args={[0.7, 0.9, 0.7]} />
          <primitive object={MAT.warm} attach="material" />
        </mesh>
      ))}
      <mesh position={[-w * 0.05, h * 0.4 + 1.6, -d * 0.2]} rotation={[0, 0, -0.5]}>
        <boxGeometry args={[0.16, 2.4, 0.16]} />
        <primitive object={MAT.metal} attach="material" />
      </mesh>
      <SignPanel def={def} width={Math.min(3.4, w * 0.52)} y={h * 0.32} z={d / 2 + 0.1} />
      <BillboardPanel index={4} width={Math.min(2.6, w * 0.36)} position={[0, h * 0.55 + 1.4, -d * 0.42]} rotation={[0, Math.PI, 0]} />
    </group>
  )
}

function MetroStation({ def, tier, seed }: ModelProps) {
  const w = def.footprint[0] * CELL - 0.4
  const d = def.footprint[1] * CELL - 0.4
  const neon = def.colors.neon
  const deck = 4.6
  return (
    <group>
      <Base w={w} d={d} color={neon} />
      {[
        [-w * 0.32, d * 0.28],
        [w * 0.32, d * 0.28],
        [-w * 0.32, -d * 0.28],
        [w * 0.32, -d * 0.28],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, deck / 2, z]} castShadow>
          <boxGeometry args={[0.45, deck, 0.45]} />
          <primitive object={MAT.metal} attach="material" />
        </mesh>
      ))}
      <mesh position={[0, deck, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, 0.35, d]} />
        <primitive object={MAT.dark} attach="material" />
      </mesh>
      <mesh position={[0, deck + 0.22, 0]}>
        <boxGeometry args={[w * 0.96, 0.08, d * 0.9]} />
        <primitive object={matNeon(neon)} attach="material" />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * w * 0.4, deck + 2.8, 0]} castShadow>
          <boxGeometry args={[0.14, 5.2, 0.14]} />
          <primitive object={MAT.metal} attach="material" />
        </mesh>
      ))}
      <mesh position={[0, deck + 5.4, 0]} castShadow>
        <boxGeometry args={[w * 0.96, 0.18, d * 0.72]} />
        <primitive object={MAT.roofLight} attach="material" />
      </mesh>
      <NeonBar color={neon} position={[0, deck + 5.26, d * 0.36]} size={[w * 0.9, 0.06, 0.06]} />
      <mesh position={[0, deck + 2.7, -d * 0.34]}>
        <boxGeometry args={[w * 0.9, 4.6, 0.1]} />
        <primitive object={matGlass(def.colors.glass, 0.35)} attach="material" />
      </mesh>
      <mesh position={[0, deck - 0.6, d / 2 + 1.1]} rotation={[-0.5, 0, 0]} castShadow>
        <boxGeometry args={[w * 0.36, 0.3, 3]} />
        <primitive object={MAT.metal} attach="material" />
      </mesh>
      <NeonBar color={neon} position={[0, deck - 0.35, d / 2 + 1.1]} size={[w * 0.34, 0.06, 2.8]} />
      <SignPanel def={def} width={Math.min(3.8, w * 0.5)} y={deck + 3.9} z={d / 2 + 0.06} />
      <mesh position={[0, deck + 0.5, 0]}>
        <boxGeometry args={[w * 0.5, 0.04, 0.18]} />
        <primitive object={matNeon('#22e3ff')} attach="material" />
      </mesh>
      <mesh position={[0, deck + 4.7, d * 0.15]}>
        <boxGeometry args={[2.4, 1.2, 0.12]} />
        <primitive object={matGlowTransparent(neon, 0.35)} attach="material" />
      </mesh>
      <gridHelper args={[w * 0.8, 10, neon, '#1a2332']} position={[0, deck + 4.6, d * 0.15]} rotation={[Math.PI / 2, 0, 0]} />
    </group>
  )
}

function EVHub({ def, tier, seed }: ModelProps) {
  const w = def.footprint[0] * CELL - 0.5
  const d = def.footprint[1] * CELL - 0.5
  const neon = def.colors.neon
  return (
    <group>
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[w, 0.16, d]} />
        <primitive object={MAT.dark} attach="material" />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * w * 0.32, 2, 0]} castShadow>
          <boxGeometry args={[0.12, 4, 0.12]} />
          <primitive object={MAT.metal} attach="material" />
        </mesh>
      ))}
      <mesh position={[0, 4.1, 0]} castShadow>
        <boxGeometry args={[w, 0.18, d]} />
        <primitive object={MAT.solar} attach="material" />
      </mesh>
      <NeonBar color={neon} position={[0, 3.97, d / 2 - 0.02]} size={[w * 0.9, 0.06, 0.06]} />
      {[-1, 1].map((s) => (
        <group key={s} position={[s * w * 0.24, 0, d * 0.25]}>
          <mesh position={[0, 1.25, 0]} castShadow>
            <boxGeometry args={[0.5, 2.5, 0.5]} />
            <primitive object={matBody('#1b2433', 0.4, 0.6)} attach="material" />
          </mesh>
          <mesh position={[0, 1.8, 0.26]}>
            <boxGeometry args={[0.36, 0.5, 0.04]} />
            <primitive object={matNeon(neon)} attach="material" />
          </mesh>
          <Blink color={neon} position={[0, 2.6, 0]} scale={0.07} speed={2.5} />
        </group>
      ))}
      <group position={[w * 0.28, 0, -d * 0.18]} rotation={[0, -0.5, 0]}>
        <mesh position={[0, 0.35, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.28, 0.06, 6, 12]} />
          <primitive object={MAT.dark} attach="material" />
        </mesh>
        <mesh position={[0.8, 0.35, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.28, 0.06, 6, 12]} />
          <primitive object={MAT.dark} attach="material" />
        </mesh>
        <mesh position={[0.4, 0.6, 0]}>
          <boxGeometry args={[1.1, 0.2, 0.24]} />
          <primitive object={matBody('#2dffb3', 0.5, 0.5)} attach="material" />
        </mesh>
      </group>
      <SignPanel def={def} width={Math.min(2.6, w * 0.5)} y={3.4} z={d / 2 + 0.06} />
    </group>
  )
}

function Hospital({ def, tier, seed }: ModelProps) {
  const w = def.footprint[0] * CELL - 0.6
  const d = def.footprint[1] * CELL - 0.6
  const h = def.height * (1 + (tier - 1) * 0.2)
  const neon = def.colors.neon
  return (
    <group>
      <Base w={w} d={d} color={neon} />
      <FacadeBox def={def} w={w * 0.72} h={h * 0.82} d={d * 0.62} y={0.32} seed={seed} />
      <FacadeBox def={def} w={w * 0.32} h={h * 0.55} d={d * 0.86} y={0.32} seed={seed + 5} />
      <mesh position={[0, h * 0.82 + 0.6, 0]} castShadow>
        <boxGeometry args={[w * 0.74, 0.26, d * 0.64]} />
        <primitive object={MAT.roof} attach="material" />
      </mesh>
      <mesh position={[0, h * 0.82 + 0.85, 0]}>
        <cylinderGeometry args={[d * 0.16, d * 0.16, 0.06, 16]} />
        <primitive object={MAT.dark} attach="material" />
      </mesh>
      <mesh position={[0, h * 0.82 + 0.9, 0]}>
        <torusGeometry args={[d * 0.12, 0.04, 6, 20]} />
        <primitive object={matNeon('#ff4d6d')} attach="material" />
      </mesh>
      <group position={[0, h * 0.5, d * 0.31 + 0.08]}>
        <mesh>
          <boxGeometry args={[1.6, 0.45, 0.08]} />
          <primitive object={matNeon('#ff4d6d')} attach="material" />
        </mesh>
        <mesh>
          <boxGeometry args={[0.45, 1.6, 0.08]} />
          <primitive object={matNeon('#ff4d6d')} attach="material" />
        </mesh>
      </group>
      <mesh position={[0, 0.6, -d * 0.6]} castShadow>
        <boxGeometry args={[w * 0.5, 0.08, 2.4]} />
        <primitive object={MAT.roofLight} attach="material" />
      </mesh>
      <mesh position={[0, 1.2, -d * 0.6]}>
        <boxGeometry args={[w * 0.48, 0.06, 2.2]} />
        <primitive object={matNeon(neon)} attach="material" />
      </mesh>
      <SignPanel def={def} width={Math.min(3.6, w * 0.5)} y={3.2} z={d / 2 + 0.06} />
      <Blink color="#ff4d6d" position={[0, h * 0.82 + 1.25, 0]} speed={1.4} />
    </group>
  )
}

function School({ def, tier, seed }: ModelProps) {
  const w = def.footprint[0] * CELL - 0.6
  const d = def.footprint[1] * CELL - 0.6
  const h = def.height * (1 + (tier - 1) * 0.15)
  const neon = def.colors.neon
  return (
    <group>
      <Base w={w} d={d} color={neon} />
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <boxGeometry args={[w, 0.16, d]} />
        <primitive object={MAT.greenDark} attach="material" />
      </mesh>
      <FacadeBox def={def} w={w * 0.86} h={h * 0.52} d={d * 0.24} y={0.3} seed={seed} />
      <FacadeBox def={def} w={w * 0.22} h={h * 0.52} d={d * 0.6} y={0.3} seed={seed + 3} />
      <mesh position={[0, h * 0.52 + 0.5, -d * 0.2]} castShadow>
        <boxGeometry args={[w * 0.88, 0.18, d * 0.26]} />
        <primitive object={MAT.roof} attach="material" />
      </mesh>
      <mesh position={[0, 1.1, d * 0.28]}>
        <boxGeometry args={[w * 0.7, 0.08, 0.08]} />
        <primitive object={matNeon(neon)} attach="material" />
      </mesh>
      <mesh position={[-w * 0.36, 0.3, 0]}>
        <boxGeometry args={[0.08, 0.6, d * 0.5]} />
        <primitive object={MAT.metal} attach="material" />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[-w * 0.16 + i * w * 0.16, 3.4, -d * 0.2]}>
          <sphereGeometry args={[0.09, 6, 6]} />
          <primitive object={matNeon(i % 2 ? '#ffb84d' : '#2dffb3')} attach="material" />
        </mesh>
      ))}
      <group position={[w * 0.38, 4.9, d * 0.28]}>
        <mesh>
          <cylinderGeometry args={[0.035, 0.045, 4.2, 6]} />
          <primitive object={MAT.metal} attach="material" />
        </mesh>
        {['#ff8a3d', '#f2f2f2', '#2dffb3'].map((c, i) => (
          <mesh key={c} position={[0, 1.5 - i * 0.32, 0]}>
            <boxGeometry args={[1.3, 0.28, 0.05]} />
            <primitive object={matBody(c, 0.8, 0.05)} attach="material" />
          </mesh>
        ))}
      </group>
      <Tree position={[-w * 0.3, 0.3, d * 0.3]} scale={0.75} />
      <Tree position={[w * 0.28, 0.3, d * 0.3]} scale={0.65} color="#39c78a" />
      <SignPanel def={def} width={Math.min(3.2, w * 0.46)} y={h * 0.52 + 1.15} z={d * 0.28} />
    </group>
  )
}

function Park({ def, tier }: ModelProps) {
  const w = def.footprint[0] * CELL - 0.4
  const d = def.footprint[1] * CELL - 0.4
  const neon = def.colors.neon
  return (
    <group>
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[w, 0.16, d]} />
        <primitive object={MAT.green} attach="material" />
      </mesh>
      <mesh position={[0, 0.18, 0]} receiveShadow>
        <boxGeometry args={[w * 0.22, 0.06, d]} />
        <primitive object={matBody('#7e8a8d', 0.9, 0.05)} attach="material" />
      </mesh>
      <mesh position={[0, 0.18, 0]} receiveShadow>
        <boxGeometry args={[w, 0.06, d * 0.18]} />
        <primitive object={matBody('#7e8a8d', 0.9, 0.05)} attach="material" />
      </mesh>
      <mesh position={[w * 0.24, 0.23, -d * 0.22]}>
        <cylinderGeometry args={[1.2, 1.2, 0.1, 20]} />
        <primitive object={matBody('#0f2a45', 0.15, 0.4, { emissive: '#22e3ff', emissiveIntensity: 0.25 })} attach="material" />
      </mesh>
      <mesh position={[w * 0.24, 0.3, -d * 0.22]}>
        <torusGeometry args={[1.18, 0.045, 6, 24]} />
        <primitive object={matNeon(neon)} attach="material" />
      </mesh>
      {[
        [-w * 0.34, d * 0.3, 0.85],
        [-w * 0.12, d * 0.34, 0.7],
        [w * 0.34, -d * 0.3, 0.75],
        [w * 0.36, d * 0.32, 0.6],
        [-w * 0.36, -d * 0.34, 0.7],
      ].map(([x, z, s], i) => (
        <Tree
          key={i}
          position={[x, 0.16, z]}
          scale={s}
          color={i % 2 ? '#2fae74' : '#3dbb7f'}
          neon={tier > 1}
        />
      ))}
      <Bench position={[-w * 0.18, 0.16, d * 0.02]} rotation={Math.PI / 2} />
      <Bench position={[w * 0.18, 0.16, d * 0.02]} rotation={-Math.PI / 2} />
      <group position={[-w * 0.02, 0.16, -d * 0.32]}>
        <mesh position={[0, 1.6, 0]}>
          <cylinderGeometry args={[0.85, 0.85, 0.12, 8]} />
          <primitive object={matBody('#d9663f', 0.8, 0.1)} attach="material" />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[Math.cos((i * Math.PI) / 2) * 0.7, 0.8, Math.sin((i * Math.PI) / 2) * 0.7]}>
            <boxGeometry args={[0.08, 1.6, 0.08]} />
            <primitive object={MAT.metal} attach="material" />
          </mesh>
        ))}
        <mesh position={[0, 1.75, 0]}>
          <sphereGeometry args={[0.12, 6, 6]} />
          <primitive object={matNeon('#ffd24d')} attach="material" />
        </mesh>
      </group>
      {[0, 1, 2, 3].map((i) => (
        <group key={i} position={[-w * 0.4 + i * w * 0.27, 0.16, d * 0.4]}>
          <mesh position={[0, 1, 0]}>
            <cylinderGeometry args={[0.04, 0.05, 1.6, 5]} />
            <primitive object={MAT.metal} attach="material" />
          </mesh>
          <mesh position={[0, 1.85, 0]}>
            <sphereGeometry args={[0.11, 6, 6]} />
            <primitive object={matNeon('#ffd24d')} attach="material" />
          </mesh>
        </group>
      ))}
      <group position={[w * 0.3, 0.16, d * 0.38]}>
        <mesh position={[0, 0.9, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 1.8, 5]} />
          <primitive object={MAT.metal} attach="material" />
        </mesh>
        <mesh position={[0, 1.9, 0]}>
          <boxGeometry args={[1.4, 0.8, 0.06]} />
          <primitive object={matGlowTransparent(neon, 0.35)} attach="material" />
        </mesh>
      </group>
    </group>
  )
}

function Police({ def, tier, seed }: ModelProps) {
  const w = def.footprint[0] * CELL - 0.6
  const d = def.footprint[1] * CELL - 0.6
  const h = def.height * (1 + (tier - 1) * 0.18)
  const neon = def.colors.neon
  return (
    <group>
      <Base w={w} d={d} color={neon} />
      <FacadeBox def={def} w={w * 0.9} h={h * 0.72} d={d * 0.8} y={0.32} seed={seed} />
      <mesh position={[0, h * 0.72 + 0.5, 0]} castShadow>
        <boxGeometry args={[w * 0.92, 0.22, d * 0.82]} />
        <primitive object={MAT.roof} attach="material" />
      </mesh>
      <mesh position={[0, h * 0.72 + 0.78, 0]}>
        <boxGeometry args={[1.6, 0.22, 0.3]} />
        <primitive object={matNeon('#ff304f')} attach="material" />
      </mesh>
      <mesh position={[0.5, h * 0.72 + 0.78, 0]}>
        <boxGeometry args={[0.7, 0.22, 0.3]} />
        <primitive object={matNeon('#2f6bff')} attach="material" />
      </mesh>
      <Blink color="#2f6bff" position={[-0.4, h * 0.72 + 1.05, 0]} speed={3} scale={0.1} />
      <mesh position={[w * 0.3, h * 0.72 + 1.5, -d * 0.2]}>
        <cylinderGeometry args={[0.06, 0.06, 2.4, 5]} />
        <primitive object={MAT.metal} attach="material" />
      </mesh>
      <Blink color="#ff304f" position={[w * 0.3, h * 0.72 + 2.8, -d * 0.2]} speed={1.1} scale={0.14} />
      <SignPanel def={def} width={Math.min(3.2, w * 0.5)} y={3.1} z={d / 2 + 0.06} />
      <NeonBar color={neon} position={[0, 0.4, d / 2 + 0.08]} size={[w * 0.8, 0.05, 0.05]} />
    </group>
  )
}

function Stadium({ def, tier }: ModelProps) {
  const w = def.footprint[0] * CELL - 0.4
  const d = def.footprint[1] * CELL - 0.4
  const neon = def.colors.neon
  return (
    <group>
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[w, 0.16, d]} />
        <primitive object={MAT.dark} attach="material" />
      </mesh>
      <group scale={[1, 1, 0.74]}>
        <mesh position={[0, 0.3, 0]} receiveShadow>
          <cylinderGeometry args={[w * 0.4, w * 0.4, 0.3, 28]} />
          <primitive object={MAT.greenDark} attach="material" />
        </mesh>
        <mesh position={[0, 0.55, 0]}>
          <cylinderGeometry args={[w * 0.27, w * 0.27, 0.06, 24]} />
          <primitive object={matBody('#226b3d', 0.95, 0.02, { emissive: '#2dffb3', emissiveIntensity: 0.08 })} attach="material" />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[0, 1.5 + i * 1.1, 0]}>
            <cylinderGeometry
              args={[w * (0.4 - i * 0.06), w * (0.42 - i * 0.06), 1.1, 28, 1, true]}
            />
            <primitive object={matBody(i % 2 ? '#1d2a3d' : '#23354d', 0.7, 0.4)} attach="material" />
          </mesh>
        ))}
        <mesh position={[0, 4.7, 0]}>
          <torusGeometry args={[w * 0.39, 0.07, 6, 40]} />
          <primitive object={matNeon(neon)} attach="material" />
        </mesh>
      </group>
      {[
        [-w * 0.46, -d * 0.36],
        [w * 0.46, -d * 0.36],
        [-w * 0.46, d * 0.36],
        [w * 0.46, d * 0.36],
      ].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 4, 0]}>
            <cylinderGeometry args={[0.09, 0.13, 8, 6]} />
            <primitive object={MAT.metal} attach="material" />
          </mesh>
          <mesh position={[0, 8.2, 0]} rotation={[0, 0, Math.PI / 4]}>
            <boxGeometry args={[1.6, 0.25, 0.7]} />
            <primitive object={matNeon('#ffe2a8')} attach="material" />
          </mesh>
          <Blink color="#ff8a3d" position={[0, 8.6, 0]} scale={0.16} speed={1.5} />
        </group>
      ))}
      <BillboardPanel
        index={5}
        width={Math.min(5.6, w * 0.44)}
        position={[0, 7, -d * 0.48]}
        rotation={[0, Math.PI, 0]}
      />
      <SignPanel def={def} width={Math.min(4.6, w * 0.4)} y={3.2} z={d * 0.37} />
    </group>
  )
}

function Culture({ def, tier, seed }: ModelProps) {
  const w = def.footprint[0] * CELL - 0.6
  const d = def.footprint[1] * CELL - 0.6
  const h = def.height * (1 + (tier - 1) * 0.2)
  const neon = def.colors.neon
  return (
    <group>
      <Base w={w} d={d} color={neon} />
      <mesh position={[0, 0.35, 0]} receiveShadow>
        <cylinderGeometry args={[w * 0.46, w * 0.48, 0.7, 24]} />
        <primitive object={MAT.dark} attach="material" />
      </mesh>
      <mesh position={[0, 0.75, 0]}>
        <torusGeometry args={[w * 0.4, 0.05, 6, 36]} />
        <primitive object={matNeon(neon)} attach="material" />
      </mesh>
      <mesh position={[0, 0.75, 0]} scale={[1, 0.7, 1]}>
        <sphereGeometry args={[w * 0.32, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <primitive object={matGlass(def.colors.glass, 0.52)} attach="material" />
      </mesh>
      <mesh position={[0, 3.2, 0]} scale={[1, 0.55, 1]}>
        <sphereGeometry args={[w * 0.22, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <primitive object={matGlass('#ffb8f0', 0.45)} attach="material" />
      </mesh>
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const angle = (i / 6) * Math.PI * 2
        return (
          <group key={i} rotation={[0, angle, 0]}>
            <mesh position={[0, 2.1, w * 0.36]} rotation={[0.45, 0, 0]} castShadow>
              <boxGeometry args={[w * 0.24, 0.18, w * 0.34]} />
              <primitive object={matBody(def.colors.body, 0.4, 0.6)} attach="material" />
            </mesh>
            <mesh position={[0, 2.35, w * 0.52]} rotation={[0.45, 0, 0]}>
              <boxGeometry args={[w * 0.2, 0.05, w * 0.06]} />
              <primitive object={matNeon(i % 2 ? '#ff5fd2' : neon)} attach="material" />
            </mesh>
          </group>
        )
      })}
      <SpinRing color={neon} radius={w * 0.3} y={h + 1.4} speed={0.25} tube={0.04} />
      {[0, 1, 2, 3].map((i) => (
        <Blink key={i} color={i % 2 ? '#ffd24d' : neon} position={[-w * 0.32 + i * w * 0.21, 1.4, d * 0.4]} scale={0.1} speed={1 + i * 0.3} />
      ))}
      <SignPanel def={def} width={Math.min(4.2, w * 0.5)} y={2.4} z={d * 0.44 + 0.2} />
    </group>
  )
}

function Gaming({ def, tier, seed }: ModelProps) {
  const w = def.footprint[0] * CELL - 0.6
  const d = def.footprint[1] * CELL - 0.6
  const h = def.height * (1 + (tier - 1) * 0.2)
  const neon = def.colors.neon
  return (
    <group>
      <Base w={w} d={d} color={neon} />
      <FacadeBox def={def} w={w * 0.9} h={h * 0.8} d={d * 0.84} y={0.32} seed={seed} />
      <mesh position={[0, h * 0.4, d * 0.42 + 0.08]}>
        <boxGeometry args={[w * 0.62, h * 0.12, 0.06]} />
        <primitive object={matNeon('#ff3d9a')} attach="material" />
      </mesh>
      <mesh position={[0, h * 0.55, d * 0.42 + 0.08]}>
        <boxGeometry args={[w * 0.5, h * 0.08, 0.06]} />
        <primitive object={matNeon('#22e3ff')} attach="material" />
      </mesh>
      <BillboardPanel
        index={7}
        width={Math.min(4.4, w * 0.58)}
        position={[0, h * 0.82 + 1.8, d / 2 + 0.05]}
      />
      <SignPanel def={def} width={Math.min(3.6, w * 0.5)} y={3.4} z={d / 2 + 0.08} />
      <mesh position={[0, h * 0.8 + 0.4, 0]}>
        <boxGeometry args={[w * 0.92, 0.2, d * 0.86]} />
        <primitive object={MAT.roof} attach="material" />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <Blink key={i} color={i % 2 ? '#ff3d9a' : '#22e3ff'} position={[-w * 0.3 + i * w * 0.2, h * 0.8 + 1.2, -d * 0.2]} speed={2 + i} scale={0.12} />
      ))}
    </group>
  )
}

interface ModelProps {
  def: BuildingDef
  tier: number
  seed: number
}

function GrassPatch({ def, seed }: ModelProps) {
  const w = def.footprint[0] * CELL - 0.3
  const d = def.footprint[1] * CELL - 0.3
  const tufts = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => {
        const r = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453
        const f = r - Math.floor(r)
        const r2 = Math.sin(seed * 3.7 + i * 41.3) * 12543.2
        const f2 = r2 - Math.floor(r2)
        return { x: (f - 0.5) * (w - 0.7), z: (f2 - 0.5) * (d - 0.7), s: 0.7 + f2 * 0.7 }
      }),
    [seed, w, d],
  )
  return (
    <group>
      <mesh position={[0, 0.07, 0]} receiveShadow>
        <boxGeometry args={[w, 0.14, d]} />
        <primitive object={MAT.green} attach="material" />
      </mesh>
      <mesh position={[0, 0.145, 0]} receiveShadow>
        <boxGeometry args={[w * 0.82, 0.03, d * 0.82]} />
        <primitive object={matBody('#2c8a56', 0.95, 0.02)} attach="material" />
      </mesh>
      {tufts.map((t, i) => (
        <mesh key={i} position={[t.x, 0.24, t.z]} scale={[t.s, t.s, t.s]}>
          <coneGeometry args={[0.09, 0.22, 5]} />
          <primitive object={matBody(i % 2 ? '#37b06a' : '#2c8a56', 0.95, 0.02)} attach="material" />
        </mesh>
      ))}
    </group>
  )
}

function StreetTree({ def, tier }: ModelProps) {
  return (
    <group>
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <cylinderGeometry args={[0.85, 1.05, 0.2, 10]} />
        <primitive object={matBody('#3a2d20', 0.95, 0.03)} attach="material" />
      </mesh>
      <Tree position={[0, 0.18, 0]} scale={1.25} color={def.id === 'palmtree' ? '#35b57f' : '#2fae74'} neon={tier > 1} />
      <mesh position={[0, 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.02, 1.12, 20]} />
        <primitive object={matNeon('#7dffb0')} attach="material" />
      </mesh>
    </group>
  )
}

function PalmTree({ tier }: { tier: number }) {
  const fronds = [0, 1, 2, 3, 4, 5]
  return (
    <group>
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <cylinderGeometry args={[0.8, 1.0, 0.16, 10]} />
        <primitive object={matBody('#4a3826', 0.95, 0.03)} attach="material" />
      </mesh>
      {/* gently leaning segmented trunk */}
      <group position={[0, 0.16, 0]} rotation={[0, 0, 0.14]}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[0, 0.75 + i * 1.35, 0]} castShadow>
            <cylinderGeometry args={[0.15 - i * 0.018, 0.17 - i * 0.018, 1.45, 7]} />
            <primitive object={MAT.trunk} attach="material" />
          </mesh>
        ))}
        {/* drooping fronds */}
        {fronds.map((i) => (
          <group key={i} position={[0, 5.75, 0]} rotation={[0, (i * Math.PI) / 3, 0]}>
            <mesh position={[0.85, -0.18, 0]} rotation={[0, 0, -0.38]} scale={[0.95, 0.07, 0.2]} castShadow>
              <sphereGeometry args={[1, 10, 6]} />
              <primitive object={matBody('#2ea36b', 0.9, 0.02)} attach="material" />
            </mesh>
          </group>
        ))}
        {[-0.12, 0.1, 0].map((x, i) => (
          <mesh key={i} position={[x, 5.55, (i - 1) * 0.12]} castShadow>
            <sphereGeometry args={[0.13, 8, 6]} />
            <primitive object={matBody('#6b4a2a', 0.85, 0.05)} attach="material" />
          </mesh>
        ))}
      </group>
      {tier > 1 && (
        <mesh position={[0, 0.17, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.95, 1.02, 20]} />
          <primitive object={matNeon('#2dffb3')} attach="material" />
        </mesh>
      )}
    </group>
  )
}

function FlowerBed({ def, seed }: ModelProps) {
  const w = def.footprint[0] * CELL - 0.5
  const d = def.footprint[1] * CELL - 0.5
  const flowers = useMemo(() => {
    const palette = ['#ff5fa8', '#ffd24d', '#ff8a3d', '#f2f2f2', '#b07dff']
    return Array.from({ length: 20 }, (_, i) => {
      const r = Math.sin(seed * 9.31 + i * 55.7) * 24634.6
      const f = r - Math.floor(r)
      const r2 = Math.cos(seed * 5.1 + i * 31.9) * 9876.5
      const f2 = r2 - Math.floor(r2)
      return { x: (f - 0.5) * (w - 0.8), z: (f2 - 0.5) * (d - 0.8), c: palette[i % palette.length] }
    })
  }, [seed, w, d])
  return (
    <group>
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, 0.44, d]} />
        <primitive object={matBody('#5a4030', 0.85, 0.08)} attach="material" />
      </mesh>
      <mesh position={[0, 0.45, 0]}>
        <boxGeometry args={[w * 0.92, 0.08, d * 0.92]} />
        <primitive object={matBody('#241a12', 1, 0.02)} attach="material" />
      </mesh>
      {flowers.map((f, i) => (
        <group key={i} position={[f.x, 0.49, f.z]}>
          <mesh position={[0, 0.09, 0]}>
            <icosahedronGeometry args={[0.13, 0]} />
            <primitive object={matBody('#2c7a4a', 0.95, 0.02)} attach="material" />
          </mesh>
          <mesh position={[0, 0.24, 0]} castShadow>
            <sphereGeometry args={[0.085, 8, 6]} />
            <primitive object={matBody(f.c, 0.55, 0.05)} attach="material" />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function TrafficSignal() {
  const mats = useMemo(
    () => ({
      red: new THREE.MeshBasicMaterial({ color: '#ff3b30', toneMapped: false }),
      amber: new THREE.MeshBasicMaterial({ color: '#7a5210', toneMapped: false }),
      green: new THREE.MeshBasicMaterial({ color: '#123d24', toneMapped: false }),
    }),
    [],
  )
  useFrame((state) => {
    const t = state.clock.elapsedTime % 9
    const phase = t < 4 ? 'green' : t < 5.2 ? 'amber' : 'red'
    mats.green.color.set(phase === 'green' ? '#2dff7a' : '#123d24')
    mats.amber.color.set(phase === 'amber' ? '#ffb84d' : '#7a5210')
    mats.red.color.set(phase === 'red' ? '#ff3b30' : '#4a1616')
  })
  return (
    <group>
      <mesh position={[0, 0.25, 0]} castShadow>
        <boxGeometry args={[0.7, 0.5, 0.7]} />
        <primitive object={MAT.metal} attach="material" />
      </mesh>
      <mesh position={[0, 2.05, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.12, 3.4, 8]} />
        <primitive object={MAT.metal} attach="material" />
      </mesh>
      <mesh position={[0, 3.85, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.07, 0.07, 1.5, 8]} />
        <primitive object={MAT.metal} attach="material" />
      </mesh>
      {/* signal head hanging over the road (+Z) */}
      <group position={[0, 3.35, 0.62]}>
        <mesh castShadow>
          <boxGeometry args={[0.52, 1.35, 0.42]} />
          <primitive object={matBody('#14181f', 0.5, 0.5)} attach="material" />
        </mesh>
        {[
          { y: 0.42, m: mats.red },
          { y: 0, m: mats.amber },
          { y: -0.42, m: mats.green },
        ].map((lamp, i) => (
          <group key={i} position={[0, lamp.y, 0.22]}>
            <mesh scale={[1, 1, 0.45]}>
              <sphereGeometry args={[0.15, 12, 10]} />
              <primitive object={lamp.m} attach="material" />
            </mesh>
            <mesh position={[0, -0.05, 0.1]} rotation={[0.5, 0, 0]}>
              <boxGeometry args={[0.34, 0.05, 0.22]} />
              <primitive object={matBody('#0c0f14', 0.6, 0.4)} attach="material" />
            </mesh>
          </group>
        ))}
        <mesh position={[0, 0.72, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 0.35, 6]} />
          <primitive object={MAT.metal} attach="material" />
        </mesh>
        <mesh position={[0, 0.62, 0.22]}>
          <sphereGeometry args={[0.045, 6, 6]} />
          <primitive object={matNeon('#38d9ff')} attach="material" />
        </mesh>
      </group>
    </group>
  )
}

function BuildingModelImpl({ def, tier, seed }: ModelProps) {
  switch (def.variant) {
    case 'apartment':
      return <Apartment def={def} tier={tier} seed={seed} />
    case 'tower':
    case 'luxury':
    case 'smart':
      return <Tower def={def} tier={tier} seed={seed} />
    case 'chai':
    case 'food':
    case 'market':
      return <Shop def={def} tier={tier} seed={seed} />
    case 'mall':
      return <Mall def={def} tier={tier} seed={seed} />
    case 'cinema':
      return <Cinema def={def} tier={tier} seed={seed} />
    case 'rooftop':
      return <Rooftop def={def} tier={tier} seed={seed} />
    case 'techpark':
      return <TechPark def={def} tier={tier} seed={seed} />
    case 'datacenter':
      return <DataCenter def={def} tier={tier} seed={seed} />
    case 'research':
      return <Research def={def} tier={tier} seed={seed} />
    case 'solar':
      return <Solar def={def} tier={tier} seed={seed} />
    case 'fusion':
      return <Fusion def={def} tier={tier} seed={seed} />
    case 'waterplant':
      return <WaterPlant def={def} tier={tier} seed={seed} />
    case 'manufacturing':
      return <Manufacturing def={def} tier={tier} seed={seed} />
    case 'metro':
      return <MetroStation def={def} tier={tier} seed={seed} />
    case 'ev':
      return <EVHub def={def} tier={tier} seed={seed} />
    case 'hospital':
      return <Hospital def={def} tier={tier} seed={seed} />
    case 'school':
      return <School def={def} tier={tier} seed={seed} />
    case 'park':
      return <Park def={def} tier={tier} seed={seed} />
    case 'police':
      return <Police def={def} tier={tier} seed={seed} />
    case 'stadium':
      return <Stadium def={def} tier={tier} seed={seed} />
    case 'culture':
      return <Culture def={def} tier={tier} seed={seed} />
    case 'gaming':
      return <Gaming def={def} tier={tier} seed={seed} />
    case 'grass':
      return <GrassPatch def={def} tier={tier} seed={seed} />
    case 'tree':
      return <StreetTree def={def} tier={tier} seed={seed} />
    case 'palm':
      return <PalmTree tier={tier} />
    case 'flowerbed':
      return <FlowerBed def={def} tier={tier} seed={seed} />
    case 'trafficlight':
      return <TrafficSignal />
    default:
      return null
  }
}

export const BuildingModel = memo(BuildingModelImpl)
