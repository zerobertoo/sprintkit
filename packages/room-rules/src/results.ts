import { COFFEE_CARD, cardNumericValue, type RoundResults } from '@sprintkit/shared'
import type { StoredGroupResult } from './types.ts'

export function calculateResults(
  cards: readonly string[],
  votes: Record<string, string>,
): RoundResults {
  const cast = Object.values(votes)

  const distribution = cards
    .map((card) => ({ card, count: cast.filter((vote) => vote === card).length }))
    .filter((entry) => entry.count > 0)

  const numericVotes = cast.flatMap((vote) => cardNumericValue(vote) ?? [])

  const decisiveVotes = cast.filter((vote) => vote !== COFFEE_CARD)
  const consensus =
    decisiveVotes.length > 0 && decisiveVotes.every((vote) => vote === decisiveVotes[0])

  return {
    distribution,
    average: numericVotes.length > 0 ? sum(numericVotes) / numericVotes.length : null,
    median: median(numericVotes),
    consensus,
  }
}

// Rounds up so the group's value is always a card the deck offers.
export function groupValueOf(cards: readonly string[], results: RoundResults): string | null {
  if (results.median === null) return null
  const numericCards = cards
    .flatMap((card) => {
      const value = cardNumericValue(card)
      return value === null ? [] : [{ card, value }]
    })
    .sort((first, second) => first.value - second.value)
  const medianValue = results.median
  const match =
    numericCards.find(({ value }) => value >= medianValue) ?? numericCards[numericCards.length - 1]
  return match?.card ?? null
}

export function effectiveGroupValue(stored: StoredGroupResult): string | null {
  return stored.final ?? stored.value
}

export function sumGroupValues(values: (string | null)[]): number | null {
  if (values.length === 0) return null
  const numbers = values.flatMap((value) => (value === null ? [] : (cardNumericValue(value) ?? [])))
  return numbers.length === values.length ? sum(numbers) : null
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0)
}

function median(values: number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((first, second) => first - second)
  const middle = Math.floor(sorted.length / 2)
  const upper = sorted[middle] ?? 0
  const lower = sorted[middle - 1] ?? upper
  return sorted.length % 2 === 0 ? (lower + upper) / 2 : upper
}
