import { thumbs } from '@dicebear/collection'
import { createAvatar } from '@dicebear/core'

const BACKGROUND_COLORS = ['a3d9c0', 'f6c6ab', 'd3cdf0', 'ced299', 'b4d4e7', 'f5cbcd']
// Brand green, terracotta, mustard, denim, plum and violet: one family, as a team.
const BODY_COLORS = ['2f6f5e', 'c4643f', 'd79e2e', '4f7596', '8d506c', '6f66a8']

export const AVATAR_ACCESSORY = {
  none: 'none',
  headphones: 'headphones',
  glasses: 'glasses',
  hair: 'hair',
} as const

export type AvatarAccessory = (typeof AVATAR_ACCESSORY)[keyof typeof AVATAR_ACCESSORY]

export interface AvatarLook {
  bodyColor: string
  inkColor: string
  accessory: AvatarAccessory
}

// Drawn by position, so the slot the cap had stays, or everyone else would change looks.
const ACCESSORIES: AvatarAccessory[] = ['none', 'headphones', 'glasses', 'none', 'hair']

function cached<Value>(build: (seed: string) => Value): (seed: string) => Value {
  const cache = new Map<string, Value>()
  return (seed) => {
    const known = cache.get(seed)
    if (known) return known
    const value = build(seed)
    cache.set(seed, value)
    return value
  }
}

const avatarOf = (seed: string) =>
  createAvatar(thumbs, {
    seed,
    backgroundColor: BACKGROUND_COLORS,
    shapeColor: BODY_COLORS,
    radius: 50,
  })

/**
 * Draws the avatar locally, so a person's seed never leaves the browser to be fetched as an image.
 *
 * @param seed - the participant's avatar seed; the same seed always gives the same face
 * @returns a `data:` URI ready to be used as an image source
 */
export const avatarDataUriOf = cached((seed) => avatarOf(seed).toDataUri())

/** The eyes and mouth of the same avatar, to paint over a character's head. */
export const avatarFaceUriOf = cached((seed) => {
  // Thumbs picks the ink by contrast with the body, so with no body it has to be told.
  const { eyesColor, mouthColor } = avatarOf(seed).toJson().extra
  return createAvatar(thumbs, {
    seed,
    // Thumbs shifts and tilts the face per seed, which would slide it under glasses and hair.
    faceOffsetX: [0],
    faceOffsetY: [0],
    faceRotation: [0],
    shapeOffsetX: [0],
    shapeOffsetY: [0],
    shapeRotation: [0],
    backgroundColor: ['transparent'],
    shapeColor: ['transparent'],
    eyesColor: [String(eyesColor).replace('#', '')],
    mouthColor: [String(mouthColor).replace('#', '')],
  }).toDataUri()
})

function hashOf(seed: string): number {
  let hash = 0
  for (const character of seed) hash = (hash * 31 + character.charCodeAt(0)) >>> 0
  return hash
}

export const avatarLookOf = cached((seed): AvatarLook => {
  const { shapeColor, eyesColor } = avatarOf(seed).toJson().extra
  return {
    bodyColor: String(shapeColor),
    inkColor: String(eyesColor),
    accessory: ACCESSORIES[hashOf(seed) % ACCESSORIES.length] ?? AVATAR_ACCESSORY.none,
  }
})
