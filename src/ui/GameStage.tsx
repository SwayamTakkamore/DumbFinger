import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { ArrowLeft, RotateCcw, Shirt, Star, Volume2, VolumeX } from 'lucide-react'
import { sound } from '../audio/soundEngine'
import { chapterForLevel } from '../data/chapters'
import { getSkin } from '../data/skins'
import { toolForMechanic } from '../data/tools'
import { createLevel, isBossLevel } from '../engine/levels/bossAndSpecial'
import { fingerRenderer } from '../engine/FingerRenderer'
import { fingerTracker } from '../engine/FingerTracker'
import { HeroFinger } from '../engine/HeroFinger'
import { toolCursorRenderer } from '../engine/ToolCursorRenderer'
import { starsForScore, type GameEvent, type LevelConfig, type SkinDef } from '../types/game'

const GESTURE_LABELS: Record<string, string> = {
  POKE: 'POKE',
  HOLD: 'HOLD',
  FLICK: 'FLICK',
  SCRUB: 'SCRUB',
  ORBIT: 'ORBIT',
  TRACE: 'TRACE',
  IDLE: 'READY',
}

interface Props {
  config: LevelConfig
  skin: SkinDef
  muted: boolean
  onExit: () => void
  onWardrobe: () => void
  onToggleMute: () => void
  onFinish: (id: number, score: number, stars: number) => void
  onRestart: () => void
  onNext: (id: number) => void
}

function eventSound(ev: GameEvent): void {
  switch (ev.type) {
    case 'score': sound.playChime(); break
    case 'hit': sound.playHit(); break
    case 'fail': sound.playFail(); break
    case 'chime': sound.playChime(); break
    case 'snap': sound.playSnap(); break
    case 'harmonic': sound.playHarmonic(); break
    case 'poke': sound.playPoke(); break
    case 'flick': sound.playFlick(); break
    case 'scrub': sound.playScrubTick(); break
    case 'snip': sound.playSnip(); break
    case 'bubble': sound.playBubble(); break
    case 'crack': sound.playKnuckleCrack(); break
    case 'zap': sound.playZap(); break
    case 'brush': sound.playBrush(); break
    case 'squish': sound.playSquish(); break
    case 'nick': sound.playHit(); break
    case 'tool': sound.playPoke(); break
  }
}

export function GameStage({
  config,
  skin,
  muted,
  onExit,
  onWardrobe,
  onToggleMute,
  onFinish,
  onRestart,
  onNext,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [gesture, setGesture] = useState('READY')
  const [score, setScore] = useState(0)
  const [progress, setProgress] = useState(0)
  const [remaining, setRemaining] = useState(config.timeLimit)
  const [outcome, setOutcome] = useState<{ won: boolean; message: string; score: number; stars: number } | null>(null)
  const [restartToken, setRestartToken] = useState(0)
  const chapter = chapterForLevel(config.id)

  // Latest-value refs keep the animation loop stable while callbacks/props change.
  const latest = useRef({ skin, muted, onFinish })
  latest.current = { skin, muted, onFinish }

  const restart = useCallback(() => {
    setOutcome(null)
    setRestartToken((n) => n + 1)
    sound.playPressStart()
    onRestart()
  }, [onRestart])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const level = createLevel(config.id)
    const hero = new HeroFinger()
    toolCursorRenderer.setTool(config.tool ?? toolForMechanic(config.mechanic))
    fingerTracker.reset()
    fingerRenderer.clear()
    const detach = fingerTracker.attach(canvas)
    let raf = 0
    let last = performance.now()
    const started = last
    let finished = false
    let width = 1
    let height = 1
    let dpr = 1
    let lastUi = 0
    let lastGesture = ''

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      dpr = Math.min(2, window.devicePixelRatio || 1)
      width = Math.max(1, rect.width)
      height = Math.max(1, rect.height)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      hero.resize(width, height)
    }
    resize()
    window.addEventListener('resize', resize)

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000))
      last = now
      const time = (now - started) / 1000

      fingerTracker.setFocus(level.focus, Math.min(width, height) * 0.24)
      const finger = fingerTracker.tick(now)

      level.tick({
        dt,
        time,
        finger,
        width,
        height,
        now,
        emit: () => undefined,
        renderer: fingerRenderer,
        hero,
      })

      for (const ev of level.drainEvents()) {
        if (ev.type === 'tool' && ev.tool) {
          toolCursorRenderer.setTool(ev.tool)
          continue
        }
        if (ev.x !== undefined && ev.y !== undefined && Number.isFinite(ev.x) && Number.isFinite(ev.y)) {
          const color = ev.type === 'fail' ? '#ff7a7a' : chapter.accent
          if (ev.type === 'hit' || ev.type === 'snap') fingerRenderer.burst(ev.x, ev.y, color)
          else fingerRenderer.sparks(ev.x, ev.y, color, 8)
        }
        if (!latest.current.muted) eventSound(ev)
      }

      fingerRenderer.update(dt, finger)
      toolCursorRenderer.update(dt, finger)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)

      ctx.fillStyle = '#0c0c0e'
      ctx.fillRect(0, 0, width, height)

      level.draw({ ctx, width, height, time, dt, finger, skin: latest.current.skin, accent: chapter.accent, hero })
      fingerRenderer.drawEffects(ctx)
      toolCursorRenderer.draw(ctx, finger, latest.current.skin, chapter.accent)

      if (now - lastUi > 90) {
        lastUi = now
        const label = GESTURE_LABELS[finger.activeGesture] ?? 'READY'
        if (label !== lastGesture) {
          lastGesture = label
          setGesture(label)
        }
        setScore(Math.round(level.score))
        setProgress(Math.round(Math.max(0, Math.min(1, level.progress)) * 100))
        setRemaining(Number.isFinite(level.timeLimit) ? Math.max(0, level.timeLimit - level.elapsed) : Infinity)
      }

      if (level.status !== 'running' && !finished) {
        finished = true
        const won = level.status === 'won'
        const stars = won ? Math.max(1, starsForScore(config, level.score)) : 0
        const result = { won, message: level.message, score: Math.round(level.score), stars }
        setOutcome(result)
        if (!latest.current.muted) {
          if (won) sound.playWin()
          else sound.playFail()
        }
        latest.current.onFinish(config.id, result.score, stars)
      }

      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      detach()
      fingerRenderer.clear()
      fingerTracker.reset()
    }
    // Restart token intentionally rebuilds the level and animation loop.
  }, [config.id, config.timeLimit, config.thresholds.one, restartToken])

  const nextId = config.id < 50 ? config.id + 1 : null

  return (
    <div className="stage-screen">
      <canvas ref={canvasRef} className="stage-canvas" aria-label={`${config.title} play area`} />

      <header className="stage-hud">
        <button className="icon-btn hud-btn" onClick={onExit} aria-label="Back to hand map" title="Hand map">
          <ArrowLeft size={18} />
        </button>
        <div className="hud-title-block">
          <span className="hud-eyebrow">{isBossLevel(config.id) ? 'BOSS CHAPTER' : `LEVEL ${String(config.id).padStart(2, '0')}`}</span>
          <span className="hud-title" style={{ color: chapter.accent }}>{config.title}</span>
          <span className="hud-instruction">{config.instruction}</span>
        </div>
        <div className="hud-right">
          <span className={`gesture-badge ${gesture !== 'READY' ? 'live' : ''}`} style={{ '--accent': chapter.accent } as CSSProperties}>
            {GESTURE_LABELS[gesture] ?? gesture}
          </span>
          <div className="hud-stat"><strong>{Math.round(score)}</strong><small>SCORE</small></div>
          <div className="hud-stat"><strong>{Number.isFinite(remaining) ? `${remaining.toFixed(1)}s` : '∞'}</strong><small>TIME</small></div>
          <button className="icon-btn hud-btn" onClick={onToggleMute} aria-label={muted ? 'Unmute' : 'Mute'} title={muted ? 'Unmute' : 'Mute'}>
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          <button className="icon-btn hud-btn" onClick={onWardrobe} aria-label="Wardrobe" title="Wardrobe">
            <Shirt size={18} />
          </button>
          <button className="icon-btn hud-btn" onClick={restart} aria-label="Restart level" title="Restart">
            <RotateCcw size={18} />
          </button>
        </div>
      </header>

      <div className="progress-rail" aria-label={`${progress}% complete`}>
        <div className="progress-fill" style={{ width: `${progress}%`, background: chapter.accent }} />
      </div>

      <div className="stage-bottom">
        <span className="stage-hint">{config.hint}</span>
        <span className="stage-verb" style={{ color: chapter.accent }}>{config.verb.toUpperCase()}</span>
      </div>

      {outcome && (
        <div className={`outcome ${outcome.won ? 'won' : 'lost'}`} role="dialog" aria-modal="true" aria-label={outcome.won ? 'Level complete' : 'Level failed'}>
          <div className="outcome-card" style={{ '--accent': chapter.accent } as CSSProperties}>
            <div className="seal" aria-hidden="true">
              <svg viewBox="0 0 100 100" width="82" height="82">
                <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.45" />
                <path d="M50 18c11 17 8 31-2 40-8 7-17 9-25 6 10-4 15-11 16-21 1-9 6-18 11-25Z" fill="currentColor" opacity="0.18" />
                <path d="M30 55c5-14 13-24 22-31m-20 39c7-12 15-20 25-25m-23 34c8-13 17-21 28-26m-25 35c9-12 18-19 29-23" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" opacity="0.9" />
              </svg>
            </div>
            <p className="outcome-kicker">{outcome.won ? 'FINGERPRINT SEALED' : 'IMPRESSION FADED'}</p>
            <h2>{outcome.won ? `Level ${String(config.id).padStart(2, '0')} complete` : 'Try once more'}</h2>
            <p className="outcome-message">{outcome.message || config.hint}</p>
            {outcome.won && (
              <div className="outcome-stars" aria-label={`${outcome.stars} stars`}>
                {[1, 2, 3].map((n) => (
                  <Star key={n} size={26} fill={n <= outcome.stars ? 'currentColor' : 'none'} opacity={n <= outcome.stars ? 1 : 0.28} />
                ))}
              </div>
            )}
            <p className="outcome-score">{outcome.score.toLocaleString()} pts</p>
            <div className="outcome-actions">
              <button className="pill ghost" onClick={onExit}>Hand map</button>
              <button className="pill ghost" onClick={restart}>Replay</button>
              {outcome.won && nextId && (
                <button className="pill solid" onClick={() => onNext(nextId)}>
                  Next level →
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
