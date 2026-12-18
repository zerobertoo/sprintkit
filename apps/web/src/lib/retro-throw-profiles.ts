import type { RetroThrowKind } from '@sprintkit/shared'

interface ThrowBurst {
  particleCount: number
  spread: number
  startVelocity: number
  scalar: number
  colorTokens: string[]
}

interface ThrowProfile {
  travelSeconds: number
  flight: 'glide' | 'lob'
  spinDegrees: number
  // A tomato flattens and grows as it hits, instead of just fading out.
  splatsOnArrival: boolean
  // A plane enters from a side edge; everything else is lobbed from the bottom.
  entersFromSide: boolean
  burst: ThrowBurst | null
}

export const THROW_PROFILES: Record<RetroThrowKind, ThrowProfile> = {
  'paper-plane': {
    travelSeconds: 2.2,
    flight: 'glide',
    spinDegrees: 0,
    splatsOnArrival: false,
    entersFromSide: true,
    burst: null,
  },
  'paper-ball': {
    travelSeconds: 0.9,
    flight: 'lob',
    spinDegrees: 720,
    splatsOnArrival: false,
    entersFromSide: false,
    burst: null,
  },
  tomato: {
    travelSeconds: 0.8,
    flight: 'lob',
    spinDegrees: 540,
    splatsOnArrival: true,
    entersFromSide: false,
    burst: {
      particleCount: 18,
      spread: 360,
      startVelocity: 14,
      scalar: 0.7,
      colorTokens: ['--danger'],
    },
  },
  confetti: {
    travelSeconds: 0.7,
    flight: 'lob',
    spinDegrees: 0,
    splatsOnArrival: false,
    entersFromSide: false,
    burst: {
      particleCount: 50,
      spread: 70,
      startVelocity: 30,
      scalar: 1,
      colorTokens: ['--primary', '--olive', '--avatar-mint', '--avatar-peach', '--danger'],
    },
  },
}
