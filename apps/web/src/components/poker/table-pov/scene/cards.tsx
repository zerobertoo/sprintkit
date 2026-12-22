import type { ParticipantView, PokerRoomView } from '@sprintkit/shared'
import { isParticipantInTurn } from '../../../../lib/group-turn.ts'
import { type ExtremeCards, extremeKindOf } from '../../../../lib/round.ts'
import { TABLE_HEIGHT } from '../../../../lib/table-pov/camera.ts'
import { type PovSeat, TABLE_CARD_WIDTH } from '../../../../lib/table-pov/seating.ts'
import { cardPaletteFor } from '../../../../lib/table3d/card-textures.ts'
import { useThemeStore } from '../../../../stores/theme-store.ts'
import { SeatCard3d } from '../../table3d/seat-card-3d.tsx'
import { useCardTextures } from '../../table3d/use-card-textures.ts'
import type { MotionFlag } from './frame-driver.tsx'
import { Hand, type HandProps } from './hand.tsx'

export interface CardsProps {
  view: PokerRoomView
  // Viewer first, in the order of the seats.
  players: ParticipantView[]
  seats: PovSeat[]
  votes: Record<string, string> | null
  extremes: ExtremeCards | null
  calm: boolean
  motion: MotionFlag
  hand: Omit<HandProps, 'textures' | 'cards' | 'calm' | 'motion' | 'count' | 'selected'>
}

/** Every card of the round: the ones lying on the table and the ones in the viewer's hand. */
export function Cards({ view, players, seats, votes, extremes, calm, motion, hand }: CardsProps) {
  const dark = useThemeStore((state) => state.dark)
  const textures = useCardTextures(dark, view.cards)
  const outlineColor = cardPaletteFor(dark).outline

  return (
    <>
      <group position={[0, TABLE_HEIGHT, 0]}>
        {players.map((participant, index) => {
          const seat = seats[index]
          if (!seat) return null
          const vote = votes?.[participant.id]
          const isViewer = participant.id === view.viewerId
          return (
            <SeatCard3d
              key={participant.id}
              position={{ x: seat.card[0], z: seat.card[2] }}
              width={TABLE_CARD_WIDTH}
              present={participant.hasVoted && isParticipantInTurn(view, participant)}
              vote={vote}
              revealed={votes !== null}
              index={index}
              seatCount={players.length}
              extreme={extremeKindOf(vote, extremes) !== null}
              isViewer={isViewer}
              ownVote={isViewer ? view.viewerVote : null}
              calm={calm}
              textures={textures}
              outlineColor={outlineColor}
              onAnimatingFrame={() => {
                motion.moving = true
              }}
            />
          )
        })}
      </group>
      <Hand
        {...hand}
        count={players.length}
        cards={view.cards}
        selected={view.viewerVote}
        calm={calm}
        motion={motion}
        textures={textures}
      />
    </>
  )
}
