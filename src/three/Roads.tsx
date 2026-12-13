import { useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { PlacedBuilding } from '../game/types'
import { CELL, GRID } from '../game/constants'
import { getAsphaltTexture } from './textures'

function cellCenter(x: number, z: number) {
  return {
    x: (x - GRID / 2 + 0.5) * CELL,
    z: (z - GRID / 2 + 0.5) * CELL,
  }
}

function addPlane(
  positions: THREE.BufferGeometry[],
  x: number,
  z: number,
  w: number,
  d: number,
  y: number,
) {
  const g = new THREE.PlaneGeometry(w, d)
  g.rotateX(-Math.PI / 2)
  g.translate(x, y, z)
  positions.push(g)
}

const asphaltMaterial = new THREE.MeshStandardMaterial({
  map: getAsphaltTexture(),
  color: '#8ea3b8',
  roughness: 0.3,
  metalness: 0.55,
  envMapIntensity: 1.4,
})

const curbMaterial = new THREE.MeshBasicMaterial({
  color: '#3ce9ff',
  transparent: true,
  opacity: 0.7,
  toneMapped: false,
  depthWrite: false,
})

const dashMaterial = new THREE.MeshBasicMaterial({
  color: '#ffc46b',
  transparent: true,
  opacity: 0.55,
  toneMapped: false,
  depthWrite: false,
})

const pavementMaterial = new THREE.MeshStandardMaterial({
  color: '#7286a0',
  roughness: 0.85,
  metalness: 0.15,
  emissive: '#16283e',
  emissiveIntensity: 0.55,
  envMapIntensity: 0.6,
})

export function Roads({ buildings }: { buildings: PlacedBuilding[] }) {
  const { asphalt, curbs, dashes, pavement } = useMemo(() => {
    const roadMap = new Map<string, PlacedBuilding>()
    for (const b of buildings) if (b.typeId === 'road') roadMap.set(`${b.x},${b.z}`, b)
    const asphaltGeos: THREE.BufferGeometry[] = []
    const curbGeos: THREE.BufferGeometry[] = []
    const dashGeos: THREE.BufferGeometry[] = []
    const pavementGeos: THREE.BufferGeometry[] = []
    const has = (x: number, z: number) => roadMap.has(`${x},${z}`)

    for (const road of roadMap.values()) {
      const c = cellCenter(road.x, road.z)
      addPlane(asphaltGeos, c.x, c.z, CELL, CELL, 0.03)
      const n = has(road.x, road.z - 1)
      const s = has(road.x, road.z + 1)
      const e = has(road.x + 1, road.z)
      const w = has(road.x - 1, road.z)

      // luminous curbs on edges that face blocks
      if (!n) addPlane(curbGeos, c.x, c.z - CELL / 2 + 0.07, CELL, 0.1, 0.055)
      if (!s) addPlane(curbGeos, c.x, c.z + CELL / 2 - 0.07, CELL, 0.1, 0.055)
      if (!e) addPlane(curbGeos, c.x + CELL / 2 - 0.07, c.z, 0.1, CELL, 0.055)
      if (!w) addPlane(curbGeos, c.x - CELL / 2 + 0.07, c.z, 0.1, CELL, 0.055)

      // raised sidewalks along block-facing edges — citizens walk here, not on the asphalt
      const SW = 1.15 // sidewalk width
      if (!n) addPlane(pavementGeos, c.x, c.z - CELL / 2 + SW / 2, CELL, SW, 0.065)
      if (!s) addPlane(pavementGeos, c.x, c.z + CELL / 2 - SW / 2, CELL, SW, 0.065)
      if (!e) addPlane(pavementGeos, c.x + CELL / 2 - SW / 2, c.z, SW, CELL, 0.068)
      if (!w) addPlane(pavementGeos, c.x - CELL / 2 + SW / 2, c.z, SW, CELL, 0.068)

      // dashed centre lines toward connected neighbours
      const dash = CELL * 0.17
      if (n) {
        addPlane(dashGeos, c.x, c.z - CELL * 0.16, 0.13, dash, 0.05)
        addPlane(dashGeos, c.x, c.z - CELL * 0.38, 0.13, dash, 0.05)
      }
      if (s) {
        addPlane(dashGeos, c.x, c.z + CELL * 0.16, 0.13, dash, 0.05)
        addPlane(dashGeos, c.x, c.z + CELL * 0.38, 0.13, dash, 0.05)
      }
      if (e) {
        addPlane(dashGeos, c.x + CELL * 0.16, c.z, dash, 0.13, 0.05)
        addPlane(dashGeos, c.x + CELL * 0.38, c.z, dash, 0.13, 0.05)
      }
      if (w) {
        addPlane(dashGeos, c.x - CELL * 0.16, c.z, dash, 0.13, 0.05)
        addPlane(dashGeos, c.x - CELL * 0.38, c.z, dash, 0.13, 0.05)
      }

      // intersection glow
      const connections = [n, s, e, w].filter(Boolean).length
      if (connections >= 3) {
        const g = new THREE.CircleGeometry(0.5, 12)
        g.rotateX(-Math.PI / 2)
        g.translate(c.x, 0.06, c.z)
        curbGeos.push(g)
      }
    }

    return {
      asphalt: asphaltGeos.length ? mergeGeometries(asphaltGeos) : null,
      curbs: curbGeos.length ? mergeGeometries(curbGeos) : null,
      dashes: dashGeos.length ? mergeGeometries(dashGeos) : null,
      pavement: pavementGeos.length ? mergeGeometries(pavementGeos) : null,
    }
  }, [buildings])

  return (
    <group>
      {asphalt && <mesh geometry={asphalt} material={asphaltMaterial} receiveShadow />}
      {pavement && <mesh geometry={pavement} material={pavementMaterial} receiveShadow />}
      {curbs && <mesh geometry={curbs} material={curbMaterial} />}
      {dashes && <mesh geometry={dashes} material={dashMaterial} />}
    </group>
  )
}

export { asphaltMaterial }
