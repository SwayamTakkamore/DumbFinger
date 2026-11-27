import { chapterForLevel } from './chapters'
import { toolForMechanic } from './tools'
import type { LevelConfig, MechanicKey } from '../types/game'

type Params = LevelConfig['params']

function seed(
  id: number,
  title: string,
  mechanic: MechanicKey,
  verb: string,
  instruction: string,
  hint: string,
  params: Params = {},
): LevelConfig {
  const chapter = chapterForLevel(id)
  const isBoss = id % 10 === 0
  const chapterIndex = ((id - 1) % 10) + 1
  const scale = 100 + (id - 1) * 12 + (isBoss ? 80 : 0)
  const timeLimit = id === 49 ? 0 : id === 50 ? 120 : (isBoss ? 90 : 54 + chapterIndex * 3)
  return {
    id,
    chapter: chapter.id,
    chapterIndex,
    title,
    verb,
    instruction,
    hint,
    accent: chapter.accent,
    mechanic,
    tool: toolForMechanic(mechanic),
    params: { ...params, chapter: chapter.id },
    thresholds: {
      one: Math.round(scale * 0.45),
      two: Math.round(scale * 0.72),
      three: scale,
    },
    timeLimit,
    isBoss,
  }
}

export const LEVELS: LevelConfig[] = [
  seed(1, 'Nail Clipper', 'nail-clipper', 'CLIP', 'Clip the glowing nail marks with a clean snip.', 'Shard + squish + happy wiggle. No pain here.', { hits: 4 }),
  seed(2, 'Cuticle Push', 'cuticle-push', 'PUSH', 'Press each cuticle marker until it tucks away.', 'The finger leans into every gentle push.', { hits: 3 }),
  seed(3, 'Nail File Finish', 'nail-file', 'FILE', 'Smooth the nail using quick file strokes.', 'Roughness melts away with a tiny shiver.', { hits: 3 }),
  seed(4, 'Cuticle Cream', 'cuticle-cream', 'CREAM', 'Dab cream onto every cuticle ring.', 'Softness is a springy little squish.', { hits: 3 }),
  seed(5, 'Bubble Hand Wash', 'bubble-wash', 'WASH', 'Scrub away dirt and pop up bubbles.', 'Clean nail, foamy pad, zero grit.', { hits: 5 }),
  seed(6, 'Lotion Massage', 'lotion-massage', 'MASSAGE', 'Massage the joint, pad and base of the finger.', 'Tickles send a wobble down every phalanx.', { hits: 6 }),
  seed(7, 'Hangnail Catch', 'hangnail-snip', 'SNIP', 'Catch the hangnail carefully — the bed is sensitive.', 'A slip gives a sharp recoil and an ouch!', { hits: 2 }),
  seed(8, 'Polish Paint', 'polish-paint', 'PAINT', 'Paint the nail with fast, confident strokes.', 'Each brush stroke changes the nail colour.', { hits: 3 }),
  seed(9, 'Crystal Nail Art', 'crystal-art', 'BEDAZZLE', 'Place every crystal on the glowing nail.', 'Tiny gems stack into a ridiculous sparkle.', { hits: 4 }),
  seed(10, 'Spa Day Sovereign', 'spa-finale', 'SPA', 'Combine wash, cream, polish and massage.', 'Boss: the full royal spa treatment.', { hits: 8 }),

  seed(11, 'Knuckle Cracker', 'knuckle-crack', 'CRACK', 'Tap each knuckle marker for a satisfying crack.', 'Crack + lean + instant spring recoil.', { hits: 4 }),
  seed(12, 'Splinter Rescue', 'splinter-rescue', 'PULL', 'Pull every splinter from the finger pad.', 'Tweezers always get the little invader.', { hits: 4 }),
  seed(13, 'Bandage Wrap', 'bandage-wrap', 'WRAP', 'Wrap the marked cuts with fresh bandages.', 'A soft squish seals each wrap.', { hits: 4 }),
  seed(14, 'Stitch Studio', 'stitch-studio', 'STITCH', 'Close each cut with neat, quick stitches.', 'Every stitch leaves a visible line.', { hits: 5 }),
  seed(15, 'Splint & Cast', 'splint-cast', 'CAST', 'Stabilise the joint with a cast and splint.', 'Bandages and plaster respond on contact.', { hits: 4 }),
  seed(16, 'Thermometer Tap', 'thermometer-tap', 'TAP', 'Tap the pad to check the reading.', 'Every tap sends a warm pulse through the finger.', { hits: 4 }),
  seed(17, 'Pulse Check', 'pulse-check', 'PULSE', 'Find the pulse at the base and joint.', 'Thumps bloom as floating emotes.', { hits: 5 }),
  seed(18, 'Deep Freeze', 'deep-freeze', 'FREEZE', 'Freeze the tip, shaft and joint.', 'Frost creeps across the phalanges instantly.', { hits: 6 }),
  seed(19, 'Energy Zap', 'energy-zap', 'ZAP', 'Zap the marked zones to charge the finger.', 'Flash, bend and a bright electric emote.', { hits: 6 }),
  seed(20, 'Operating Theater', 'operating-theater', 'OPERATE', 'Perform the whole ridiculous procedure.', 'Boss: incision, suture, dressing and X-ray.', { hits: 8 }),

  seed(21, 'Rubber Stretch', 'rubber-stretch', 'STRETCH', 'Pull the tip and shaft into long rubber shapes.', 'Stretch follows the direction of your flick.', { hits: 5 }),
  seed(22, 'Gravity Boot', 'gravity-boot', 'STOMP', 'Stomp the joints under impossible gravity.', 'Heavy taps squash then rebound.', { hits: 5 }),
  seed(23, 'Elastic Snap', 'elastic-snap', 'SNAP', 'Snap the stretched tip back into place.', 'A bright boing and a spring-loaded bend.', { hits: 5 }),
  seed(24, 'Friction Fire', 'friction-fire', 'RUB', 'Rub the pad and shaft until they glow warm.', 'Sunburn warmth rises with every scrub.', { hits: 5 }),
  seed(25, 'Bubble Levitation', 'bubble-levitation', 'LIFT', 'Use bubbles to float the finger upward.', 'Bounce energy accumulates with each lift.', { hits: 5 }),
  seed(26, 'Magnet Pull', 'magnet-pull', 'ATTRACT', 'Draw the tip and joint toward the magnet.', 'Pull direction follows your motion.', { hits: 5 }),
  seed(27, 'Ice Skate', 'ice-skate', 'GLIDE', 'Glide across the frozen pad and knuckle.', 'Each glide adds a thin crystal frost.', { hits: 5 }),
  seed(28, 'Boing Bounce', 'boing-bounce', 'BOING', 'Bounce the finger pad as high as you can.', 'Big bounces squash the finger flat first.', { hits: 5 }),
  seed(29, 'Pendulum Tap', 'pendulum-tap', 'TAP', 'Tap in time with the swinging pendulum.', 'Left and right taps bend opposite ways.', { hits: 5 }),
  seed(30, 'Quantum Collider', 'quantum-collider', 'COLLIDE', 'Collide every marked zone with pure energy.', 'Boss: four zones, maximum chaos.', { hits: 8 }),

  seed(31, 'Googly Eyes', 'googly-eyes', 'STICK', 'Stick googly eyes onto the fingertip.', 'The finger emotes every time they wobble.', { hits: 3 }),
  seed(32, 'Mustache Studio', 'mustache-studio', 'STICK', 'Give the finger a magnificent moustache.', 'Classy wiggles are mandatory.', { hits: 3 }),
  seed(33, 'Crown Fitting', 'crown-fitting', 'PLACE', 'Fit the crown onto the royal fingertip.', 'A golden sparkle lands with every placement.', { hits: 4 }),
  seed(34, 'Midas Touch', 'midas-touch', 'GILD', 'Turn the whole finger into gold.', 'The plating sweeps from tip to base.', { hits: 6 }),
  seed(35, 'Moss Garden', 'moss-garden', 'BLOOM', 'Grow moss blooms on every exposed joint.', 'Leaves pop and the finger wiggles happily.', { hits: 6 }),
  seed(36, 'Muscle Pump', 'muscle-pump', 'FLEX', 'Pump the finger into a tiny bodybuilder.', 'Flexes bounce and thicken the shaft.', { hits: 5 }),
  seed(37, 'Tattoo Parlour', 'tattoo-parlour', 'INK', 'Ink the nail and pad with bright designs.', 'Fresh ink flashes on contact.', { hits: 5 }),
  seed(38, 'Cyber Upgrade', 'cyber-upgrade', 'UPGRADE', 'Drill cyber panels into the finger.', 'Each upgrade crackles with a zap.', { hits: 6 }),
  seed(39, 'Disco Nail Lights', 'disco-lights', 'FLASH', 'Flash the nail and tip like a dance floor.', 'Colour changes alternate with electric sparks.', { hits: 5 }),
  seed(40, 'Fashion Finale', 'fashion-finale', 'SHOW', 'Crown, gem, gild and bloom the final look.', 'Boss: every style trick at once.', { hits: 8 }),

  seed(41, 'Moon Petting', 'moon-petting', 'PET', 'Pet the soft moonlit finger until it purrs.', 'Tiny tickles make the tip wobble.', { hits: 5 }),
  seed(42, 'Star Map', 'star-map', 'CHART', 'Chart stars across the nail and shaft.', 'Each star paints a new constellation.', { hits: 5 }),
  seed(43, 'Comet Flick', 'comet-flick', 'FLICK', 'Flick comets away from the fingertip.', 'Directional bends launch each comet.', { hits: 5 }),
  seed(44, 'Gravity Orbit', 'gravity-orbit', 'ORBIT', 'Place rings that keep the finger in orbit.', 'Rings slide onto the joints instantly.', { hits: 5 }),
  seed(45, 'Solar Scrub', 'solar-scrub', 'SCRUB', 'Scrub solar dust from nail and pad.', 'Warm sunburn fades under polish.', { hits: 5 }),
  seed(46, 'Portal Pinch', 'portal-pinch', 'PINCH', 'Pinch open portals at tip and cuticle.', 'Portals stretch the finger wonderfully.', { hits: 5 }),
  seed(47, 'Black Hole Dodge', 'blackhole-dodge', 'DODGE', 'Dodge the gravity well at the last second.', 'Quick bends fling the finger clear.', { hits: 5 }),
  seed(48, 'Aurora Weave', 'aurora-weave', 'WEAVE', 'Weave aurora ribbons into the nail and shaft.', 'Every thread adds gems and colour.', { hits: 5 }),
  seed(49, 'Ultimate Finger Sandbox', 'sandbox-toolbelt', 'TOOLBELT', 'Switch tools on the belt and use them all.', 'Interactive in-canvas tool belt: no rules.', { hits: 8 }),
  seed(50, 'Ascension of the Finger', 'finger-ascension', 'ASCEND', 'Complete the final cosmic transformation.', 'Boss finale: wonder, orbit, aurora, gold, ascend.', { hits: 10 }),
]

export const LEVEL_BY_ID: Record<number, LevelConfig> = LEVELS.reduce(
  (acc, level) => {
    acc[level.id] = level
    return acc
  },
  {} as Record<number, LevelConfig>,
)

export const levelsForChapter = (chapter: LevelConfig['chapter']): LevelConfig[] =>
  LEVELS.filter((level) => level.chapter === chapter)

export const MAX_STARS = LEVELS.length * 3
