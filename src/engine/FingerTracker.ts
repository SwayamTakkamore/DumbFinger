import { emptyFinger, type FingerState, type GestureKind, type Point } from '../types/game'

interface Sample {
  x: number
  y: number
  t: number
}

const TRACE_LIMIT = 56
const HISTORY_MS = 130

/**
 * Converts raw pointer/touch/keyboard input into a rich, smoothed FingerState.
 * Deliberately DOM-free: the UI attaches listeners and forwards coordinates,
 * which also makes the detector trivially testable in Node.
 */
export class FingerTracker {
  state: FingerState = emptyFinger()
  focus: Point | null = null
  focusRadius = 120

  private samples: Sample[] = []
  private prevDir = 0
  private prevOrbit = 0
  private prevOrbitAt = 0
  /** angular movement accumulated between ticks, flushed into state.orbitStep by tick() */
  private pendingOrbitStep = 0
  private lastTickAt = 0
  private boundEl: HTMLElement | null = null
  private onDown?: (e: PointerEvent) => void
  private onMove?: (e: PointerEvent) => void
  private onUp?: (e: PointerEvent) => void
  private onKeyDown?: (e: KeyboardEvent) => void
  private onKeyUp?: (e: KeyboardEvent) => void

  setFocus(point: Point | null, radius = 120): void {
    this.focus = point
    this.focusRadius = radius
  }

  reset(): void {
    this.state = emptyFinger()
    this.samples = []
    this.prevDir = 0
    this.prevOrbit = 0
    this.prevOrbitAt = 0
    this.pendingOrbitStep = 0
  }

  private now(t?: number): number {
    if (typeof t === 'number' && Number.isFinite(t)) return t
    return typeof performance !== 'undefined' ? performance.now() : Date.now()
  }

  begin(x: number, y: number, t?: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return
    const time = this.now(t)
    const s = this.state
    s.isDown = true
    s.x = x
    s.y = y
    s.px = x
    s.py = y
    s.vx = 0
    s.vy = 0
    s.speed = 0
    s.holdMs = 0
    s.downAt = time
    s.downX = x
    s.downY = y
    s.tracePoints = [{ x, y }]
    s.flickImpulse = 0
    s.flickWindow = 0
    s.scrubHeat = 0
    s.scrubCount = 0
    s.orbitDelta = 0
    s.orbitStep = 0
    s.orbitSpeed = 0
    s.lastMoveMs = time
    s.activeGesture = 'POKE'
    this.samples = [{ x, y, t: time }]
    this.prevDir = 0
    this.prevOrbit = 0
    this.prevOrbitAt = time
    this.pendingOrbitStep = 0
    this.lastTickAt = time
    this.updateOrbit(time)
  }

  move(x: number, y: number, t?: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return
    const time = this.now(t)
    const s = this.state
    const dt = Math.max(1, time - (this.samples[this.samples.length - 1]?.t ?? time - 16))
    const rawVx = ((x - s.x) / dt) * 1000
    const rawVy = ((y - s.y) / dt) * 1000
    if (!Number.isFinite(rawVx) || !Number.isFinite(rawVy)) return

    const accel = Math.hypot(rawVx - s.vx, rawVy - s.vy) / Math.max(0.016, dt / 1000)
    s.vx = s.vx * 0.42 + rawVx * 0.58
    s.vy = s.vy * 0.42 + rawVy * 0.58
    s.accel = Number.isFinite(accel) ? Math.min(9000, accel) : 0
    s.speed = Math.hypot(s.vx, s.vy)
    s.px = s.x
    s.py = s.y
    s.x = x
    s.y = y
    s.lastMoveMs = time

    this.samples.push({ x, y, t: time })
    while (this.samples.length > 2 && time - this.samples[0].t > HISTORY_MS) this.samples.shift()

    if (s.isDown) {
      const last = s.tracePoints[s.tracePoints.length - 1]
      if (!last || Math.hypot(last.x - x, last.y - y) > 2.5) {
        s.tracePoints.push({ x, y })
        if (s.tracePoints.length > TRACE_LIMIT) s.tracePoints.shift()
      }
      this.updateScrub(rawVx, rawVy, time)
      this.updateOrbit(time)
    }
    this.classify(time)
  }

  end(x?: number, y?: number, t?: number): void {
    if (!this.state.isDown) return
    const time = this.now(t)
    const s = this.state
    if (typeof x === 'number' && Number.isFinite(x)) s.x = x
    if (typeof y === 'number' && Number.isFinite(y)) s.y = y

    // Flick energy = speed averaged over the last ~90ms, so a fast travel that
    // stopped before release does not count as a flick.
    const recent = this.samples.filter((p) => time - p.t <= 90)
    if (recent.length >= 2) {
      const a = recent[0]
      const b = recent[recent.length - 1]
      const dt = Math.max(16, b.t - a.t)
      const fx = ((b.x - a.x) / dt) * 1000
      const fy = ((b.y - a.y) / dt) * 1000
      s.flickImpulse = Math.min(2600, Math.hypot(fx, fy))
      s.flickAngle = Math.atan2(fy, fx)
    } else {
      s.flickImpulse = Math.min(2600, s.speed)
      s.flickAngle = Math.atan2(s.vy, s.vx)
    }
    s.flickWindow = s.flickImpulse > 190 ? 260 : 0
    s.isDown = false
    s.holdMs = time - s.downAt
    s.scrubHeat *= 0.7
    s.orbitSpeed = 0
    s.lastMoveMs = time
    s.activeGesture = s.flickWindow > 0 ? 'FLICK' : 'IDLE'
    this.prevDir = 0
  }

  /** Advance time-based decay + gesture classification (call once per frame). */
  tick(t?: number): FingerState {
    const time = this.now(t)
    const dt = Math.max(1, Math.min(80, time - (this.lastTickAt || time - 16)))
    this.lastTickAt = time
    const s = this.state
    if (s.isDown) s.holdMs = time - s.downAt
    s.scrubHeat = Math.max(0, s.scrubHeat - (dt / 1000) * 1.15)
    s.flickWindow = Math.max(0, s.flickWindow - dt)
    s.orbitSpeed *= Math.max(0, 1 - dt / 220)
    if (time - (s.downAt || time) > 90 && !s.isDown) {
      s.tracePoints = []
    }
    this.classify(time)
    // Expose only the angular motion since the previous frame; levels that
    // consume orbitStep each tick must not re-apply cumulative orbitDelta.
    s.orbitStep = this.pendingOrbitStep
    this.pendingOrbitStep = 0
    return s
  }

  private updateScrub(vx: number, vy: number, t: number): void {
    const s = this.state
    const speed = Math.hypot(vx, vy)
    let dir = 0
    if (speed > 85) {
      // dominant axis determines back-and-forth direction
      dir = Math.abs(vx) >= Math.abs(vy) ? Math.sign(vx) : Math.sign(vy)
    }
    if (dir !== 0 && this.prevDir !== 0 && dir !== this.prevDir && t - this.lastScrubFlip < 460) {
      s.scrubCount += 1
      s.scrubHeat = Math.min(1, s.scrubHeat + 0.29)
    }
    if (dir !== 0) {
      this.prevDir = dir
      this.lastScrubFlip = t
    }
  }

  private lastScrubFlip = 0

  private updateOrbit(t: number): void {
    const s = this.state
    if (!this.focus) return
    const dx = s.x - this.focus.x
    const dy = s.y - this.focus.y
    const angle = Math.atan2(dy, dx)
    if (this.prevOrbitAt > 0) {
      let delta = angle - this.prevOrbit
      if (delta > Math.PI) delta -= Math.PI * 2
      if (delta < -Math.PI) delta += Math.PI * 2
      const dist = Math.hypot(dx, dy)
      if (Number.isFinite(delta) && Math.abs(delta) < 1.2 && dist < this.focusRadius * 2.4 && s.isDown) {
        s.orbitDelta += delta
        this.pendingOrbitStep += delta
        s.orbitAngle = angle
        const dt = Math.max(1, t - this.prevOrbitAt)
        s.orbitSpeed = s.orbitSpeed * 0.5 + (delta / (dt / 1000)) * 0.5
      }
    }
    this.prevOrbit = angle
    this.prevOrbitAt = t
  }

  private classify(t: number): void {
    const s = this.state
    let gesture: GestureKind = 'IDLE'
    if (!s.isDown && s.flickWindow > 0) {
      gesture = 'FLICK'
    } else if (s.isDown) {
      if (s.scrubHeat > 0.36 && s.scrubCount >= 2) gesture = 'SCRUB'
      else if (this.focus && Math.abs(s.orbitDelta) > 0.85 && Math.abs(s.orbitSpeed) > 1.1) gesture = 'ORBIT'
      else if (s.holdMs > 240 && s.speed < 110) gesture = 'HOLD'
      else if (s.speed > 300) gesture = 'TRACE'
      else gesture = 'POKE'
    }
    s.activeGesture = gesture
    void t
  }

  /** Bind DOM events to the canvas. Returns an unsubscribe function. */
  attach(el: HTMLElement): () => void {
    this.detach()
    this.boundEl = el
    const pos = (e: PointerEvent): Point => {
      const rect = el.getBoundingClientRect()
      return {
        x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * (el.clientWidth || rect.width),
        y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * (el.clientHeight || rect.height),
      }
    }
    this.onDown = (e) => {
      e.preventDefault()
      const p = pos(e)
      this.begin(p.x, p.y)
      try { el.setPointerCapture(e.pointerId) } catch { /* optional */ }
    }
    this.onMove = (e) => {
      e.preventDefault()
      const p = pos(e)
      if (this.state.isDown || e.pointerType === 'mouse') this.move(p.x, p.y)
      else { this.state.x = p.x; this.state.y = p.y }
    }
    this.onUp = (e) => {
      e.preventDefault()
      const p = pos(e)
      this.end(p.x, p.y)
    }
    this.onKeyDown = (e) => {
      const s = this.state
      if (e.code === 'Space') {
        e.preventDefault()
        if (!s.isDown) this.begin(s.x, s.y)
      } else if (e.code.startsWith('Arrow')) {
        e.preventDefault()
        const step = e.shiftKey ? 34 : 14
        const dx = e.code === 'ArrowLeft' ? -step : e.code === 'ArrowRight' ? step : 0
        const dy = e.code === 'ArrowUp' ? -step : e.code === 'ArrowDown' ? step : 0
        this.move(s.x + dx, s.y + dy)
      }
    }
    this.onKeyUp = (e) => {
      if (e.code === 'Space') {
        e.preventDefault()
        this.end()
      }
    }
    el.addEventListener('pointerdown', this.onDown)
    el.addEventListener('pointermove', this.onMove)
    el.addEventListener('pointerup', this.onUp)
    el.addEventListener('pointercancel', this.onUp)
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    return () => this.detach()
  }

  detach(): void {
    const el = this.boundEl
    if (el && this.onDown) el.removeEventListener('pointerdown', this.onDown)
    if (el && this.onMove) el.removeEventListener('pointermove', this.onMove)
    if (el && this.onUp) {
      el.removeEventListener('pointerup', this.onUp)
      el.removeEventListener('pointercancel', this.onUp)
    }
    if (this.onKeyDown) window.removeEventListener('keydown', this.onKeyDown)
    if (this.onKeyUp) window.removeEventListener('keyup', this.onKeyUp)
    this.boundEl = null
  }
}

export const fingerTracker = new FingerTracker()
