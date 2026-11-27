import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { sound } from '../audio/soundEngine'

/** All gate copy lives here so the no-emoji / exact-wording contract is testable. */
export const GATE_COPY = {
  agePrefix: 'Are you ',
  ageOld: '18+',
  ageNew: '0+',
  ageSuffix: '??',
  ageEyebrow: 'AGE CHECK',
  ageBody: 'Relax. Legal checked—it is literally just a finger.',
  ageAccept: 'Yes, I am 0+',
  womb: 'Still in the womb',
  wombNote: 'Impressive Wi-Fi in there. Tap Yes anyway.',
  warningStamp: 'PUBLIC SERVICE WARNING',
  warningTitle: "Don't play this shit.",
  warningBody:
    'Look at your life. Look at your choices. This game is peak dumb—you are literally about to clip nails, crack knuckles, and put googly eyes on one giant finger. Close the tab and go achieve something.',
  warningAccept: 'Play this dumb shit anyway',
  warningQuit: 'Fair enough, I quit',
  quitToast: 'Respect. Touch some grass.',
} as const

interface Props {
  onAccept: () => void
  onQuit: () => void
}

/**
 * Two separate, sequential dialogs shown before the first game entry of a
 * session. Owns its own step state; the parent simply mounts/unmounts it.
 */
export function PrePlayGate({ onAccept, onQuit }: Props) {
  const [step, setStep] = useState<1 | 2>(1)
  const [wombNote, setWombNote] = useState(false)
  const cardRef = useRef<HTMLDivElement>(null)
  const primaryRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    primaryRef.current?.focus()
  }, [step])

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onQuit()
      return
    }
    if (event.key !== 'Tab') return
    const buttons = cardRef.current?.querySelectorAll<HTMLButtonElement>('button')
    if (!buttons?.length) return
    const first = buttons[0]
    const last = buttons[buttons.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  // Dialog 1 — the crossed-out age check.
  if (step === 1) {
    return (
      <div className="gate-backdrop" role="presentation" onKeyDown={handleKeyDown}>
        <div
          key="age"
          ref={cardRef}
          className="gate-card"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gate-age-title"
          aria-describedby="gate-age-copy"
        >
          <p className="gate-eyebrow">{GATE_COPY.ageEyebrow}</p>
          <h2 className="gate-headline" id="gate-age-title">
            {GATE_COPY.agePrefix}
            <span className="gate-age">
              <span className="age-old" aria-hidden="true"><s>{GATE_COPY.ageOld}</s></span>
              <span className="age-new">{GATE_COPY.ageNew}</span>
            </span>
            {' '}{GATE_COPY.ageSuffix}
          </h2>
          <p className="gate-copy" id="gate-age-copy">{GATE_COPY.ageBody}</p>
          {wombNote && (
            <p className="gate-note" role="status">{GATE_COPY.wombNote}</p>
          )}
          <div className="gate-actions">
            <button
              ref={primaryRef}
              className="pill solid"
              onClick={() => {
                sound.playSnap()
                setStep(2)
              }}
            >
              {GATE_COPY.ageAccept}
            </button>
            <button
              className="pill"
              aria-expanded={wombNote}
              onClick={() => setWombNote((shown) => !shown)}
            >
              {GATE_COPY.womb}
            </button>
          </div>
        </div>
      </div>
    )
  }

  // Dialog 2 — a completely separate warning card.
  return (
    <div className="gate-backdrop" role="presentation" onKeyDown={handleKeyDown}>
      <div
        key="warning"
        ref={cardRef}
        className="gate-card gate-card--warning"
        role="dialog"
        aria-modal="true"
        aria-labelledby="gate-warning-title"
        aria-describedby="gate-warning-copy"
      >
        <span className="gate-stamp">{GATE_COPY.warningStamp}</span>
        <h2 className="gate-headline" id="gate-warning-title">{GATE_COPY.warningTitle}</h2>
        <p className="gate-copy gate-copy--warning" id="gate-warning-copy">{GATE_COPY.warningBody}</p>
        <div className="gate-actions">
          <button
            ref={primaryRef}
            className="pill solid"
            onClick={() => {
              sound.playPressStart()
              onAccept()
            }}
          >
            {GATE_COPY.warningAccept}
          </button>
          <button className="pill" onClick={onQuit}>{GATE_COPY.warningQuit}</button>
        </div>
      </div>
    </div>
  )
}
