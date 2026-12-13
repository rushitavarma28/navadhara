import * as THREE from 'three'
import type { BuildingDef } from '../game/types'
import { getFacadeTexture, getSignTexture, getBillboardTexture } from './textures'

const standardCache = new Map<string, THREE.MeshStandardMaterial>()
const basicCache = new Map<string, THREE.MeshBasicMaterial>()
export const facadeMaterials = new Set<THREE.MeshStandardMaterial>()
export const signMaterials = new Set<THREE.MeshBasicMaterial>()

function key(...parts: (string | number)[]) {
  return parts.join('|')
}

export function matBody(
  color: string,
  roughness = 0.58,
  metalness = 0.42,
  opts: { emissive?: string; emissiveIntensity?: number; opacity?: number } = {},
) {
  const k = key('body', color, roughness, metalness, opts.emissive ?? '', opts.emissiveIntensity ?? '', opts.opacity ?? 1)
  const c = standardCache.get(k)
  if (c) return c
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive: opts.emissive ?? '#000000',
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.opacity !== undefined && opts.opacity < 1,
    opacity: opts.opacity ?? 1,
  })
  standardCache.set(k, m)
  return m
}

export function matGlass(color: string, opacity = 0.85) {
  const k = key('glass', color, opacity)
  const c = standardCache.get(k)
  if (c) return c
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.12,
    metalness: 0.72,
    transparent: opacity < 1,
    opacity,
    envMapIntensity: 1.3,
  })
  standardCache.set(k, m)
  return m
}

export function matNeon(color: string) {
  const k = key('neon', color)
  const c = basicCache.get(k)
  if (c) return c
  const m = new THREE.MeshBasicMaterial({ color, toneMapped: false })
  basicCache.set(k, m)
  return m
}

export function matGlowTransparent(color: string, opacity = 0.3) {
  const k = key('glow', color, opacity)
  const c = basicCache.get(k)
  if (c) return c
  const m = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    toneMapped: false,
    depthWrite: false,
  })
  basicCache.set(k, m)
  return m
}

export const MAT = {
  roof: matBody('#1a2332', 0.86, 0.15),
  roofLight: matBody('#33455c', 0.8, 0.2),
  dark: matBody('#10141d', 0.7, 0.5),
  metal: matBody('#5a6c82', 0.35, 0.8),
  white: matBody('#dfe8ef', 0.6, 0.2),
  green: matBody('#1f6b45', 0.9, 0.05),
  greenDark: matBody('#0f3e2b', 0.95, 0.02),
  trunk: matBody('#3a2a1f', 0.95, 0.03),
  solar: matBody('#0c1b33', 0.22, 0.72, { emissive: '#123a6b', emissiveIntensity: 0.35 }),
  warm: matBody('#7a4e26', 0.7, 0.1),
}

export function getFacadeMaterial(def: BuildingDef) {
  const k = key('facade', def.id)
  const c = standardCache.get(k)
  if (c) {
    facadeMaterials.add(c)
    return c
  }
  const texture = getFacadeTexture(def)
  const glassy = ['tower', 'luxury', 'smart', 'mall', 'cinema', 'techpark', 'research', 'gaming'].includes(
    def.variant,
  )
  const m = new THREE.MeshStandardMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0.18,
    roughness: glassy ? 0.2 : 0.62,
    metalness: glassy ? 0.58 : 0.25,
    envMapIntensity: glassy ? 1.5 : 0.7,
  })
  standardCache.set(k, m)
  facadeMaterials.add(m)
  return m
}

export function getSignMaterial(def: BuildingDef, vertical = false) {
  const k = key('signmat', def.id, vertical ? 'v' : 'h')
  const c = basicCache.get(k)
  if (c) {
    signMaterials.add(c)
    return c
  }
  const map = getSignTexture(def, { vertical })
  const m = new THREE.MeshBasicMaterial({ map, toneMapped: false, transparent: true, side: THREE.DoubleSide })
  basicCache.set(k, m)
  signMaterials.add(m)
  return m
}

export function getBillboardMaterial(index: number) {
  const k = key('billboardmat', index)
  const c = basicCache.get(k)
  if (c) return c
  const map = getBillboardTexture(index)
  const m = new THREE.MeshBasicMaterial({ map, toneMapped: false })
  basicCache.set(k, m)
  return m
}

export function matConcrete(color: string, rough = 0.75) {
  return matBody(color, rough, 0.2)
}

export function updateCityLighting(night: number) {
  // Building lights follow the sun: fully off once the sun has risen,
  // switching back on as the sun sets (ramping through sunset, full once dark).
  const on = Math.max(0, Math.min(1, (night - 0.35) / 0.45))
  const facadeIntensity = 0.02 + on * 1.3
  facadeMaterials.forEach((m) => {
    m.emissiveIntensity = facadeIntensity
    // Slightly darker diffuse by day so panes read as unlit glass, not lamps.
    m.color.setScalar(0.74 + on * 0.26)
  })
  signMaterials.forEach((m) => {
    m.color.setScalar(0.55 + on * 0.45)
  })
}

export function disposeMaterialCaches() {
  standardCache.forEach((m) => m.dispose())
  basicCache.forEach((m) => m.dispose())
  standardCache.clear()
  basicCache.clear()
  facadeMaterials.clear()
  signMaterials.clear()
}
