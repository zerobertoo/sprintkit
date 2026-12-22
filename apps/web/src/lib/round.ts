import { COFFEE_CARD, UNSURE_CARD } from '@sprintkit/shared'

export interface ExtremeCards {
  lowest: string
  highest: string
}

// Only meaningful cards count: "?" and the coffee break say nothing about size.
export function extremeKindOf(
  vote: string | undefined,
  extremes: ExtremeCards | null,
): 'lowest' | 'highest' | null {
  if (!vote || !extremes) return null
  if (vote === extremes.lowest) return 'lowest'
  if (vote === extremes.highest) return 'highest'
  return null
}

export function findExtremeCards(
  order: readonly string[],
  votes: Record<string, string>,
): ExtremeCards | null {
  const positions = Object.values(votes)
    .filter((card) => card !== UNSURE_CARD && card !== COFFEE_CARD)
    .map((card) => order.indexOf(card))
    .filter((position) => position >= 0)
  if (positions.length === 0) return null

  const lowest = order[Math.min(...positions)]
  const highest = order[Math.max(...positions)]
  if (lowest === undefined || highest === undefined || lowest === highest) return null
  return { lowest, highest }
}
