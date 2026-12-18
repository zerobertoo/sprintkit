import type { ReactionSentEvent } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { addBubble, MAX_LIVE_BUBBLES, removeBubble } from './reaction-bubbles.ts'

function event(id: string, participantId = 'p1', kind: ReactionSentEvent['kind'] = 'love') {
  return { id, participantId, kind }
}

describe('addBubble', () => {
  it('shows two reactions of the same kind from one seat as two bubbles', () => {
    const live = addBubble(
      addBubble([], event('a'), () => 0.5),
      event('b'),
      () => 0.5,
    )
    expect(live.map(({ id }) => id)).toEqual(['a', 'b'])
  })

  it('ignores an event whose id is already on screen', () => {
    const once = addBubble([], event('a'), () => 0.5)
    expect(addBubble(once, event('a'), () => 0.5)).toBe(once)
  })

  it('drops the oldest bubbles first once the limit is reached', () => {
    let live: ReturnType<typeof addBubble> = []
    for (let index = 0; index < MAX_LIVE_BUBBLES + 3; index += 1) {
      live = addBubble(live, event(`e${index}`), () => 0.5)
    }
    expect(live).toHaveLength(MAX_LIVE_BUBBLES)
    expect(live[0]?.id).toBe('e3')
    expect(live.at(-1)?.id).toBe(`e${MAX_LIVE_BUBBLES + 2}`)
  })

  it('keeps the horizontal offset inside the 12 px band for any random value', () => {
    for (const random of [0, 0.5, 1]) {
      const [bubble] = addBubble([], event('a'), () => random)
      expect(bubble?.offsetX).toBeGreaterThanOrEqual(-12)
      expect(bubble?.offsetX).toBeLessThanOrEqual(12)
    }
  })

  it('carries who reacted and with what', () => {
    expect(addBubble([], event('a', 'p9', 'funny'), () => 0.5)[0]).toMatchObject({
      participantId: 'p9',
      kind: 'funny',
    })
  })
})

describe('removeBubble', () => {
  it('removes only the bubble with the given id', () => {
    const live = addBubble(
      addBubble([], event('a'), () => 0.5),
      event('b'),
      () => 0.5,
    )
    expect(removeBubble(live, 'a').map(({ id }) => id)).toEqual(['b'])
  })

  it('returns the same list when the id is not there', () => {
    const live = addBubble([], event('a'), () => 0.5)
    expect(removeBubble(live, 'zzz')).toBe(live)
  })
})
