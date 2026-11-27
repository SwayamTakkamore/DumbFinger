import { useMemo, useState, type CSSProperties } from 'react'
import { ArrowLeft, Compass, Lock, Star } from 'lucide-react'
import { CHAPTERS } from '../data/chapters'
import { LEVELS, LEVEL_BY_ID } from '../data/levels'
import { isLevelUnlocked, totalStars } from '../game/progress'
import type { ChapterId, SaveData } from '../types/game'

interface Props {
  save: SaveData
  onSelectLevel: (id: number) => void
  onToggleExplorer: () => void
  onExit: () => void
}

interface FingerPath {
  id: ChapterId
  name: string
  base: [number, number]
  tip: [number, number]
  bend: [number, number]
}

const FINGERS: FingerPath[] = [
  { id: 'care', name: 'Care', base: [126, 262], tip: [46, 128], bend: [80, 196] },
  { id: 'medical', name: 'Medical', base: [161, 233], tip: [148, 52], bend: [159, 142] },
  { id: 'physics', name: 'Physics', base: [198, 232], tip: [206, 38], bend: [202, 132] },
  { id: 'style', name: 'Style', base: [235, 240], tip: [262, 55], bend: [248, 140] },
  { id: 'cosmic', name: 'Cosmic', base: [269, 252], tip: [322, 104], bend: [298, 178] },
]

const START: Record<ChapterId, number> = { care: 1, medical: 11, physics: 21, style: 31, cosmic: 41 }

function bezier(a: number, b: number, c: number, t: number): number {
  const u = 1 - t
  return u * u * a + 2 * u * t * b + t * t * c
}

function nodePoint(finger: FingerPath, i: number) {
  const t = 0.13 + (i / 9) * 0.84
  return {
    x: bezier(finger.base[0], finger.bend[0], finger.tip[0], t),
    y: bezier(finger.base[1], finger.bend[1], finger.tip[1], t),
  }
}

export function HandMapScreen({ save, onSelectLevel, onToggleExplorer, onExit }: Props) {
  const [selected, setSelected] = useState(1)
  const [hovered, setHovered] = useState<number | null>(null)
  const stars = totalStars(save)
  const detailId = hovered ?? selected
  const detail = LEVEL_BY_ID[detailId]
  const detailChapter = CHAPTERS.find((c) => c.id === detail.chapter) ?? CHAPTERS[0]

  const chapterProgress = useMemo(() => CHAPTERS.map((chapter) => {
    const ids = LEVELS.filter((l) => l.chapter === chapter.id)
    return {
      chapter,
      earned: ids.reduce((sum, l) => sum + (save.stars[l.id] ?? 0), 0),
      complete: ids.filter((l) => (save.stars[l.id] ?? 0) > 0).length,
    }
  }), [save.stars])

  return (
    <div className="map-screen">
      <header className="top-bar map-top">
        <button className="text-link" onClick={onExit}><ArrowLeft size={16} /> Title</button>
        <div className="brand-mark"><span className="brand-dot" /> THE HAND MAP</div>
        <div className="top-actions">
          <span className="star-total"><Star size={15} fill="currentColor" /> {stars}</span>
          <button
            className={`toggle ${save.explorer ? 'on' : ''}`}
            onClick={onToggleExplorer}
            aria-pressed={save.explorer}
            aria-label="Explorer Mode"
          >
            <Compass size={15} /> Explorer Mode {save.explorer ? 'ON' : 'OFF'}
          </button>
        </div>
      </header>

      <div className="map-body">
        <section className="hand-panel" aria-label="Anatomical hand level map">
          <svg viewBox="0 0 370 400" className="hand-svg" role="group" aria-label="Five fingers, ten levels each">
            <path
              d="M114 260 C104 234 110 210 124 198 L126 150 C127 132 139 124 151 128 C162 132 165 144 164 158 L166 212 L168 138 C168 119 179 112 190 113 C201 114 206 124 205 140 L204 216 L208 132 C209 114 220 108 231 112 C241 116 244 126 242 143 L238 224 L248 158 C250 141 261 135 271 140 C281 145 282 156 278 172 L266 258 C262 292 242 318 208 328 L166 330 C132 328 112 302 114 260 Z"
              fill="none"
              stroke="rgba(242,239,233,0.28)"
              strokeWidth="1"
            />
            <path d="M132 292c22 12 62 14 86 4" fill="none" stroke="rgba(242,239,233,0.10)" strokeWidth="1" strokeLinecap="round" />
            <path d="M139 308c18 9 46 10 64 3" fill="none" stroke="rgba(242,239,233,0.07)" strokeWidth="1" strokeLinecap="round" />

            {FINGERS.map((finger) => {
              const chapter = CHAPTERS.find((c) => c.id === finger.id)!
              const d = `M${finger.base[0]} ${finger.base[1]} Q${finger.bend[0]} ${finger.bend[1]} ${finger.tip[0]} ${finger.tip[1]}`
              return (
                <g key={finger.id}>
                  <path d={d} fill="none" stroke={chapter.accent} strokeOpacity="0.55" strokeWidth="1" strokeLinecap="round" />
                  {Array.from({ length: 10 }, (_, i) => {
                    const id = START[finger.id] + i
                    const p = nodePoint(finger, i)
                    const unlocked = isLevelUnlocked(save, id)
                    const earned = save.stars[id] ?? 0
                    const isSelected = detailId === id
                    return (
                      <g
                        key={id}
                        role="button"
                        tabIndex={0}
                        aria-label={`Level ${id}: ${LEVEL_BY_ID[id].title}${earned ? `, ${earned} stars` : ''}${unlocked ? '' : ', locked'}`}
                        className={`map-node ${unlocked ? '' : 'locked'} ${isSelected ? 'selected' : ''}`}
                        pointerEvents="all"
                        onMouseEnter={() => setHovered(id)}
                        onMouseLeave={() => setHovered(null)}
                        onFocus={() => setHovered(id)}
                        onBlur={() => setHovered(null)}
                        onClick={() => {
                          setSelected(id)
                          if (unlocked) onSelectLevel(id)
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            setSelected(id)
                            if (unlocked) onSelectLevel(id)
                          }
                        }}
                        style={{ '--accent': chapter.accent } as CSSProperties}
                      >
                        <circle cx={p.x} cy={p.y} r="9" fill="transparent" />
                        <circle cx={p.x} cy={p.y} r={earned ? 7 : 5.5} fill={unlocked ? chapter.accent : '#2b2f3e'} fillOpacity={unlocked ? (earned ? 0.95 : 0.42) : 0.6} stroke={isSelected ? '#f2efe9' : 'none'} strokeWidth="1.6" />
                        {earned > 0 && <circle cx={p.x} cy={p.y} r="2.4" fill="#0c0c0e" fillOpacity="0.75" />}
                        {!unlocked && <path d={`M${p.x - 2.5} ${p.y + 1}v-3a2.5 2.5 0 0 1 5 0v3`} fill="none" stroke="#7e7d86" strokeWidth="1.2" />}
                        <title>{`${id}. ${LEVEL_BY_ID[id].title}`}</title>
                      </g>
                    )
                  })}
                  <text x={finger.tip[0] + (finger.id === 'care' || finger.id === 'cosmic' ? -18 : 14)} y={finger.tip[1] - 12} fill={chapter.accent} fontSize="9" letterSpacing="2" opacity="0.75">{chapter.name}</text>
                </g>
              )
            })}
          </svg>
        </section>

        <aside className="map-side">
          <div className="level-detail" style={{ '--accent': detailChapter.accent } as CSSProperties}>
            <div className="detail-top">
              <span className="detail-number">{String(detail.id).padStart(2, '0')}</span>
              <span className="detail-chapter" style={{ color: detailChapter.accent }}>{detailChapter.name} CHAPTER</span>
            </div>
            <h2>{detail.title}</h2>
            <p className="detail-verb">{detail.verb.toUpperCase()}</p>
            <p className="detail-instruction">{detail.instruction}</p>
            <p className="detail-hint">{detail.hint}</p>
            {isLevelUnlocked(save, detail.id) ? (
              <button className="pill solid" onClick={() => onSelectLevel(detail.id)}>Play this level →</button>
            ) : (
              <button className="pill locked" disabled><Lock size={15} /> Clear level {detail.id - 1} first</button>
            )}
          </div>

          <div className="chapter-list">
            {chapterProgress.map(({ chapter, earned, complete }) => (
              <div className="chapter-row" key={chapter.id} style={{ '--accent': chapter.accent } as CSSProperties}>
                <span className="chapter-row-glyph">{chapter.glyph}</span>
                <div className="chapter-row-copy"><strong>{chapter.name}</strong><small>{chapter.subtitle}</small></div>
                <span className="chapter-row-progress">{earned}<small>/30 ★</small></span>
                <span className="chapter-row-dots">{Array.from({ length: 10 }, (_, i) => <i key={i} className={i < complete ? 'on' : ''} />)}</span>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  )
}
