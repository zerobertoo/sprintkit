import { describe, expect, it } from 'vitest'
import { REACTION_KINDS, SIGNAL_KINDS } from './interaction.ts'
import {
  sendReactionPayloadSchema,
  setReactionsEnabledPayloadSchema,
  setSignalPayloadSchema,
} from './schemas.ts'

describe('interaction catalogs', () => {
  it('lists the five reactions in a fixed order', () => {
    expect(REACTION_KINDS).toEqual(['agree', 'love', 'funny', 'celebrate', 'look'])
  })

  it('lists the three signals in a fixed order', () => {
    expect(SIGNAL_KINDS).toEqual(['hand', 'context', 'time'])
  })
})

describe('sendReactionPayloadSchema', () => {
  it('accepts a known kind', () => {
    expect(sendReactionPayloadSchema.parse({ kind: 'love' })).toEqual({ kind: 'love' })
  })

  it('refuses an unknown kind and a missing kind', () => {
    expect(sendReactionPayloadSchema.safeParse({ kind: 'tomato' }).success).toBe(false)
    expect(sendReactionPayloadSchema.safeParse({}).success).toBe(false)
  })
})

describe('setSignalPayloadSchema', () => {
  it('accepts a signal and null to lower it', () => {
    expect(setSignalPayloadSchema.parse({ signal: 'hand' })).toEqual({ signal: 'hand' })
    expect(setSignalPayloadSchema.parse({ signal: null })).toEqual({ signal: null })
  })

  it('refuses an unknown signal and a missing key', () => {
    expect(setSignalPayloadSchema.safeParse({ signal: 'x' }).success).toBe(false)
    expect(setSignalPayloadSchema.safeParse({}).success).toBe(false)
  })
})

describe('setReactionsEnabledPayloadSchema', () => {
  it('accepts a boolean and refuses anything else', () => {
    expect(setReactionsEnabledPayloadSchema.parse({ enabled: false })).toEqual({ enabled: false })
    expect(setReactionsEnabledPayloadSchema.safeParse({ enabled: 'yes' }).success).toBe(false)
  })
})
