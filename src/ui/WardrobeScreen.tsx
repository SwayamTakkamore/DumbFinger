import type { CSSProperties } from 'react'
import { ArrowLeft, Check, Lock, Sparkles } from 'lucide-react'
import { SKINS } from '../data/skins'
import { isSkinUnlocked, totalStars } from '../game/progress'
import type { SaveData } from '../types/game'

interface Props {
  save: SaveData
  onEquip: (id: string) => void
  onExit: () => void
}

const DETAIL_NAMES: Record<string, string> = {
  freckles: 'Soft freckles',
  circuit: 'Circuit traces',
  filigree: 'Golden filigree',
  hatch: 'Ink hatching',
  sparkle: 'Candy sparkle',
  panel: 'Armored panels',
  facet: 'Crystal facets',
  stars: 'Starfield',
}

export function WardrobeScreen({ save, onEquip, onExit }: Props) {
  const stars = totalStars(save)
  return (
    <div className="wardrobe-screen">
      <header className="top-bar map-top">
        <button className="text-link" onClick={onExit}><ArrowLeft size={16} /> Back</button>
        <div className="brand-mark"><span className="brand-dot" /> THE WARDROBE</div>
        <div className="top-actions"><span className="star-total"><Sparkles size={15} /> {stars} stars</span></div>
      </header>

      <main className="wardrobe-main">
        <div className="wardrobe-intro">
          <p className="kicker">Dress the digit</p>
          <h1>Eight fingertips,<br /><em>endless personalities.</em></h1>
          <p>Collect stars to unlock new skins. Every texture is drawn live — no paint, no sprites, just light and geometry.</p>
        </div>

        <div className="skin-grid">
          {SKINS.map((skin) => {
            const unlocked = isSkinUnlocked(save, skin.id)
            const equipped = save.skin === skin.id
            return (
              <button
                key={skin.id}
                className={`skin-card ${unlocked ? '' : 'locked'} ${equipped ? 'equipped' : ''}`}
                style={{ '--skin-a': skin.base[0], '--skin-b': skin.base[1], '--skin-nail': skin.nail[0], '--skin-trail': skin.trail } as CSSProperties}
                onClick={() => unlocked && onEquip(skin.id)}
                disabled={!unlocked}
                aria-label={`${skin.name}${unlocked ? '' : `, requires ${skin.unlockStars} stars`}`}
              >
                <div className="skin-preview" aria-hidden="true">
                  <div className="preview-finger">
                    <div className="preview-nail" />
                    <div className="preview-crease one" />
                    <div className="preview-crease two" />
                  </div>
                  <span className="preview-ring" />
                </div>
                <div className="skin-meta">
                  <div className="skin-name-row">
                    <h2>{skin.name}</h2>
                    {equipped && <span className="equipped-badge"><Check size={13} /> EQUIPPED</span>}
                    {!unlocked && <span className="locked-badge"><Lock size={13} /> {skin.unlockStars} ★</span>}
                  </div>
                  <p>{skin.description}</p>
                  <span className="skin-detail">{DETAIL_NAMES[skin.detail] ?? skin.detail}</span>
                </div>
              </button>
            )
          })}
        </div>
      </main>
    </div>
  )
}
