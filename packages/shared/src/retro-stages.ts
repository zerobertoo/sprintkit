import type { RetroStage } from './views.ts'

// Stage-dependent decisions read this table instead of comparing stage names.
export interface RetroStageRules {
  // Also gates drafts and column edits.
  canAuthorCards: boolean
  canVote: boolean
  showsVotes: boolean
  ranksByVotes: boolean
  showsSummary: boolean
  showsActionItems: boolean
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
