import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { useGame } from '../game/store'
import { Avatar } from './Avatar'
import { getEnvironmentTexture, getRadialGlowTexture } from './textures'
import { matNeon } from './materials'

function Studio() {
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    scene.environment = getEnvironmentTexture()
    scene.environmentIntensity = 0.8
    scene.fog = new THREE.FogExp2('#060912', 0.045)
    return () => {
      scene.environment = null
      scene.fog = null
    }
  }, [scene])

  const rings = useRef<THREE.Group>(null)
  useFrame((state) => {
    if (!rings.current) return
    rings.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.18) * 0.08
    const beat = 1 + Math.sin(state.clock.elapsedTime * 1.5) * 0.03
    rings.current.scale.setScalar(beat)
  })

  return (
    <group>
      <mesh position={[0, -0.26, 0]} receiveShadow>
        <cylinderGeometry args={[2.5, 2.7, 0.32, 48]} />
        <meshStandardMaterial color="#0a1320" roughness={0.32} metalness={0.75} />
      </mesh>
      <mesh position={[0, -0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.3, 48]} />
        <meshStandardMaterial color="#0e1a2b" roughness={0.45} metalness={0.6} />
      </mesh>
      <mesh position={[0, -0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.16, 2.39, 64]} />
        <primitive object={matNeon('#22e3ff')} attach="material" />
      </mesh>
      <mesh position={[0, -0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.3, 1.33, 64]} />
        <primitive object={matNeon('#8b5cff')} attach="material" />
      </mesh>
      <group ref={rings} position={[0, 1.05, -2.05]}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation={[0, 0, i * 0.7]}>
            <torusGeometry args={[2.4 + i * 0.32, 0.012, 4, 80]} />
            <primitive object={matNeon(['#22e3ff', '#ff3d9a', '#8b5cff'][i])} attach="material" />
          </mesh>
        ))}
      </group>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[7, 7]} />
        <meshBasicMaterial
          map={getRadialGlowTexture('#22e3ff')}
          transparent
          opacity={0.22}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      {/* backdrop columns */}
      {[-3.6, 3.6].map((x) => (
        <group key={x} position={[x, 1.5, -1.9]}>
          <mesh>
            <boxGeometry args={[0.16, 4.2, 0.16]} />
            <meshStandardMaterial color="#1b2a3d" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[0, 2.2, 0]}>
            <boxGeometry args={[0.2, 0.05, 0.05]} />
            <primitive object={matNeon('#22e3ff')} attach="material" />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 1.4, -2.4]}>
        <planeGeometry args={[7.4, 3.2]} />
        <meshStandardMaterial
          color="#0a1524"
          roughness={0.2}
          metalness={0.4}
          emissive="#0c2e45"
          emissiveIntensity={0.5}
        />
      </mesh>
    </group>
  )
}

export function AvatarStudio() {
  const avatar = useGame((s) => s.avatar)
  return (
    <>
      <color attach="background" args={['#050912']} />
      <fogExp2 attach="fog" args={['#050912', 0.045]} />
      <Studio />
      <ambientLight intensity={0.65} />
      <hemisphereLight intensity={0.5} color="#b8dcff" groundColor="#141a24" />
      <directionalLight position={[4, 7, 5]} intensity={1.5} color="#ffe9cf" castShadow shadow-mapSize={[1024, 1024]} />
      <pointLight position={[-3, 2.4, 2]} intensity={30} distance={14} color="#22e3ff" decay={1.6} />
      <pointLight position={[3, 1.8, -2]} intensity={24} distance={14} color="#ff3d9a" decay={1.6} />
      <spotLight position={[0, 6.5, 2.6]} angle={0.5} penumbra={0.7} intensity={45} color="#ffffff" castShadow />
      <group position={[0, 0.06, 0]}>
        <Avatar config={avatar} showGlow={false} />
      </group>
      <OrbitControls
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        minDistance={2.4}
        maxDistance={6.5}
        minPolarAngle={0.6}
        maxPolarAngle={1.62}
        target={[0, 1.02, 0]}
      />
    </>
  )
}
