import { useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import { EffectComposer, Bloom } from '@react-three/postprocessing'
import { useGame } from './game/store'
import { audio } from './game/audio'
import { isNight } from './game/sim'
import { TitleScene } from './three/TitleScene'
import { AvatarStudio } from './three/AvatarStudio'
import { CityScene } from './three/CityScene'
import { TitleScreen } from './ui/TitleScreen'
import { CreatorScreen } from './ui/CreatorScreen'
import { IntroScreen } from './ui/IntroScreen'
import { GameHud } from './ui/GameHud'
import { BuildMenu } from './ui/BuildMenu'
import { RightPanel } from './ui/RightPanel'
import { SelectionPanel } from './ui/SelectionPanel'
import { ConversationPanel } from './ui/ConversationPanel'
import { ModalLayer } from './ui/Modals'

function qualityDpr(g: 'low' | 'medium' | 'high'): [number, number] {
  if (g === 'low') return [1, 1.25]
  if (g === 'high') return [1, 2]
  return [1, 1.65]
}

function Scene() {
  const screen = useGame((s) => s.screen)
  const graphics = useGame((s) => s.settings.graphics)
  const showEffects = graphics !== 'low'

  const camera =
    screen === 'creator'
      ? { position: [0, 1.45, 4.4] as [number, number, number], fov: 34 }
      : screen === 'title'
        ? { position: [32, 19, 40] as [number, number, number], fov: 38 }
        : { position: [62, 52, 78] as [number, number, number], fov: 42 }

  return (
    <Canvas
      key={screen}
      className="scene-canvas"
      shadows
      dpr={qualityDpr(graphics)}
      camera={camera}
      gl={{ antialias: true, powerPreference: 'high-performance', alpha: false }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.02
        gl.outputColorSpace = THREE.SRGBColorSpace
        gl.shadowMap.type = THREE.PCFSoftShadowMap
      }}
    >
      {screen === 'title' && <TitleScene />}
      {screen === 'creator' && <AvatarStudio />}
      {(screen === 'intro' || screen === 'game') && <CityScene />}
      {showEffects && screen !== 'creator' && (
        <EffectComposer>
          <Bloom intensity={screen === 'game' ? 0.42 : 0.6} luminanceThreshold={0.72} luminanceSmoothing={0.22} mipmapBlur />
        </EffectComposer>
      )}
    </Canvas>
  )
}

export default function App() {
  const screen = useGame((s) => s.screen)

  /* simulation clock */
  useEffect(() => {
    const time = window.setInterval(() => {
      const s = useGame.getState()
      if (s.screen !== 'game' || s.modal) return
      s.advanceTime(1)
    }, 1000)
    const economy = window.setInterval(() => {
      const s = useGame.getState()
      if (s.screen !== 'game' || s.modal) return
      s.tickEconomy()
    }, 5000)
    const autosave = window.setInterval(() => {
      const s = useGame.getState()
      if (s.screen === 'game') s.saveNow(true)
    }, 45000)
    return () => {
      window.clearInterval(time)
      window.clearInterval(economy)
      window.clearInterval(autosave)
    }
  }, [])

  /* audio lifecycle */
  useEffect(() => {
    const unlock = () => {
      const s = useGame.getState()
      audio.init()
      audio.setMusicVolume(s.settings.musicVolume)
      audio.setSfxVolume(s.settings.sfxVolume)
      audio.setRain(s.weather === 'rain' && s.screen === 'game')
      audio.setNight(isNight(s.clock))
    }
    const onPointer = () => unlock()
    const onKey = () => unlock()
    window.addEventListener('pointerdown', onPointer, { once: true })
    window.addEventListener('keydown', onKey, { once: true })

    const apply = () => {
      const s = useGame.getState()
      if (s.screen === 'game') {
        audio.setRain(s.weather === 'rain')
        audio.setNight(isNight(s.clock))
      } else {
        audio.setRain(false)
      }
    }
    apply()
    const unsub = useGame.subscribe(apply)
    return () => {
      window.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('keydown', onKey)
      unsub()
    }
  }, [])

  /* save when leaving the tab */
  useEffect(() => {
    const onHide = () => {
      const s = useGame.getState()
      if (s.screen === 'game') s.saveNow(true)
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') onHide()
    }
    window.addEventListener('beforeunload', onHide)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('beforeunload', onHide)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  /* global shortcuts */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useGame.getState()
      const el = document.activeElement as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      if (e.code === 'Escape') {
        if (s.modal) s.closeModal()
        else if (s.conversation) s.closeConversation()
        else if (s.screen === 'game') {
          if (s.selectedTypeId) s.cancelBuild()
          else if (s.selectedBuildingId) s.selectBuilding(null)
          else if (s.buildOpen) s.setBuildOpen(false)
          else if (s.rightPanelOpen) s.setRightPanelOpen(false)
        }
        return
      }
      if (s.screen === 'intro' && e.code === 'Enter') {
        s.enterCity()
        return
      }
      if (s.screen !== 'game' || s.modal) return
      if (e.code === 'KeyB') {
        s.setBuildOpen(!s.buildOpen)
        e.preventDefault()
      }
      if (e.code === 'KeyM') {
        if (s.rightPanelOpen && s.panelTab === 'missions') s.setRightPanelOpen(false)
        else s.setPanelTab('missions', true)
        e.preventDefault()
      }
      if (e.code === 'KeyI') {
        if (s.rightPanelOpen && s.panelTab === 'issues') s.setRightPanelOpen(false)
        else s.setPanelTab('issues', true)
        e.preventDefault()
      }
      if (e.code === 'KeyT') {
        if (s.rightPanelOpen && s.panelTab === 'timeline') s.setRightPanelOpen(false)
        else s.setPanelTab('timeline', true)
        e.preventDefault()
      }
      if (e.code === 'KeyP') {
        s.openModal('pause')
        e.preventDefault()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className={`app screen-${screen}`}>
      <Scene />
      {screen === 'title' && <TitleScreen />}
      {screen === 'creator' && <CreatorScreen />}
      {screen === 'intro' && <IntroScreen />}
      {screen === 'game' && (
        <>
          <GameHud />
          <BuildMenu />
          <RightPanel />
          <SelectionPanel />
          <ConversationPanel />
        </>
      )}
      <ModalLayer />
      <div className="global-grain" />
      <div className="global-vignette" />
    </div>
  )
}
