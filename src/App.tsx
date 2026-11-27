import { useEffect, useState } from 'react'
import { Sparkles, X } from 'lucide-react'
import { sound } from './audio/soundEngine'
import { getSkin } from './data/skins'
import { LEVEL_BY_ID } from './data/levels'
import {
  highestUnlockedLevel,
  loadSave,
  recordResult,
  totalStars,
  unlockedSkins,
  withExplorer,
  withMuted,
  withSkin,
  writeSave,
} from './game/progress'
import { GameStage } from './ui/GameStage'
import { HandMapScreen } from './ui/HandMapScreen'
import { PrePlayGate } from './ui/PrePlayGate'
import { TitleScreen } from './ui/TitleScreen'
import { WardrobeScreen } from './ui/WardrobeScreen'
import type { SaveData } from './types/game'

type Screen = 'title' | 'map' | 'game' | 'wardrobe'

function App() {
  const [save, setSave] = useState<SaveData>(loadSave)
  const [screen, setScreen] = useState<Screen>('title')
  const [levelId, setLevelId] = useState(1)
  const [wardrobeReturn, setWardrobeReturn] = useState<Screen>('title')
  const [toast, setToast] = useState<string | null>(null)
  const [gateOpen, setGateOpen] = useState(false)
  const [gateCleared, setGateCleared] = useState(false)
  const [pendingLevelId, setPendingLevelId] = useState<number | null>(null)

  useEffect(() => {
    writeSave(save)
    sound.setMuted(save.muted)
  }, [save])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 4200)
    return () => window.clearTimeout(timer)
  }, [toast])

  const enterGame = (id: number) => {
    setLevelId(id)
    setScreen('game')
  }

  const begin = (id: number) => {
    if (!LEVEL_BY_ID[id]) return
    sound.unlock()
    if (!gateCleared) {
      setPendingLevelId(id)
      setGateOpen(true)
      return
    }
    sound.playPressStart()
    enterGame(id)
  }

  const clearGate = () => {
    const id = pendingLevelId
    setPendingLevelId(null)
    setGateOpen(false)
    setGateCleared(true)
    if (id != null) enterGame(id)
  }

  const quitGate = () => {
    setPendingLevelId(null)
    setGateOpen(false)
    setToast('Respect. Touch some grass.')
  }

  const toggleMute = () => {
    const next = !save.muted
    setSave(withMuted(save, next))
    if (!next) sound.unlock()
  }

  const openWardrobe = () => {
    setWardrobeReturn(screen === 'wardrobe' ? 'title' : screen)
    setScreen('wardrobe')
  }

  const finish = (id: number, score: number, stars: number) => {
    const before = unlockedSkins(save)
    const next = recordResult(save, id, score, stars)
    const unlocked = unlockedSkins(next).find((skinId) => !before.includes(skinId))
    if (unlocked) setToast(`New skin unlocked: ${getSkin(unlocked).name}`)
    setSave(next)
  }

  return (
    <div className="app-shell">
      {screen === 'title' && (
        <TitleScreen
          skin={getSkin(save.skin)}
          totalStars={totalStars(save)}
          continueLevel={highestUnlockedLevel(save)}
          muted={save.muted}
          onPlay={() => begin(highestUnlockedLevel(save))}
          onMap={() => setScreen('map')}
          onWardrobe={openWardrobe}
          onToggleMute={toggleMute}
        />
      )}

      {screen === 'map' && (
        <HandMapScreen
          save={save}
          onSelectLevel={begin}
          onToggleExplorer={() => setSave(withExplorer(save, !save.explorer))}
          onExit={() => setScreen('title')}
        />
      )}

      {screen === 'game' && (
        <GameStage
          key={levelId}
          config={LEVEL_BY_ID[levelId]}
          skin={getSkin(save.skin)}
          muted={save.muted}
          onExit={() => setScreen('map')}
          onWardrobe={openWardrobe}
          onToggleMute={toggleMute}
          onFinish={finish}
          onRestart={() => undefined}
          onNext={begin}
        />
      )}

      {screen === 'wardrobe' && (
        <WardrobeScreen
          save={save}
          onEquip={(id) => {
            sound.playSnap()
            setSave(withSkin(save, id))
          }}
          onExit={() => setScreen(wardrobeReturn === 'game' ? 'game' : 'title')}
        />
      )}

      {gateOpen && <PrePlayGate onAccept={clearGate} onQuit={quitGate} />}

      {toast && (
        <div className="toast" role="status">
          <Sparkles size={17} />
          <span>{toast}</span>
          <button onClick={() => setToast(null)} aria-label="Dismiss"><X size={15} /></button>
        </div>
      )}
    </div>
  )
}

export default App
