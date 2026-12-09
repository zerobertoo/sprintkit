import type { RetroCardView, RetroColumnDef } from './views.ts'

const THEME_COUNT = 3

export interface RetroSummary {
  themes: RetroCardView[]
  totalVotes: number
  voteShare: number
  topStrength: RetroCardView | null
  topFriction: RetroCardView | null
  lead: RetroCardView | null
}

// Array.sort is stable, so cards with the same votes keep their creation order on every client.
export function rankRetroCards(cards: RetroCardView[]): RetroCardView[] {
  return [...cards].sort((first, second) => second.voteCount - first.voteCount)
}

export function buildRetroSummary(view: {
  columns: RetroColumnDef[]
  cards: RetroCardView[]
}): RetroSummary {
  const ranked = rankRetroCards(view.cards).filter(({ voteCount }) => voteCount > 0)
  const themes = ranked.slice(0, THEME_COUNT)
  const totalVotes = view.cards.reduce((total, { voteCount }) => total + voteCount, 0)
  const themeVotes = themes.reduce((total, { voteCount }) => total + voteCount, 0)

  const topOfTone = (tone: RetroColumnDef['tone']) => {
    const columnIds = new Set(
      view.columns.filter((column) => column.tone === tone).map(({ id }) => id),
    )
    return ranked.find(({ column }) => columnIds.has(column)) ?? null
  }

  return {
    themes,
    totalVotes,
    voteShare: totalVotes === 0 ? 0 : Math.round((themeVotes / totalVotes) * 100),
    topStrength: topOfTone('positive'),
    topFriction: topOfTone('negative'),
    lead: themes[0] ?? null,
  }
}
