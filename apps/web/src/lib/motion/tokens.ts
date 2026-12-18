// Named by role, in seconds, so every animated piece of the room shares one vocabulary.
export const MOTION = {
  duration: {
    fade: 0.2,
    pop: 0.3,
    // A reaction bubble rising from a seat.
    rise: 1.6,
    // One breath of the ambient life.
    drift: 4,
  },
  spring: {
    pop: { type: 'spring', stiffness: 380, damping: 18 },
    settle: { type: 'spring', stiffness: 190, damping: 19 },
  },
} as const
