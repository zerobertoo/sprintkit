import { MOTION } from './motion/tokens.ts'

interface SeatExitInput {
  stillSeated: boolean
  calm: boolean
}

// Seats are split into lists per side and renumbered as people come and go, so a seat can leave one list while its person stays at the table.
export function seatExitMotion({ stillSeated, calm }: SeatExitInput) {
  return {
    opacity: 0,
    scale: stillSeated || calm ? 1 : 0.6,
    duration: stillSeated ? 0 : MOTION.duration.fade,
  }
}
