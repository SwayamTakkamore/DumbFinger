import { useEffect, useRef } from 'react'
import { Compass, Play, Shirt, Sparkles, Volume2, VolumeX } from 'lucide-react'
import { MAX_STARS } from '../data/levels'
import { FingerTracker } from '../engine/FingerTracker'
import { HeroFinger } from '../engine/HeroFinger'
import type { SkinDef } from '../types/game'

interface Props {
  skin: SkinDef
  totalStars: number
  continueLevel: number
  muted: boolean
  onPlay: () => void
  onMap: () => void
  onWardrobe: () => void
  onToggleMute: () => void
}

export function TitleScreen({ skin, totalStars, continueLevel, muted, onPlay, onMap, onWardrobe, onToggleMute }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const skinRef = useRef(skin)
  skinRef.current = skin

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const tracker = new FingerTracker()
    const hero = new HeroFinger()
    const detach = tracker.attach(canvas)
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    let raf = 0
    let width = 1
    let height = 1
    let dpr = 1
    let last = performance.now()
    let lastTickle = 0

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      dpr = Math.min(2, window.devicePixelRatio || 1)
      width = Math.max(1, rect.width)
      height = Math.max(1, rect.height)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      hero.reset(width, height)
      hero.scale = Math.max(1.05, Math.min(2, Math.min(width, height) / 380))
      hero.root = { x: width * 0.66 - 46 * hero.scale, y: height * 0.84 }
    }
    resize()
    window.addEventListener('resize', resize)

    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000))
      last = now
      const t = now / 1000
      const finger = tracker.tick(now)

      hero.interact(finger, dt)
      if (!finger.isDown || now - finger.lastMoveMs > 1800) {
        const sway = reduced ? 0 : Math.sin(t * 0.8) * 0.055
        hero.bendTargets[0] = 0.1 + sway
        hero.bendTargets[1] = -0.06 - sway * 0.7
        hero.bendTargets[2] = -0.1 + sway * 0.5
      }
      const hit = hero.hitTest(finger)
      if (hit && finger.isDown && finger.holdMs > 380 && now - lastTickle > 520) {
        lastTickle = now
        hero.tickle()
        hero.emote('hehe!', '#f2efe9')
      }
      hero.update(dt)

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.fillStyle = '#0c0c0e'
      ctx.fillRect(0, 0, width, height)
      hero.draw(ctx, skinRef.current, '#f2efe9')
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      detach()
    }
  }, [])

  return (
    <div className="title-screen">
      <canvas ref={canvasRef} className="title-canvas" aria-hidden="true" />
      <header className="top-bar">
        <div className="brand-mark"><span className="brand-dot" /> FINGERVERSE</div>
        <div className="top-actions">
          <span className="star-total"><Sparkles size={15} /> {totalStars} / {MAX_STARS}</span>
          <button className="icon-btn" onClick={onToggleMute} aria-label={muted ? 'Unmute' : 'Mute'} title={muted ? 'Unmute' : 'Mute'}>
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
        </div>
      </header>

      <main className="title-main">
        <div className="title-copy">
          <p className="kicker">Five fingers. Fifty wonders.</p>
          <h1>Play with<br /><em>your hands.</em></h1>
          <p className="lede">Fifty tiny worlds at your fingertip.</p>
          <div className="title-actions">
            <button className="pill solid big" onClick={onPlay}><Play size={17} fill="currentColor" /> {totalStars > 0 ? `Continue · ${String(continueLevel).padStart(2, '0')}` : 'Play'}</button>
            <button className="pill ghost big" onClick={onMap}><Compass size={17} /> All 50</button>
          </div>
          <button className="text-link" onClick={onWardrobe}><Shirt size={15} /> Wardrobe</button>
        </div>
      </main>

      <footer className="title-footer">
        <span>MADE TO BE TOUCHED</span>
      </footer>
    </div>
  )
}
