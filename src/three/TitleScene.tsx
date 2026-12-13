import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { BUILDINGS } from '../game/catalog'
import { Avatar } from './Avatar'
import { BuildingModel } from './BuildingModels'
import { useGame } from '../game/store'
import { getEnvironmentTexture } from './textures'
import { matNeon } from './materials'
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

export function TitleScene() {
  return (
    <>
      <color attach="background" args={['#050912']} />
      <fogExp2 attach="fog" args={['#050912', 0.011]} />
      <Env />
      <ambientLight intensity={0.4} />
      <hemisphereLight intensity={0.55} color="#9fd8ff" groundColor="#1a2030" />
      <directionalLight position={[26, 40, 20]} intensity={1.35} color="#ffe6c2" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-40} shadow-camera-right={40} shadow-camera-top={40} shadow-camera-bottom={-40} />
      <pointLight position={[-18, 16, 18]} intensity={90} distance={60} decay={1.6} color="#22e3ff" />
      <pointLight position={[20, 12, -14]} intensity={70} distance={60} decay={1.6} color="#ff3d9a" />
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
