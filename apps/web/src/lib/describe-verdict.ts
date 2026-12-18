import { COFFEE_CARD, easterEggOfRevealedRound, type RevealedRoomView } from '@sprintkit/shared'
import type { Copy } from './i18n/en.ts'

export interface Verdict {
  title: string
  detail: string
}

export function describeVerdict(view: RevealedRoomView, copy: Copy): Verdict {
  if (view.results.distribution.length === 0) {
    return { title: copy.results.noVotes, detail: copy.results.divergenceDetail }
  }

  const easterEgg = easterEggOfRevealedRound(view)
  if (easterEgg === 'nobody-knows') {
    return { title: copy.results.nobodyKnowsTitle, detail: copy.results.nobodyKnowsDetail }
  }
  if (easterEgg === 'unanimous') {
    return { title: copy.room.consensus, detail: copy.results.unanimousDetail }
  }
  if (view.results.consensus) {
    // The coffee break is not an estimate, so "everyone" would be false when somebody asked for one.
    const coffeeVotes = Object.values(view.votes).filter((card) => card === COFFEE_CARD).length
    const estimate = view.results.distribution.find((entry) => entry.card !== COFFEE_CARD)
    if (coffeeVotes > 0 && estimate) {
      return {
        title: copy.room.consensus,
        detail: copy.results.consensusWithCoffee(estimate.card, coffeeVotes),
      }
    }
    return { title: copy.room.consensus, detail: copy.results.consensusDetail }
  }
  return { title: copy.room.divergence, detail: copy.results.divergenceDetail }
}
