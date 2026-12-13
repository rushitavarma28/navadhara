import * as THREE from 'three'
import type { BuildingDef } from '../game/types'

const HI_FONT = '"Mukta", "Noto Sans Devanagari", "Devanagari Sangam MN", sans-serif'
const EN_FONT = '"Rajdhani", "Mukta", sans-serif'

let fontEpoch = 0
export function bumpFontEpoch() {
  fontEpoch++
}

export function getFontEpoch() {
  return fontEpoch
}

export function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

function tex(canvas: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function shade(hex: string, amount: number) {
  const c = new THREE.Color(hex)
  const hsl = { h: 0, s: 0, l: 0 }
  c.getHSL(hsl)
  c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + amount)))
  return `#${c.getHexString()}`
}

function fitFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  startSize: number,
  family: string,
  weight = 700,
) {
  let size = startSize
  ctx.font = `${weight} ${size}px ${family}`
  while (ctx.measureText(text).width > maxWidth && size > 12) {
    size -= 2
    ctx.font = `${weight} ${size}px ${family}`
  }
  return size
}

export type FacadeStyle = 'glass' | 'punched' | 'tech' | 'shop' | 'industrial' | 'stadium'

function facadeStyleOf(def: BuildingDef): FacadeStyle {
  switch (def.variant) {
    case 'tower':
    case 'luxury':
    case 'smart':
    case 'mall':
    case 'cinema':
    case 'gaming':
      return 'glass'
    case 'techpark':
    case 'research':
    case 'datacenter':
    case 'fusion':
    case 'ev':
    case 'metro':
      return 'tech'
    case 'chai':
    case 'food':
    case 'market':
    case 'rooftop':
      return 'shop'
    case 'solar':
    case 'waterplant':
    case 'manufacturing':
      return 'industrial'
    case 'stadium':
      return 'stadium'
    default:
      return 'punched'
  }
}

const facadeCache = new Map<string, THREE.Texture>()

export function getFacadeTexture(def: BuildingDef): THREE.Texture {
  const key = `${def.id}-${fontEpoch > 0 ? 'f' : 'n'}`
  const cached = facadeCache.get(key)
  if (cached) return cached
  const c = makeCanvas(256, 256)
  const ctx = c.getContext('2d')!
  const style = facadeStyleOf(def)
  const body = def.colors.body
  const glass = def.colors.glass
  const neon = def.colors.neon

  // base panels
  const grad = ctx.createLinearGradient(0, 0, 0, 256)
  grad.addColorStop(0, shade(body, 0.03))
  grad.addColorStop(0.55, body)
  grad.addColorStop(1, shade(body, -0.05))
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 256)

  // subtle architectural grain
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.025})`
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 1, 1)
  }

  const warm = ['#ffd39a', '#ffc172', '#ffe6b8']
  const cool = ['#9fefff', '#7fd9ff', '#c4f6ff']
  const odd = ['#ff9ecb', '#b8ffdd', '#e6d5ff', '#ffcf7a']
  const litColor = (i: number) => {
    const r = Math.random()
    if (r < 0.46) return warm[Math.floor(Math.random() * warm.length)]
    if (r < 0.86) return cool[Math.floor(Math.random() * cool.length)]
    return odd[Math.floor(Math.random() * odd.length)]
  }

  if (style === 'glass') {
    const cols = 6
    const rows = 10
    const cw = 256 / cols
    const ch = 256 / rows
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const lit = Math.random() < 0.52
        const g = ctx.createLinearGradient(x * cw, y * ch, x * cw + cw, y * ch + ch)
        if (lit) {
          const lc = litColor(x + y)
          g.addColorStop(0, lc)
          g.addColorStop(1, shade(lc, -0.22))
        } else {
          g.addColorStop(0, shade(glass, -0.18))
          g.addColorStop(0.5, shade(glass, -0.34))
          g.addColorStop(1, shade(glass, -0.5))
        }
        ctx.fillStyle = g
        ctx.fillRect(x * cw + 2.2, y * ch + 3, cw - 4.4, ch - 5.4)
        ctx.fillStyle = lit ? `rgba(255,255,255,0.16)` : `rgba(160,240,255,0.08)`
        ctx.fillRect(x * cw + 4, y * ch + 4.5, cw - 8, 1.4)
      }
    }
    // mullions
    ctx.fillStyle = shade(body, -0.08)
    for (let x = 0; x <= cols; x++) ctx.fillRect(x * cw - 1.2, 0, 2.4, 256)
    for (let y = 0; y <= rows; y++) ctx.fillRect(0, y * ch - 1.2, 256, 2.4)
    // neon accent seams
    ctx.fillStyle = neon
    ctx.globalAlpha = 0.65
    ctx.fillRect(0, 0, 2.5, 256)
    ctx.globalAlpha = 1
  } else if (style === 'tech') {
    ctx.fillStyle = shade(body, -0.04)
    ctx.fillRect(0, 0, 256, 256)
    const rows = 14
    for (let y = 0; y < rows; y++) {
      const bandY = (y / rows) * 256
      if (y % 3 === 0) {
        ctx.fillStyle = neon
        ctx.globalAlpha = 0.28
        ctx.fillRect(0, bandY, 256, 1.3)
        ctx.globalAlpha = 1
      }
      for (let x = 0; x < 9; x++) {
        if (Math.random() < 0.5) {
          ctx.fillStyle = Math.random() < 0.4 ? neon : cool[0]
          ctx.globalAlpha = 0.5 + Math.random() * 0.45
          ctx.fillRect(6 + x * 27 + Math.random() * 3, bandY + 5, 17, 4.5)
          ctx.globalAlpha = 1
        }
      }
    }
    ctx.strokeStyle = neon
    ctx.globalAlpha = 0.55
    ctx.lineWidth = 1
    for (let x = 32; x < 256; x += 64) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, 256)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  } else if (style === 'industrial') {
    ctx.fillStyle = shade(body, -0.04)
    ctx.fillRect(0, 0, 256, 256)
    for (let y = 20; y < 256; y += 54) {
      const g = ctx.createLinearGradient(0, y, 0, y + 18)
      g.addColorStop(0, shade(glass, -0.25))
      g.addColorStop(1, shade(body, -0.12))
      ctx.fillStyle = g
      ctx.fillRect(8, y, 240, 18)
      ctx.fillStyle = 'rgba(150,220,255,0.22)'
      for (let x = 12; x < 244; x += 12) ctx.fillRect(x, y + 4, 6, 2)
      if (Math.random() < 0.5) {
        ctx.fillStyle = neon
        ctx.globalAlpha = 0.55
        ctx.fillRect(14, y - 3, 60 + Math.random() * 80, 1.4)
        ctx.globalAlpha = 1
      }
    }
  } else if (style === 'shop') {
    ctx.fillStyle = shade(body, 0.01)
    ctx.fillRect(0, 0, 256, 256)
    // upper apartments / windows
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 6; x++) {
        const lit = Math.random() < 0.5
        ctx.fillStyle = lit ? litColor(x) : shade(glass, -0.4)
        ctx.globalAlpha = lit ? 0.9 : 0.55
        ctx.fillRect(14 + x * 40, 12 + y * 28, 22, 15)
        ctx.globalAlpha = 1
      }
    }
    // glowing storefront
    const sg = ctx.createLinearGradient(0, 176, 0, 256)
    sg.addColorStop(0, '#ffdca8')
    sg.addColorStop(0.25, '#ffb45f')
    sg.addColorStop(1, '#8a4b1e')
    ctx.fillStyle = sg
    ctx.fillRect(6, 174, 244, 72)
    ctx.fillStyle = 'rgba(255,255,255,0.35)'
    ctx.fillRect(10, 180, 106, 24)
    ctx.fillStyle = 'rgba(30,12,4,0.75)'
    ctx.fillRect(130, 180, 108, 56)
    // awning stripes
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#ff5f5f' : '#ffe7c4'
      ctx.fillRect(4 + i * 31, 162, 31, 12)
    }
    ctx.fillStyle = neon
    ctx.globalAlpha = 0.9
    ctx.fillRect(0, 158, 256, 2.4)
    ctx.globalAlpha = 1
  } else if (style === 'stadium') {
    ctx.fillStyle = shade(body, -0.08)
    ctx.fillRect(0, 0, 256, 256)
    ctx.fillStyle = shade(glass, -0.3)
    for (let y = 0; y < 10; y++) ctx.fillRect(0, y * 26, 256, 16)
    ctx.fillStyle = neon
    ctx.globalAlpha = 0.5
    for (let y = 0; y < 10; y++) ctx.fillRect(0, y * 26 + 2, 256, 1.4)
    ctx.globalAlpha = 1
  } else {
    // punched concrete residential / civic
    const cols = 7
    const rows = 9
    const cw = 256 / cols
    const ch = 256 / rows
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const lit = Math.random() < 0.38
        const px = x * cw + 6
        const py = y * ch + 7
        ctx.fillStyle = shade(body, -0.12)
        ctx.fillRect(px - 2, py - 2, cw - 8, ch - 10)
        if (lit) {
          const wg = ctx.createLinearGradient(px, py, px, py + ch - 14)
          const lc = litColor(x + y)
          wg.addColorStop(0, lc)
          wg.addColorStop(1, shade(lc, -0.28))
          ctx.fillStyle = wg
        } else {
          ctx.fillStyle = shade(glass, -0.48)
        }
        ctx.fillRect(px, py, cw - 12, ch - 14)
        // balcony rail
        ctx.fillStyle = 'rgba(220,240,255,0.16)'
        ctx.fillRect(px - 1, py + ch - 13, cw - 10, 1.3)
      }
    }
    for (let y = 0; y <= rows; y++) {
      ctx.fillStyle = `rgba(0,0,0,0.24)`
      ctx.fillRect(0, y * ch - 1, 256, 2)
    }
    ctx.fillStyle = neon
    ctx.globalAlpha = 0.35
    ctx.fillRect(0, 0, 1.5, 256)
    ctx.globalAlpha = 1
  }

  // occasional neon crown line at top
  if (Math.random() < 0.55) {
    ctx.fillStyle = def.colors.accent
    ctx.globalAlpha = 0.8
    ctx.fillRect(0, 2, 256, 2)
    ctx.globalAlpha = 1
  }

  const t = tex(c)
  t.wrapS = THREE.RepeatWrapping
  t.wrapT = THREE.RepeatWrapping
  facadeCache.set(key, t)
  return t
}

/* ─────────────────────────────── signage ─────────────────────────────────── */

interface SignOptions {
  text: string
  sub?: string
  bg: string
  neon: string
  accent?: string
  vertical?: boolean
  width?: number
  height?: number
}

const signCache = new Map<string, THREE.Texture>()

export function getSignTexture(def: BuildingDef, opts?: Partial<SignOptions>): THREE.Texture {
  const vertical = !!opts?.vertical
  const key = `sign-${def.id}-${vertical ? 'v' : 'h'}-${fontEpoch}`
  const cached = signCache.get(key)
  if (cached) return cached
  const w = vertical ? 256 : 1024
  const h = vertical ? 1024 : 256
  const c = makeCanvas(w, h)
  const ctx = c.getContext('2d')!
  const bg = opts?.bg ?? '#070d1a'
  const neon = opts?.neon ?? def.colors.neon

  const g = ctx.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, shade(bg, 0.03))
  g.addColorStop(0.55, bg)
  g.addColorStop(1, shade(neon, -0.55))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)

  // neon frame
  ctx.strokeStyle = neon
  ctx.lineWidth = vertical ? 8 : 5
  ctx.shadowColor = neon
  ctx.shadowBlur = 22
  roundedRect(ctx, 6, 6, w - 12, h - 12, vertical ? 16 : 12)
  ctx.stroke()
  ctx.shadowBlur = 0
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'
  ctx.lineWidth = 1.5
  roundedRect(ctx, 14, 14, w - 28, h - 28, vertical ? 12 : 8)
  ctx.stroke()

  if (!vertical) {
    ctx.save()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const main = def.hindi
    const size = fitFont(ctx, main, w * 0.86, h * 0.42, HI_FONT, 700)
    ctx.font = `700 ${size}px ${HI_FONT}`
    ctx.fillStyle = '#f6feff'
    ctx.shadowColor = neon
    ctx.shadowBlur = 18
    ctx.fillText(main, w / 2, h * 0.44)
    ctx.shadowBlur = 0
    if (def.signEn) {
      ctx.font = `600 ${Math.max(18, h * 0.095)}px ${EN_FONT}`
      ctx.fillStyle = neon
      ctx.letterSpacing = '6px'
      ctx.fillText(def.signEn.toUpperCase(), w / 2, h * 0.76)
    }
    ctx.fillStyle = neon
    ctx.globalAlpha = 0.6
    ctx.fillRect(w * 0.12, h * 0.87, w * 0.76, 2)
    ctx.globalAlpha = 1
    ctx.restore()
  } else {
    ctx.save()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const chars = [...def.hindi]
    const per = Math.min(6, chars.length)
    const size = Math.min(88, (h * 0.72) / per)
    ctx.font = `700 ${size}px ${HI_FONT}`
    ctx.fillStyle = '#f6feff'
    ctx.shadowColor = neon
    ctx.shadowBlur = 16
    chars.forEach((ch, i) => {
      ctx.fillText(ch, w / 2, h * 0.13 + i * size * 1.1)
    })
    ctx.shadowBlur = 0
    ctx.font = `600 22px ${EN_FONT}`
    ctx.fillStyle = neon
    ctx.save()
    ctx.translate(w * 0.82, h * 0.84)
    ctx.rotate(-Math.PI / 2)
    ctx.fillText(def.signEn.toUpperCase(), 0, 0)
    ctx.restore()
    ctx.restore()
  }

  const t = tex(c)
  signCache.set(key, t)
  return t
}

export function getFestivalSign(def: BuildingDef, text: string, neon: string): THREE.Texture {
  const key = `fest-${def.id}-${text}-${fontEpoch}`
  const cached = signCache.get(key)
  if (cached) return cached
  const w = 1024
  const h = 256
  const c = makeCanvas(w, h)
  const ctx = c.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, '#12061a')
  g.addColorStop(0.5, '#26102c')
  g.addColorStop(1, '#0a1a2c')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = neon
  ctx.lineWidth = 5
  ctx.shadowColor = neon
  ctx.shadowBlur = 24
  ctx.strokeRect(8, 8, w - 16, h - 16)
  ctx.shadowBlur = 0
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const size = fitFont(ctx, text, w * 0.88, 120, HI_FONT, 700)
  ctx.font = `700 ${size}px ${HI_FONT}`
  ctx.fillStyle = '#fff6e8'
  ctx.shadowColor = neon
  ctx.shadowBlur = 22
  ctx.fillText(text, w / 2, h * 0.46)
  ctx.shadowBlur = 0
  ctx.font = `600 26px ${EN_FONT}`
  ctx.fillStyle = neon
  ctx.letterSpacing = '8px'
  ctx.fillText('नवधारा · 2099', w / 2, h * 0.82)
  const t = tex(c)
  signCache.set(key, t)
  return t
}

export const AD_ADS = [
  { text: 'नई दुनिया', sub: 'THE NEW WORLD · EVERY DAY', neon: '#22e3ff' },
  { text: 'चाय घर', sub: 'CHAI · SINCE 2047', neon: '#ffb84d' },
  { text: 'आपका स्वागत है', sub: 'WELCOME TO NAVADHARA', neon: '#ff3d9a' },
  { text: 'भोजनालय', sub: 'ANNAPOORNA KITCHENS', neon: '#ff8a3d' },
  { text: 'टेक एक्सपो 2099', sub: 'THE FUTURE IS INDIGENOUS', neon: '#2dffb3' },
  { text: 'दीवाली की शुभकामनाएँ', sub: 'FESTIVAL OF LIGHTS', neon: '#ffb84d' },
  { text: 'नवधारा मॉल', sub: 'NINE LEVELS OF TOMORROW', neon: '#8b5cff' },
  { text: 'बाज़ार', sub: 'FRESH · LOCAL · NEON', neon: '#ff5fd2' },
]

const billboardCache = new Map<string, THREE.Texture>()

export function getBillboardTexture(index: number): THREE.Texture {
  const ad = AD_ADS[index % AD_ADS.length]
  const key = `bb-${index}-${fontEpoch}`
  const cached = billboardCache.get(key)
  if (cached) return cached
  const w = 1024
  const h = 512
  const c = makeCanvas(w, h)
  const ctx = c.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, '#060b18')
  g.addColorStop(0.45, '#0d1836')
  g.addColorStop(1, shade(ad.neon, -0.62))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  // decorative rings
  ctx.save()
  ctx.globalAlpha = 0.16
  ctx.strokeStyle = ad.neon
  ctx.lineWidth = 12
  for (let r = 120; r < 460; r += 70) {
    ctx.beginPath()
    ctx.arc(w * 0.83, h * 0.3, r, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
  // skyline
  ctx.fillStyle = 'rgba(0,0,0,0.42)'
  for (let i = 0; i < 14; i++) {
    const bw = 30 + Math.random() * 60
    const bh = 40 + Math.random() * 170
    ctx.fillRect(i * 76 + 10, h - bh - 22, bw, bh)
  }
  ctx.fillStyle = ad.neon
  ctx.globalAlpha = 0.2
  for (let i = 0; i < 14; i++) for (let j = 0; j < 4; j++) ctx.fillRect(i * 76 + 22, h - 70 - j * 30, 8, 4)
  ctx.globalAlpha = 1

  ctx.strokeStyle = ad.neon
  ctx.lineWidth = 6
  ctx.shadowColor = ad.neon
  ctx.shadowBlur = 26
  ctx.strokeRect(7, 7, w - 14, h - 14)
  ctx.shadowBlur = 0

  ctx.textAlign = 'left'
  const size = fitFont(ctx, ad.text, w * 0.72, 170, HI_FONT, 800)
  ctx.font = `800 ${size}px ${HI_FONT}`
  ctx.fillStyle = '#ffffff'
  ctx.shadowColor = ad.neon
  ctx.shadowBlur = 30
  ctx.fillText(ad.text, 52, h * 0.45)
  ctx.shadowBlur = 0
  ctx.font = `600 34px ${EN_FONT}`
  ctx.fillStyle = ad.neon
  ctx.letterSpacing = '4px'
  ctx.fillText(ad.sub, 56, h * 0.66)
  ctx.font = `500 24px ${EN_FONT}`
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.fillText('NAVADHARA · नवधारा · 2099', 56, h * 0.83)

  // scan lines
  ctx.globalAlpha = 0.09
  ctx.fillStyle = '#8ff7ff'
  for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 1)
  ctx.globalAlpha = 1

  const t = tex(c)
  billboardCache.set(key, t)
  return t
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/* ─────────────────────────────── ground / roads ─────────────────────────── */

let groundTexture: THREE.Texture | null = null
export function getGroundTexture() {
  if (groundTexture) return groundTexture
  const size = 512
  const c = makeCanvas(size, size)
  const ctx = c.getContext('2d')!
  // Default floor is lawn: layered greens so built-up blocks read clearly.
  ctx.fillStyle = '#1e4429'
  ctx.fillRect(0, 0, size, size)
  const g = ctx.createLinearGradient(0, 0, size, size)
  g.addColorStop(0, 'rgba(52,122,70,0.38)')
  g.addColorStop(0.5, 'rgba(30,74,44,0.18)')
  g.addColorStop(1, 'rgba(64,138,80,0.3)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  // mowing bands
  ctx.fillStyle = 'rgba(255,255,255,0.035)'
  ctx.fillRect(0, 0, size, size / 2)
  // speckle + blade strokes
  for (let i = 0; i < 5200; i++) {
    const x = Math.random() * size
    const y = Math.random() * size
    const light = Math.random() < 0.5
    ctx.fillStyle = light ? `rgba(170,235,180,${Math.random() * 0.07})` : `rgba(6,28,14,${Math.random() * 0.14})`
    ctx.fillRect(x, y, 1.4, 1.4)
  }
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * size
    const y = Math.random() * size
    ctx.strokeStyle = Math.random() < 0.5 ? 'rgba(150,230,165,0.12)' : 'rgba(10,40,20,0.16)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + (Math.random() - 0.5) * 2, y - 2 - Math.random() * 2.5)
    ctx.stroke()
  }
  // build-grid lines (faint so cells stay readable under buildings/roads)
  ctx.strokeStyle = 'rgba(235,255,240,0.13)'
  ctx.lineWidth = 2
  ctx.strokeRect(0, 0, size, size)
  ctx.strokeStyle = 'rgba(235,255,240,0.05)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(size / 2, 0)
  ctx.lineTo(size / 2, size)
  ctx.moveTo(0, size / 2)
  ctx.lineTo(size, size / 2)
  ctx.stroke()
  groundTexture = tex(c)
  groundTexture.wrapS = groundTexture.wrapT = THREE.RepeatWrapping
  groundTexture.repeat.set(30, 30)
  return groundTexture
}

let asphaltTexture: THREE.Texture | null = null
export function getAsphaltTexture() {
  if (asphaltTexture) return asphaltTexture
  const size = 256
  const c = makeCanvas(size, size)
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#0a0d14'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 2600; i++) {
    const light = Math.random() < 0.5
    ctx.fillStyle = light ? `rgba(150,190,220,${Math.random() * 0.06})` : `rgba(0,0,0,${Math.random() * 0.18})`
    ctx.fillRect(Math.random() * size, Math.random() * size, Math.random() * 2 + 0.4, Math.random() * 2 + 0.4)
  }
  // subtle lane texture / reflections
  const g = ctx.createLinearGradient(0, 0, size, size)
  g.addColorStop(0, 'rgba(30,80,120,0.09)')
  g.addColorStop(0.5, 'rgba(10,20,35,0)')
  g.addColorStop(1, 'rgba(90,40,120,0.08)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  asphaltTexture = tex(c)
  asphaltTexture.wrapS = asphaltTexture.wrapT = THREE.RepeatWrapping
  return asphaltTexture
}

let envTexture: THREE.Texture | null = null
export function getEnvironmentTexture() {
  if (envTexture) return envTexture
  const c = makeCanvas(1024, 512)
  const ctx = c.getContext('2d')!
  const g = ctx.createLinearGradient(0, 0, 0, 512)
  g.addColorStop(0, '#030714')
  g.addColorStop(0.35, '#081228')
  g.addColorStop(0.52, '#2a2350')
  g.addColorStop(0.58, '#7a3060')
  g.addColorStop(0.63, '#1c3b58')
  g.addColorStop(1, '#02040a')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 1024, 512)
  const glow = (x: number, y: number, r: number, color: string, alpha: number) => {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r)
    rg.addColorStop(0, color)
    rg.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.globalAlpha = alpha
    ctx.fillStyle = rg
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
    ctx.globalAlpha = 1
  }
  glow(760, 300, 260, '#ff5fb0', 0.45)
  glow(260, 320, 200, '#22e3ff', 0.35)
  glow(520, 290, 380, '#ffb84d', 0.18)
  // faint city band
  ctx.fillStyle = 'rgba(2,4,9,0.75)'
  ctx.fillRect(0, 340, 1024, 172)
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = `rgba(150,220,255,${Math.random() * 0.35})`
    ctx.fillRect(Math.random() * 1024, 330 + Math.random() * 60, 2, 2)
  }
  envTexture = tex(c)
  envTexture.mapping = THREE.EquirectangularReflectionMapping
  return envTexture
}

let avatarGlow: THREE.Texture | null = null
export function getRadialGlowTexture(color = '#22e3ff') {
  if (avatarGlow) return avatarGlow
  const c = makeCanvas(128, 128)
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64)
  g.addColorStop(0, color)
  g.addColorStop(0.35, `${color}88`)
  g.addColorStop(1, `${color}00`)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  avatarGlow = tex(c)
  return avatarGlow
}

/* ──────────────── character surface textures (near-white detail maps) ──────────────── */

let skinTexture: THREE.Texture | null = null
/** Subtle pore/blotch detail; multiplied by the skin-tone colour. */
export function getSkinTexture() {
  if (skinTexture) return skinTexture
  const size = 256
  const c = makeCanvas(size, size)
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#f2ece6'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * size
    const y = Math.random() * size
    const r = 0.6 + Math.random() * 1.8
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(120,90,70,0.05)' : 'rgba(255,255,255,0.06)'
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  for (let i = 0; i < 60; i++) {
    const x = Math.random() * size
    const y = Math.random() * size
    const r = 12 + Math.random() * 30
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, Math.random() < 0.5 ? 'rgba(150,100,80,0.045)' : 'rgba(255,230,210,0.05)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  skinTexture = tex(c)
  skinTexture.wrapS = skinTexture.wrapT = THREE.RepeatWrapping
  skinTexture.repeat.set(2, 2)
  return skinTexture
}

let hairTexture: THREE.Texture | null = null
/** Vertical strand streaks; multiplied by the hair colour. */
export function getHairTexture() {
  if (hairTexture) return hairTexture
  const size = 256
  const c = makeCanvas(size, size)
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#b9b9b9'
  ctx.fillRect(0, 0, size, size)
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * size
    const y = Math.random() * size
    const len = 24 + Math.random() * 70
    const light = Math.random() < 0.55
    ctx.strokeStyle = light ? `rgba(255,255,255,${0.05 + Math.random() * 0.16})` : `rgba(0,0,0,${0.06 + Math.random() * 0.18})`
    ctx.lineWidth = 0.7 + Math.random() * 1.1
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + (Math.random() - 0.5) * 4, y + len / 2, x + (Math.random() - 0.5) * 6, y + len)
    ctx.stroke()
  }
  hairTexture = tex(c)
  hairTexture.wrapS = hairTexture.wrapT = THREE.RepeatWrapping
  hairTexture.repeat.set(3, 2)
  return hairTexture
}

let fabricTexture: THREE.Texture | null = null
/** Fine woven bump detail for clothing. */
export function getFabricTexture() {
  if (fabricTexture) return fabricTexture
  const size = 128
  const c = makeCanvas(size, size)
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#8a8a8a'
  ctx.fillRect(0, 0, size, size)
  for (let y = 0; y < size; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)'
    ctx.fillRect(0, y, size, 1)
  }
  for (let x = 0; x < size; x += 2) {
    ctx.fillStyle = x % 4 === 0 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.05)'
    ctx.fillRect(x, 0, 1, size)
  }
  fabricTexture = tex(c)
  fabricTexture.wrapS = fabricTexture.wrapT = THREE.RepeatWrapping
  fabricTexture.repeat.set(4, 4)
  return fabricTexture
}
