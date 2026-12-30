import { RETRO_VOTE_LIMIT, type RetroCardView } from '@sprintkit/shared'

export function votesLeft(cards: RetroCardView[], limit = RETRO_VOTE_LIMIT): number {
  const used = cards.filter(({ voted }) => voted).length
  return Math.max(0, limit - used)
}

export function canVoteOn(card: RetroCardView, remaining: number): boolean {
  return card.voted || remaining > 0
}
