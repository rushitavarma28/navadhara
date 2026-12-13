import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { useGame } from '../game/store'
import { CELL, GRID } from '../game/constants'
import { footprintOf, getBuildingDef } from '../game/catalog'

const HOME_POS = new THREE.Vector3(62, 52, 78)
const HOME_TARGET = new THREE.Vector3(0, 5, 0)

export function CityCamera() {
  const { camera } = useThree()
  const screen = useGame((s) => s.screen)
  const mode = useGame((s) => s.cameraMode)
  const selectedId = useGame((s) => s.selectedBuildingId)
  const buildings = useGame((s) => s.buildings)
  const viewReset = useGame((s) => s.viewReset)
  const controls = useRef<OrbitControlsImpl>(null)
  const focus = useRef<{
    t: number
    startPos: THREE.Vector3
    endPos: THREE.Vector3
    startTarget: THREE.Vector3
    endTarget: THREE.Vector3
  } | null>(null)
  const introT = useRef(0)
  const prevScreen = useRef(screen)
  const prevMode = useRef(mode)

  const introStart = useMemo(() => new THREE.Vector3(120, 100, 140), [])

  useEffect(() => {
    if (screen === 'game' && prevScreen.current !== 'game') {
      camera.position.copy(HOME_POS)
      if (controls.current) {
        controls.current.target.copy(HOME_TARGET)
        controls.current.update()
      }
      focus.current = null
    }
    if (screen === 'intro') {
      introT.current = 0
      camera.position.copy(introStart)
      camera.lookAt(0, 10, 0)
    }
    prevScreen.current = screen
  }, [screen, camera, introStart])

  useEffect(() => {
    if (mode === 'orbit' && prevMode.current === 'avatar') {
      camera.position.copy(HOME_POS)
      if (controls.current) {
        controls.current.target.copy(HOME_TARGET)
        controls.current.update()
      }
    }
    prevMode.current = mode
  }, [mode, camera])

  useEffect(() => {
    if (!selectedId) return
    const b = buildings.find((x) => x.id === selectedId)
    if (!b) return
    const def = getBuildingDef(b.typeId)
    if (!def) return
    const [w, d] = footprintOf(def, b.rotation)
    const target = new THREE.Vector3(
      (b.x + w / 2 - GRID / 2) * CELL,
      Math.min(14, def.height * 0.35),
      (b.z + d / 2 - GRID / 2) * CELL,
    )
    const dir = new THREE.Vector3()
      .subVectors(camera.position, target)
      .setY(0)
      .normalize()
    const dist = def.footprint[0] * CELL >= 8 ? 46 : 31
    const endPos = target
      .clone()
      .add(dir.multiplyScalar(dist * 0.85))
      .add(new THREE.Vector3(0, dist * 0.82, 0))
    focus.current = {
      t: 0,
      startPos: camera.position.clone(),
      endPos,
      startTarget: controls.current ? controls.current.target.clone() : HOME_TARGET.clone(),
      endTarget: target,
    }
  }, [selectedId, buildings, camera])

  useEffect(() => {
    if (viewReset <= 0) return
    camera.position.copy(HOME_POS)
    if (controls.current) {
      controls.current.target.copy(HOME_TARGET)
      controls.current.update()
    }
    focus.current = null
  }, [viewReset, camera])

  useFrame((state, dt) => {
    if (screen === 'intro') {
      introT.current = Math.min(1, introT.current + dt * 0.075)
      const t = introT.current
      const e = 1 - Math.pow(1 - t, 3)
      const pos = new THREE.Vector3(
        THREE.MathUtils.lerp(introStart.x, 46, e),
        THREE.MathUtils.lerp(introStart.y, 24, e),
        THREE.MathUtils.lerp(introStart.z, 58, e),
      )
      camera.position.lerp(pos, 0.08)
      camera.lookAt(0, 6 + Math.sin(state.clock.elapsedTime * 0.3) * 1.5, 0)
      return
    }
    if (screen !== 'game') return
    const c = controls.current
    if (c && mode === 'orbit') {
      if (focus.current) {
        const f = focus.current
        f.t = Math.min(1, f.t + dt * 1.6)
        const e = 1 - Math.pow(1 - f.t, 3)
        camera.position.lerpVectors(f.startPos, f.endPos, e)
        c.target.lerpVectors(f.startTarget, f.endTarget, e)
        c.update()
        if (f.t >= 1) focus.current = null
      }
      c.target.x = THREE.MathUtils.clamp(c.target.x, -52, 52)
      c.target.z = THREE.MathUtils.clamp(c.target.z, -52, 52)
      c.target.y = THREE.MathUtils.clamp(c.target.y, 0, 24)
      if (camera.position.y < 2) camera.position.y = 2
    }
  })

  if (screen === 'intro') return null

  if (mode !== 'orbit') return null

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enabled={screen === 'game'}
      enableDamping
      dampingFactor={0.075}
      rotateSpeed={0.55}
      panSpeed={0.8}
      zoomSpeed={0.9}
      minDistance={12}
      maxDistance={170}
      minPolarAngle={0.12}
      maxPolarAngle={1.46}
      target={[0, 5, 0]}
      mouseButtons={{
        LEFT: THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN,
      }}
      touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
    />
  )
}
