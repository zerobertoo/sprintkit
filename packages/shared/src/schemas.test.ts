import { describe, expect, it } from 'vitest'
import { MAX_CARD_LENGTH, MAX_GROUP_NAME_LENGTH, MAX_GROUPS, MAX_NAME_LENGTH } from './limits.ts'
import {
  castVotePayloadSchema,
  createRoomPayloadSchema,
  joinRoomPayloadSchema,
  setGroupFinalPayloadSchema,
  setGroupsPayloadSchema,
  setParticipantGroupPayloadSchema,
} from './schemas.ts'

describe('setGroupsPayloadSchema', () => {
  it('trims the names', () => {
    const parsed = setGroupsPayloadSchema.parse({
      groups: [
        { id: null, name: ' Dev ' },
        { id: null, name: 'QA' },
      ],
    })
    expect(parsed.groups.map((group) => group.name)).toEqual(['Dev', 'QA'])
  })

  it('rejects more groups than the limit', () => {
    const groups = Array.from({ length: MAX_GROUPS + 1 }, (_, index) => ({
      id: null,
      name: `G${index}`,
    }))
    expect(setGroupsPayloadSchema.safeParse({ groups }).success).toBe(false)
  })

  it('rejects an empty or over-long name', () => {
    expect(setGroupsPayloadSchema.safeParse({ groups: [{ id: null, name: ' ' }] }).success).toBe(
      false,
    )
    const tooLong = 'a'.repeat(MAX_GROUP_NAME_LENGTH + 1)
    expect(
      setGroupsPayloadSchema.safeParse({ groups: [{ id: null, name: tooLong }] }).success,
    ).toBe(false)
  })

  it('rejects names that repeat ignoring case', () => {
    const groups = [
      { id: null, name: 'Dev' },
      { id: null, name: 'dev' },
    ]
    expect(setGroupsPayloadSchema.safeParse({ groups }).success).toBe(false)
  })
})

describe('setParticipantGroupPayloadSchema', () => {
  it('accepts a group or null, with an optional participant', () => {
    expect(setParticipantGroupPayloadSchema.safeParse({ groupId: null }).success).toBe(true)
    expect(
      setParticipantGroupPayloadSchema.safeParse({ participantId: 'p2', groupId: 'g1' }).success,
    ).toBe(true)
  })

  it('rejects a missing group id', () => {
    expect(setParticipantGroupPayloadSchema.safeParse({ participantId: 'p2' }).success).toBe(false)
  })
})

describe('createRoomPayloadSchema', () => {
  it('trims the name and accepts a known deck', () => {
    const parsed = createRoomPayloadSchema.parse({ name: '  Ana  ', deck: 'fibonacci' })
    expect(parsed).toEqual({ name: 'Ana', deck: 'fibonacci' })
  })

  it('rejects empty, blank and over-long names', () => {
    expect(createRoomPayloadSchema.safeParse({ name: '', deck: 'tshirt' }).success).toBe(false)
    expect(createRoomPayloadSchema.safeParse({ name: '   ', deck: 'tshirt' }).success).toBe(false)
    const tooLong = 'a'.repeat(MAX_NAME_LENGTH + 1)
    expect(createRoomPayloadSchema.safeParse({ name: tooLong, deck: 'tshirt' }).success).toBe(false)
    const atLimit = 'a'.repeat(MAX_NAME_LENGTH)
    expect(createRoomPayloadSchema.safeParse({ name: atLimit, deck: 'tshirt' }).success).toBe(true)
  })

  it('rejects an unknown deck', () => {
    expect(createRoomPayloadSchema.safeParse({ name: 'Ana', deck: 'custom' }).success).toBe(false)
  })
})

describe('joinRoomPayloadSchema', () => {
  it('makes the token optional', () => {
    expect(joinRoomPayloadSchema.safeParse({ roomId: 'abc', name: 'Bia' }).success).toBe(true)
    expect(
      joinRoomPayloadSchema.safeParse({ roomId: 'abc', name: 'Bia', token: 't' }).success,
    ).toBe(true)
  })

  it('requires a room id', () => {
    expect(joinRoomPayloadSchema.safeParse({ name: 'Bia' }).success).toBe(false)
  })
})

describe('castVotePayloadSchema', () => {
  it('accepts a card or null to remove the vote', () => {
    expect(castVotePayloadSchema.safeParse({ card: '5' }).success).toBe(true)
    expect(castVotePayloadSchema.safeParse({ card: null }).success).toBe(true)
  })

  it('rejects a missing or non-string card', () => {
    expect(castVotePayloadSchema.safeParse({}).success).toBe(false)
    expect(castVotePayloadSchema.safeParse({ card: 5 }).success).toBe(false)
  })
})

describe('setGroupFinalPayloadSchema', () => {
  it('accepts a group id and a card', () => {
    expect(setGroupFinalPayloadSchema.safeParse({ groupId: 'g1', card: '5' }).success).toBe(true)
  })

  it('rejects an empty card, a missing group id and a card over the limit', () => {
    expect(setGroupFinalPayloadSchema.safeParse({ groupId: 'g1', card: '' }).success).toBe(false)
    expect(setGroupFinalPayloadSchema.safeParse({ card: '5' }).success).toBe(false)
    expect(
      setGroupFinalPayloadSchema.safeParse({ groupId: 'g1', card: 'x'.repeat(MAX_CARD_LENGTH + 1) })
        .success,
    ).toBe(false)
  })
})
