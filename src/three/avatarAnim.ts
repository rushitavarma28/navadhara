/**
 * Procedural performance-capture animation for the avatar.
 *
 * True suit/camera mocap needs a live performer feed, which a browser demo
 * can't provide — so this system encodes the *structure* of a mocap pipeline
 * instead: authored gait curves shaped like captured joint tracks
 * (harmonic swing, swing-phase knee flexion), a locomotion blend tree
 * (idle / walk / run / airborne) sampled by ground speed, and procedural
 * secondary layers (breathing, weight shift, head stabilisation, landing
 * crouch, spring hair) blended on top every frame. Any real BVH-style clip
 * could be dropped in later by replacing the curve functions below.
 */

export interface AvatarPose {
  hipL: number
  hipR: number
  kneeL: number
  kneeR: number
  shL: number
  shR: number
  elL: number
  elR: number
  torsoPitch: number
  torsoYaw: number
  torsoRoll: number
  bob: number
  headPitch: number
  headYaw: number
}

export const IDLE_POSE: AvatarPose = {
  hipL: 0.02, hipR: -0.02,
  kneeL: 0.06, kneeR: 0.06,
  shL: 0, shR: 0,
  elL: -0.14, elR: -0.14,
  torsoPitch: 0.02, torsoYaw: 0, torsoRoll: 0,
  bob: 0, headPitch: 0, headYaw: 0,
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Frame-rate independent exponential damping. */
export const damp = (current: number, target: number, lambda: number, dt: number) =>
  lerp(current, target, 1 - Math.exp(-lambda * dt))

/** Harmonic-shaped swing curve — flatter turnarounds than a raw sine, like real gait tracks. */
function swingCurve(p: number, amp: number) {
  return amp * (Math.sin(p) + 0.16 * Math.sin(2 * p - 0.5)) * 0.92
}

/** Knee flexion: peaks mid-swing-through, nearly straight at stance and strike. */
function kneeCurve(p: number, amp: number) {
  const s = 0.5 + 0.5 * Math.sin(p + 1.05)
  return amp * Math.pow(Math.max(0, s), 1.7)
}

interface GaitParams {
  hipAmp: number
  kneeAmp: number
  armAmp: number
  elbowBase: number
  elbowAmp: number
  torsoPitch: number
  torsoYawAmp: number
  bobAmp: number
}

const WALK: GaitParams = {
  hipAmp: 0.52, kneeAmp: 0.72, armAmp: 0.46, elbowBase: -0.22, elbowAmp: 0.28,
  torsoPitch: 0.05, torsoYawAmp: 0.055, bobAmp: 0.028,
}
const RUN: GaitParams = {
  hipAmp: 0.92, kneeAmp: 1.22, armAmp: 0.82, elbowBase: -0.85, elbowAmp: 0.42,
  torsoPitch: 0.19, torsoYawAmp: 0.1, bobAmp: 0.055,
}

/** Sample one full gait cycle (phase in radians, both legs π out of phase) for a gait style. */
export function sampleGait(phase: number, g: GaitParams): AvatarPose {
  const hipL = swingCurve(phase, g.hipAmp)
  const hipR = swingCurve(phase + Math.PI, g.hipAmp)
  const shL = swingCurve(phase + Math.PI - 0.3, g.armAmp)
  const shR = swingCurve(phase - 0.3, g.armAmp)
  const elL = g.elbowBase - g.elbowAmp * Math.pow(0.5 + 0.5 * Math.sin(phase + Math.PI + 0.8), 1.5)
  const elR = g.elbowBase - g.elbowAmp * Math.pow(0.5 + 0.5 * Math.sin(phase + 0.8), 1.5)
  return {
    hipL, hipR,
    kneeL: kneeCurve(phase, g.kneeAmp),
    kneeR: kneeCurve(phase + Math.PI, g.kneeAmp),
    shL, shR, elL, elR,
    torsoPitch: g.torsoPitch + 0.03 * Math.sin(phase * 2),
    torsoYaw: g.torsoYawAmp * Math.sin(phase),
    torsoRoll: 0.045 * Math.sin(phase) * (g.hipAmp / 0.92),
    bob: g.bobAmp * (0.5 + 0.5 * Math.cos(phase * 2)) - g.bobAmp * 0.5,
    headPitch: -g.torsoPitch * 0.55,
    headYaw: -g.torsoYawAmp * Math.sin(phase) * 0.6,
  }
}

export const sampleWalk = (phase: number) => sampleGait(phase, WALK)
export const sampleRun = (phase: number) => sampleGait(phase, RUN)

/**
 * Airborne pose, interpolated by vertical velocity:
 * rising = legs split in a jump stride with arms reaching, falling = legs
 * gathering under the body with arms flared for balance.
 */
export function sampleAir(vyNorm: number): AvatarPose {
  const rise = smoothstep(-0.4, 0.9, vyNorm)
  const fall = 1 - rise
  return {
    hipL: lerp(-0.18, -0.62, rise),
    hipR: lerp(0.22, 0.34, rise),
    kneeL: lerp(0.38, 0.95, rise),
    kneeR: lerp(0.3, 0.55, rise),
    shL: lerp(-0.55, -1.25, rise),
    shR: lerp(-0.62, -0.35, rise),
    elL: lerp(-0.35, -0.55, rise),
    elR: lerp(-0.3, -0.9, rise),
    torsoPitch: lerp(0.1, 0.26, rise) * fall + lerp(0.26, 0.12, fall) * rise,
    torsoYaw: 0.05 * Math.sin(vyNorm * 3),
    torsoRoll: 0.08 * fall,
    bob: 0,
    headPitch: lerp(-0.05, -0.18, rise),
    headYaw: 0,
  }
}

export function blendPoses(a: AvatarPose, b: AvatarPose, t: number): AvatarPose {
  const out = {} as AvatarPose
  const keys = Object.keys(a) as (keyof AvatarPose)[]
  for (const k of keys) out[k] = lerp(a[k], b[k], t)
  return out
}

export function addPoseScaled(target: AvatarPose, src: AvatarPose, w: number) {
  const keys = Object.keys(src) as (keyof AvatarPose)[]
  for (const k of keys) target[k] += src[k] * w
}

export const zeroPose = (): AvatarPose => ({ ...IDLE_POSE, hipL: 0, hipR: 0, kneeL: 0, kneeR: 0, shL: 0, shR: 0, elL: 0, elR: 0, torsoPitch: 0, torsoYaw: 0, torsoRoll: 0, bob: 0, headPitch: 0, headYaw: 0 })
