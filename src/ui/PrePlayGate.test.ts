import { describe, expect, it } from 'vitest'
import { GATE_COPY } from './PrePlayGate'

describe('pre-play gate copy', () => {
  it('keeps the exact two-step wording', () => {
    expect(GATE_COPY.ageEyebrow).toBe('AGE CHECK')
    expect(`${GATE_COPY.agePrefix}${GATE_COPY.ageOld} ${GATE_COPY.ageNew} ${GATE_COPY.ageSuffix}`).toBe('Are you 18+ 0+ ??')
    expect(GATE_COPY.ageBody).toBe('Relax. Legal checked—it is literally just a finger.')
    expect(GATE_COPY.ageAccept).toBe('Yes, I am 0+')
    expect(GATE_COPY.womb).toBe('Still in the womb')
    expect(GATE_COPY.wombNote).toBe('Impressive Wi-Fi in there. Tap Yes anyway.')
    expect(GATE_COPY.warningStamp).toBe('PUBLIC SERVICE WARNING')
    expect(GATE_COPY.warningTitle).toBe("Don't play this shit.")
    expect(GATE_COPY.warningBody).toBe(
      'Look at your life. Look at your choices. This game is peak dumb—you are literally about to clip nails, crack knuckles, and put googly eyes on one giant finger. Close the tab and go achieve something.',
    )
    expect(GATE_COPY.warningAccept).toBe('Play this dumb shit anyway')
    expect(GATE_COPY.warningQuit).toBe('Fair enough, I quit')
    expect(GATE_COPY.quitToast).toBe('Respect. Touch some grass.')
  })

  it('uses zero emoji or pictographic glyphs', () => {
    const allCopy = Object.values(GATE_COPY).join(' ')
    expect(allCopy).not.toMatch(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/u)
  })
})
