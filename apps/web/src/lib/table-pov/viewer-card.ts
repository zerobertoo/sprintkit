import { seatCardDepth } from '../table3d/seat-card-layout.ts'
import { povFov, povPose, TABLE_HEIGHT } from './camera.ts'
import { HAND_CARD_ASPECT, handLayout, handLift } from './hand-layout.ts'
import { type PovSeat, povSeats, TABLE_CARD_WIDTH } from './seating.ts'

// Room for the check mark that sits on top of the chosen card.
const CLEARANCE_PX = 14
// Past this the card would read as belonging to whoever sits across.
const NEAREST_TO_CENTRE = 0.2

interface Stage {
  width: number
  height: number
}

/**
 * The hand is sized in pixels and the lens stops narrowing on wide stages, so on a short, wide one
 * the hand covers the viewer's card. Only then is that card moved further in.
 *
 * @returns the seats of `povSeats`, with the viewer's card clear of the hand
 */
export function povSeatsOnStage(count: number, stage: Stage, deckSize: number): PovSeat[] {
  const seats = povSeats(count)
  const [viewer, ...colleagues] = seats
  if (!viewer || stage.width <= 0 || stage.height <= 0) return seats

  const hand = handLayout(deckSize, stage)
  const lift = handLift({ ...hand, chosen: true, raised: false, lowered: false })
  const handTop =
    Math.min(...hand.cards.map((card) => card.y)) - (hand.cardWidthPx * HAND_CARD_ASPECT) / 2 - lift

  const { position, pitch } = povPose(count)
  const halfTan = Math.tan((povFov(count, stage.width / stage.height) * Math.PI) / 360)
  // How far from the centre the card can lie with its near edge at a given height on screen.
  const depthShowingAt = (screenY: number) => {
    const rise = (1 - (2 * screenY) / stage.height) * halfTan
    const back =
      ((TABLE_HEIGHT - position[1]) * (rise * Math.sin(pitch) - Math.cos(pitch))) /
      (Math.sin(pitch) + rise * Math.cos(pitch))
    return position[2] + back - seatCardDepth(TABLE_CARD_WIDTH) / 2
  }

  const [x, y, z] = viewer.card
  if (z <= depthShowingAt(handTop)) return seats
  const moved = Math.max(NEAREST_TO_CENTRE, depthShowingAt(handTop - CLEARANCE_PX))
  return [{ ...viewer, card: [x, y, Math.min(z, moved)] }, ...colleagues]
}
