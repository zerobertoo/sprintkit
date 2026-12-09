import type { RetroStage } from './views.ts'

/** What a retrospective stage allows and shows. Every stage-dependent decision reads this table instead of comparing stage names. */
export interface RetroStageRules {
  // Cards, drafts and columns can be written, edited or removed.
  canAuthorCards: boolean
  canVote: boolean
  // Vote counts are visible on the cards.
  showsVotes: boolean
  // Cards are listed from the most to the least voted.
  ranksByVotes: boolean
  showsSummary: boolean
  showsActionItems: boolean
  // Moving past this stage makes no sense on an empty board.
  requiresCardsToAdvance: boolean
}

export const RETRO_STAGE_RULES: Record<RetroStage, RetroStageRules> = {
  writing: {
    canAuthorCards: true,
    canVote: false,
    showsVotes: false,
    ranksByVotes: false,
    showsSummary: false,
    showsActionItems: false,
    requiresCardsToAdvance: true,
  },
  voting: {
    canAuthorCards: false,
    canVote: true,
    showsVotes: true,
    ranksByVotes: false,
    showsSummary: false,
    showsActionItems: false,
    requiresCardsToAdvance: false,
  },
  summary: {
    canAuthorCards: false,
    canVote: false,
    showsVotes: true,
    ranksByVotes: true,
    showsSummary: true,
    showsActionItems: false,
    requiresCardsToAdvance: false,
  },
  discussing: {
    canAuthorCards: false,
    canVote: false,
    showsVotes: true,
    ranksByVotes: true,
    showsSummary: false,
    showsActionItems: true,
    requiresCardsToAdvance: false,
  },
}
