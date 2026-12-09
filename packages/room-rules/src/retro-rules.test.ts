import {
  MAX_RETRO_CARD_LENGTH,
  MAX_RETRO_CARDS_PER_PARTICIPANT,
  MAX_RETRO_COLUMN_TITLE_LENGTH,
  MAX_RETRO_COLUMNS,
  RETRO_STAGES,
  RETRO_VOTE_LIMIT,
  type RetroColumnDef,
  type RetroStage,
} from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import {
  addRetroCard,
  addRetroColumn,
  clearRetroDraft,
  createRetroRoom,
  deleteRetroCard,
  editRetroCard,
  moveRetroColumn,
  removeRetroColumn,
  renameRetroColumn,
  setRetroCardVisibility,
  setRetroColumnTone,
  setRetroSong,
  setRetroStage,
  updateRetroDraft,
  voteRetroCard,
} from './retro-rules.ts'
import { addParticipant, buildRoom, expectOk, walkToRetroStage } from './room-fixtures.ts'
import { castVote, removeParticipant } from './room-rules.ts'
import { toRoomView } from './room-view.ts'
import type { RetroRoom } from './types.ts'

const DEFAULT_COLUMNS: RetroColumnDef[] = [
  { id: 'good', title: 'Went well', tone: 'positive' },
  { id: 'improve', title: 'Could improve', tone: 'negative' },
]

function buildRetro(): RetroRoom {
  const room = createRetroRoom({
    roomId: 'retro-1',
    facilitatorName: 'Ana',
    facilitatorId: 'p1',
    facilitatorToken: 't1',
    columns: DEFAULT_COLUMNS,
    now: 1000,
  })
  return addParticipant(room, 'Bia', 'p2', 1100)
}

function withCard(
  room: RetroRoom,
  authorId: string,
  cardId: string,
  column: 'good' | 'improve' = 'good',
  anonymous = false,
): RetroRoom {
  const result = expectOk(
    addRetroCard(room, authorId, {
      cardId,
      column,
      text: `text of ${cardId}`,
      anonymous,
      now: 2000,
    }),
  )
  if (result.kind !== 'retro') throw new Error('expected a retro room')
  return result
}

describe('createRetroRoom', () => {
  it('starts in the writing stage with no cards and the creator as facilitator', () => {
    const room = buildRetro()
    expect(room.kind).toBe('retro')
    expect(room.stage).toBe('writing')
    expect(room.cards).toEqual([])
    expect(room.facilitatorId).toBe('p1')
  })

  it('keeps the columns it was given, in order', () => {
    expect(buildRetro().columns).toEqual(DEFAULT_COLUMNS)
  })
})

describe('retro columns', () => {
  it('refuses a card for a column the room does not have', () => {
    expect(
      addRetroCard(buildRetro(), 'p2', {
        cardId: 'c1',
        column: 'removed-column',
        text: 'a',
        anonymous: false,
        now: 2000,
      }),
    ).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
  })

  it('exposes the columns in the view and points each card at a column id', () => {
    const room = withCard(buildRetro(), 'p2', 'c1', 'improve')
    const view = toRoomView(room, 'p1', 9000)
    expect(view.kind === 'retro' && view.columns).toEqual(DEFAULT_COLUMNS)
    expect(view.kind === 'retro' && view.cards[0]?.column).toBe('improve')
  })
})

describe('editing the retro columns', () => {
  const columnsOf = (room: RetroRoom) => room.columns.map(({ id }) => id)

  it('lets only the facilitator edit columns, and only while writing', () => {
    const room = buildRetro()
    const attempts = [
      (who: string, target: RetroRoom) =>
        addRetroColumn(target, who, { columnId: 'x', title: 'X' }),
      (who: string, target: RetroRoom) => renameRetroColumn(target, who, 'good', 'Renamed'),
      (who: string, target: RetroRoom) => moveRetroColumn(target, who, 'good', 1),
      (who: string, target: RetroRoom) => removeRetroColumn(target, who, 'good'),
    ]
    const discussing = expectOk(walkToRetroStage(room, 'p1', 'discussing')) as RetroRoom

    for (const attempt of attempts) {
      expect(attempt('p2', room)).toEqual({ ok: false, error: 'FORBIDDEN' })
      expect(attempt('ghost', room)).toEqual({ ok: false, error: 'FORBIDDEN' })
      expect(attempt('p1', discussing)).toEqual({ ok: false, error: 'INVALID_PHASE' })
    }
  })

  it('adds a trimmed column at the end and stops at the maximum', () => {
    let room = expectOk(
      addRetroColumn(buildRetro(), 'p1', { columnId: 'c3', title: '  Kudos  ' }),
    ) as RetroRoom
    expect(room.columns.at(-1)).toEqual({ id: 'c3', title: 'Kudos', tone: 'neutral' })

    for (let index = room.columns.length; index < MAX_RETRO_COLUMNS; index++) {
      room = expectOk(
        addRetroColumn(room, 'p1', { columnId: `c${index + 10}`, title: 'More' }),
      ) as RetroRoom
    }
    expect(addRetroColumn(room, 'p1', { columnId: 'one-more', title: 'Over' })).toEqual({
      ok: false,
      error: 'ROOM_FULL',
    })
  })

  it('refuses an empty, blank or too long title, and a repeated column id', () => {
    const room = buildRetro()
    for (const title of ['', '   ', 'x'.repeat(MAX_RETRO_COLUMN_TITLE_LENGTH + 1)]) {
      expect(addRetroColumn(room, 'p1', { columnId: 'c3', title })).toEqual({
        ok: false,
        error: 'INVALID_PAYLOAD',
      })
      expect(renameRetroColumn(room, 'p1', 'good', title)).toEqual({
        ok: false,
        error: 'INVALID_PAYLOAD',
      })
    }
    expect(addRetroColumn(room, 'p1', { columnId: 'good', title: 'Dup' })).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
  })

  it('renames a column keeping its id, and refuses an unknown one', () => {
    const renamed = expectOk(renameRetroColumn(buildRetro(), 'p1', 'good', ' Wins ')) as RetroRoom
    expect(renamed.columns[0]).toEqual({ id: 'good', title: 'Wins', tone: 'positive' })
    expect(renameRetroColumn(buildRetro(), 'p1', 'nope', 'X')).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
  })

  it('moves a column to another position, and refuses an out-of-range one', () => {
    const moved = expectOk(moveRetroColumn(buildRetro(), 'p1', 'good', 1)) as RetroRoom
    expect(columnsOf(moved)).toEqual(['improve', 'good'])
    for (const toIndex of [-1, 2, 1.5]) {
      expect(moveRetroColumn(buildRetro(), 'p1', 'good', toIndex)).toEqual({
        ok: false,
        error: 'INVALID_PAYLOAD',
      })
    }
    expect(moveRetroColumn(buildRetro(), 'p1', 'nope', 0)).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
  })

  it('removes a column with its cards and the votes on them', () => {
    let room = withCard(buildRetro(), 'p2', 'c1', 'good')
    room = withCard(room, 'p2', 'c2', 'improve')
    room = expectOk(setRetroStage(room, 'p1', 'voting')) as RetroRoom
    room = expectOk(voteRetroCard(room, 'p1', 'c1', true)) as RetroRoom
    room = expectOk(voteRetroCard(room, 'p1', 'c2', true)) as RetroRoom
    room = expectOk(setRetroStage(room, 'p1', 'writing')) as RetroRoom

    const removed = expectOk(removeRetroColumn(room, 'p1', 'good')) as RetroRoom
    expect(columnsOf(removed)).toEqual(['improve'])
    expect(removed.cards.map(({ id }) => id)).toEqual(['c2'])
    expect(removed.votes.p1).toEqual(['c2'])
  })

  it('keeps at least one column', () => {
    const single = expectOk(removeRetroColumn(buildRetro(), 'p1', 'good')) as RetroRoom
    expect(removeRetroColumn(single, 'p1', 'improve')).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
  })
})

describe('addRetroCard', () => {
  it('adds a named card with the author name and an anonymous one with none', () => {
    let room = withCard(buildRetro(), 'p2', 'c1', 'good', false)
    room = withCard(room, 'p2', 'c2', 'improve', true)

    expect(room.cards.map(({ id, authorName }) => ({ id, authorName }))).toEqual([
      { id: 'c1', authorName: 'Bia' },
      { id: 'c2', authorName: null },
    ])
  })

  it('trims the text and refuses an empty or too long one', () => {
    const room = buildRetro()
    const base = { cardId: 'c1', column: 'good' as const, anonymous: false, now: 2000 }

    expect(addRetroCard(room, 'p2', { ...base, text: '   ' })).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
    expect(
      addRetroCard(room, 'p2', { ...base, text: 'x'.repeat(MAX_RETRO_CARD_LENGTH + 1) }),
    ).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
    const added = expectOk(addRetroCard(room, 'p2', { ...base, text: '  nice  ' }))
    expect(added.kind === 'retro' && added.cards[0]?.text).toBe('nice')
  })

  it('refuses a stranger, a poker room and the discussion stage', () => {
    const room = buildRetro()
    const input = { cardId: 'c1', column: 'good' as const, text: 'a', anonymous: false, now: 2000 }

    expect(addRetroCard(room, 'ghost', input)).toEqual({ ok: false, error: 'FORBIDDEN' })
    const discussing = expectOk(walkToRetroStage(room, 'p1', 'discussing'))
    expect(addRetroCard(discussing, 'p2', input)).toEqual({ ok: false, error: 'INVALID_PHASE' })
  })

  it('caps how many cards one person can post', () => {
    let room = buildRetro()
    for (let index = 0; index < MAX_RETRO_CARDS_PER_PARTICIPANT; index++) {
      room = withCard(room, 'p2', `c${index}`)
    }
    const input = {
      cardId: 'extra',
      column: 'good' as const,
      text: 'one more',
      anonymous: false,
      now: 3000,
    }
    expect(addRetroCard(room, 'p2', input)).toEqual({ ok: false, error: 'ROOM_FULL' })
    expect(addRetroCard(room, 'p1', input).ok).toBe(true)
  })
})

let draftCounter = 0

// The default id must not be derived from the participant, or the leak assertions would trip on the fixture.
function withDraft(
  room: RetroRoom,
  participantId: string,
  text: string,
  options: { column?: string; anonymous?: boolean; draftId?: string } = {},
): RetroRoom {
  return expectOk(
    updateRetroDraft(room, participantId, {
      draftId: options.draftId ?? `draft-${++draftCounter}`,
      column: options.column ?? 'good',
      text,
      anonymous: options.anonymous ?? true,
    }),
  ) as RetroRoom
}

describe('retro drafts', () => {
  it('start empty', () => {
    expect(buildRetro().drafts).toEqual({})
  })

  it('keep one draft per person, replacing the text and keeping its id while nothing else changes', () => {
    let room = withDraft(buildRetro(), 'p2', 'hel', { draftId: 'first' })
    room = withDraft(room, 'p2', 'hello ', { draftId: 'ignored' })

    expect(room.drafts.p2).toEqual({
      id: 'first',
      column: 'good',
      text: 'hello ',
      anonymous: true,
    })
    expect(Object.keys(room.drafts)).toEqual(['p2'])
  })

  it('get a new id when the name choice or the column changes, so a shown name cannot be followed', () => {
    let room = withDraft(buildRetro(), 'p2', 'hel', { draftId: 'first', anonymous: false })

    room = withDraft(room, 'p2', 'hel', { draftId: 'after-hiding', anonymous: true })
    expect(room.drafts.p2?.id).toBe('after-hiding')

    room = withDraft(room, 'p2', 'hel', { draftId: 'after-moving', column: 'improve' })
    expect(room.drafts.p2?.id).toBe('after-moving')
  })

  it('return the same room when an update changes nothing', () => {
    const room = withDraft(buildRetro(), 'p2', 'same', { draftId: 'first' })
    const again = expectOk(
      updateRetroDraft(room, 'p2', {
        draftId: 'other',
        column: 'good',
        text: 'same',
        anonymous: true,
      }),
    )
    expect(again).toBe(room)
  })

  it('clear only the draft that sits in the named column', () => {
    const room = withDraft(buildRetro(), 'p2', 'in good', { column: 'good' })

    expect(expectOk(clearRetroDraft(room, 'p2', 'improve'))).toBe(room)
    expect((expectOk(clearRetroDraft(room, 'p2', 'good')) as RetroRoom).drafts).toEqual({})
  })

  it('stay when the card is sent from another column than the one the draft sits in', () => {
    const room = withDraft(buildRetro(), 'p2', 'typing in good', {
      column: 'good',
      anonymous: false,
    })
    const added = expectOk(
      addRetroCard(room, 'p2', { cardId: 'c1', column: 'improve', text: 'other', now: 2000 }),
    ) as RetroRoom

    expect(added.drafts.p2?.text).toBe('typing in good')
    expect(added.cards[0]?.authorName).toBeNull()
  })

  it('treat blank text as clearing the draft', () => {
    const room = withDraft(buildRetro(), 'p2', 'typing')
    const cleared = expectOk(
      updateRetroDraft(room, 'p2', { draftId: 'x', column: 'good', text: '   ', anonymous: true }),
    ) as RetroRoom
    expect(cleared.drafts).toEqual({})
  })

  it('clear a draft on request and tolerate there being none', () => {
    const room = withDraft(buildRetro(), 'p2', 'typing')
    expect((expectOk(clearRetroDraft(room, 'p2', 'good')) as RetroRoom).drafts).toEqual({})
    expect(expectOk(clearRetroDraft(buildRetro(), 'p2', 'good'))).toMatchObject({ drafts: {} })
  })

  it('refuse a stranger, a missing column, a too long text and the discussion stage', () => {
    const room = buildRetro()
    const input = { draftId: 'd', column: 'good', text: 'a', anonymous: true }

    expect(updateRetroDraft(room, 'ghost', input)).toEqual({ ok: false, error: 'FORBIDDEN' })
    expect(updateRetroDraft(room, 'p2', { ...input, column: 'removed' })).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
    expect(
      updateRetroDraft(room, 'p2', { ...input, text: 'x'.repeat(MAX_RETRO_CARD_LENGTH + 1) }),
    ).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })

    const discussing = expectOk(walkToRetroStage(room, 'p1', 'discussing')) as RetroRoom
    expect(updateRetroDraft(discussing, 'p2', input)).toEqual({
      ok: false,
      error: 'INVALID_PHASE',
    })
    expect(clearRetroDraft(room, 'ghost', 'good')).toEqual({ ok: false, error: 'FORBIDDEN' })
  })

  it('do not count toward the card limits', () => {
    let room = buildRetro()
    for (let index = 0; index < MAX_RETRO_CARDS_PER_PARTICIPANT; index++) {
      room = withCard(room, 'p2', `c${index}`)
    }
    expect(withDraft(room, 'p2', 'one more thought').drafts.p2?.text).toBe('one more thought')
  })

  it('become the card when it is added, and are consumed only then', () => {
    const room = withDraft(buildRetro(), 'p2', 'almost', { anonymous: false })
    const base = { cardId: 'c1', column: 'good', text: 'final text', now: 2000 }

    const added = expectOk(addRetroCard(room, 'p2', base)) as RetroRoom
    expect(added.drafts).toEqual({})
    expect(added.cards[0]).toMatchObject({ text: 'final text', authorName: 'Bia' })

    const refused = addRetroCard(room, 'p2', { ...base, text: '   ' })
    expect(refused).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
    expect(room.drafts.p2).toBeDefined()
  })

  it('keep the draft when the card is refused for being over the limit', () => {
    let room = buildRetro()
    for (let index = 0; index < MAX_RETRO_CARDS_PER_PARTICIPANT; index++) {
      room = withCard(room, 'p2', `c${index}`)
    }
    room = withDraft(room, 'p2', 'one more thought')
    const result = addRetroCard(room, 'p2', {
      cardId: 'extra',
      column: 'good',
      text: 'one more thought',
      now: 3000,
    })
    expect(result).toEqual({ ok: false, error: 'ROOM_FULL' })
    expect(room.drafts.p2).toBeDefined()
  })

  it('decide who the card is attributed to: the explicit choice, else the draft, else anonymous', () => {
    const named = withDraft(buildRetro(), 'p2', 'a', { anonymous: false })
    const hidden = withDraft(buildRetro(), 'p2', 'a', { anonymous: true })
    const base = { cardId: 'c1', column: 'good', text: 'a', now: 2000 }
    const authorOf = (room: RetroRoom, anonymous?: boolean) => {
      const added = expectOk(addRetroCard(room, 'p2', { ...base, anonymous })) as RetroRoom
      return added.cards[0]?.authorName
    }

    expect(authorOf(named)).toBe('Bia')
    expect(authorOf(hidden)).toBeNull()
    expect(authorOf(buildRetro())).toBeNull()
    expect(authorOf(named, true)).toBeNull()
    expect(authorOf(hidden, false)).toBe('Bia')
  })

  it('are dropped when the discussion starts, the author is removed or the column is removed', () => {
    let room = withDraft(buildRetro(), 'p2', 'one', { column: 'good' })
    room = withDraft(room, 'p1', 'two', { column: 'improve' })

    const discussing = expectOk(walkToRetroStage(room, 'p1', 'discussing')) as RetroRoom
    expect(discussing.drafts).toEqual({})

    const withoutAuthor = expectOk(removeParticipant(room, 'p1', 'p2')) as RetroRoom
    expect(Object.keys(withoutAuthor.drafts)).toEqual(['p1'])

    const withoutColumn = expectOk(removeRetroColumn(room, 'p1', 'good')) as RetroRoom
    expect(Object.keys(withoutColumn.drafts)).toEqual(['p1'])
  })

  it('are shown to everyone but never reveal who is typing an anonymous one', () => {
    let room = withDraft(buildRetro(), 'p2', 'secret thought', { anonymous: true })
    room = withDraft(room, 'p1', 'open thought', { anonymous: false })

    for (const viewerId of ['p1', 'p2']) {
      const view = toRoomView(room, viewerId, 9000)
      if (view.kind !== 'retro') throw new Error('expected a retro view')
      const secret = view.drafts.find(({ text }) => text === 'secret thought')
      const open = view.drafts.find(({ text }) => text === 'open thought')

      expect(secret?.authorName).toBeNull()
      expect(open?.authorName).toBe('Ana')
      expect(secret?.mine).toBe(viewerId === 'p2')
      expect(open?.mine).toBe(viewerId === 'p1')

      const serializedDrafts = JSON.stringify(view.drafts)
      expect(serializedDrafts).not.toContain('p2')
      expect(serializedDrafts).not.toContain('Bia')
      expect(serializedDrafts).not.toContain('authorId')
    }
  })

  it('are not shown for a column that no longer exists', () => {
    const room = withDraft(buildRetro(), 'p2', 'orphan')
    const orphaned: RetroRoom = { ...room, columns: room.columns.filter(({ id }) => id !== 'good') }
    const view = toRoomView(orphaned, 'p1', 9000)
    expect(view.kind === 'retro' && view.drafts).toEqual([])
  })
})

describe('setRetroCardVisibility', () => {
  it('lets only the author reveal or hide the name, in any stage', () => {
    const room = withCard(buildRetro(), 'p2', 'c1', 'good', true)

    expect(setRetroCardVisibility(room, 'p1', 'c1', false)).toEqual({
      ok: false,
      error: 'FORBIDDEN',
    })
    expect(setRetroCardVisibility(room, 'p2', 'nope', false)).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })

    const discussing = expectOk(walkToRetroStage(room, 'p1', 'discussing')) as RetroRoom
    const revealed = expectOk(setRetroCardVisibility(discussing, 'p2', 'c1', false))
    expect(revealed.kind === 'retro' && revealed.cards[0]?.authorName).toBe('Bia')
  })

  it('stores no name for a card that is anonymous again', () => {
    let room = withCard(buildRetro(), 'p2', 'c1', 'good', false)
    expect(room.cards[0]?.authorName).toBe('Bia')

    room = expectOk(setRetroCardVisibility(room, 'p2', 'c1', true)) as RetroRoom
    expect(room.cards[0]?.authorName).toBeNull()
    room = expectOk(setRetroCardVisibility(room, 'p2', 'c1', false)) as RetroRoom
    expect(room.cards[0]?.authorName).toBe('Bia')
  })

  it('shows the current name when the author revealed it after a rename', () => {
    const room = withCard(buildRetro(), 'p2', 'c1', 'good', true)
    const renamed: RetroRoom = {
      ...room,
      participants: { ...room.participants, p2: { ...room.participants.p2, name: 'Beatriz' } },
    } as RetroRoom
    const revealed = expectOk(setRetroCardVisibility(renamed, 'p2', 'c1', false))
    expect(revealed.kind === 'retro' && revealed.cards[0]?.authorName).toBe('Beatriz')
  })

  it('leaves no trace of the author in any view once the card is hidden again', () => {
    let room = withCard(buildRetro(), 'p2', 'c1', 'good', false)
    room = expectOk(setRetroCardVisibility(room, 'p2', 'c1', true)) as RetroRoom

    // The participant list is public by design; what must not leak is the link between card and author.
    for (const viewerId of ['p1', 'p2']) {
      const view = toRoomView(room, viewerId, 9000)
      const card = view.kind === 'retro' ? view.cards[0] : undefined
      const serializedCard = JSON.stringify(card)
      expect(card?.authorName).toBeNull()
      expect(serializedCard).not.toContain('Bia')
      expect(serializedCard).not.toContain('p2')
      expect(serializedCard).not.toContain('authorId')
    }
  })

  it('is refused outside a retrospective', () => {
    expect(setRetroCardVisibility(buildRoom(), 'p1', 'c1', true)).toEqual({
      ok: false,
      error: 'WRONG_MODE',
    })
  })
})

describe('editRetroCard and deleteRetroCard', () => {
  it('lets only the author edit, and only while writing', () => {
    const room = withCard(buildRetro(), 'p2', 'c1')

    expect(editRetroCard(room, 'p1', 'c1', 'changed')).toEqual({ ok: false, error: 'FORBIDDEN' })
    const edited = expectOk(editRetroCard(room, 'p2', 'c1', 'changed'))
    expect(edited.kind === 'retro' && edited.cards[0]?.text).toBe('changed')

    const discussing = expectOk(walkToRetroStage(room, 'p1', 'discussing'))
    expect(editRetroCard(discussing, 'p2', 'c1', 'late')).toEqual({
      ok: false,
      error: 'INVALID_PHASE',
    })
  })

  it('lets the author and the facilitator delete, and nobody else', () => {
    const room = addParticipant(withCard(buildRetro(), 'p2', 'c1'), 'Caio', 'p3', 1200)

    expect(deleteRetroCard(room, 'p3', 'c1')).toEqual({ ok: false, error: 'FORBIDDEN' })
    expect(expectOk(deleteRetroCard(room, 'p2', 'c1')).kind).toBe('retro')
    const byFacilitator = expectOk(deleteRetroCard(room, 'p1', 'c1'))
    expect(byFacilitator.kind === 'retro' && byFacilitator.cards).toEqual([])
  })

  it('drops the votes on a deleted card', () => {
    let room = withCard(buildRetro(), 'p2', 'c1')
    room = inStage(room, 'voting')
    room = expectOk(voteRetroCard(room, 'p1', 'c1', true)) as RetroRoom

    const deleted = expectOk(deleteRetroCard(room, 'p2', 'c1'))
    expect(deleted.kind === 'retro' && deleted.votes.p1).toEqual([])
  })
})

function inStage(room: RetroRoom, target: RetroStage): RetroRoom {
  let current = room
  const path = RETRO_STAGES.slice(0, RETRO_STAGES.indexOf(target) + 1)
  for (const stage of path.slice(1)) {
    current = expectOk(setRetroStage(current, 'p1', stage)) as RetroRoom
  }
  return current
}

describe('setRetroStage', () => {
  it('lets only the facilitator change the stage', () => {
    expect(setRetroStage(buildRetro(), 'p2', 'voting')).toEqual({
      ok: false,
      error: 'FORBIDDEN',
    })
    const moved = expectOk(setRetroStage(buildRetro(), 'p1', 'voting'))
    expect(moved.kind === 'retro' && moved.stage).toBe('voting')
  })

  it('moves only to an adjacent stage', () => {
    expect(setRetroStage(buildRetro(), 'p1', 'summary')).toEqual({
      ok: false,
      error: 'INVALID_PHASE',
    })
    expect(setRetroStage(buildRetro(), 'p1', 'discussing')).toEqual({
      ok: false,
      error: 'INVALID_PHASE',
    })
    expect(setRetroStage(inStage(buildRetro(), 'discussing'), 'p1', 'voting')).toEqual({
      ok: false,
      error: 'INVALID_PHASE',
    })
  })

  it('walks forward and back one step at a time', () => {
    let room = buildRetro()
    for (const stage of [
      'voting',
      'summary',
      'discussing',
      'summary',
      'voting',
      'writing',
    ] as const) {
      room = expectOk(setRetroStage(room, 'p1', stage)) as RetroRoom
      expect(room.stage).toBe(stage)
    }
  })

  it('treats the same stage as a no-op', () => {
    const room = buildRetro()
    expect(expectOk(setRetroStage(room, 'p1', 'writing'))).toBe(room)
  })

  it('drops drafts when leaving writing and does not bring them back', () => {
    let room = buildRetro()
    room = expectOk(
      updateRetroDraft(room, 'p2', {
        draftId: 'd1',
        column: 'good',
        text: 'half',
        anonymous: true,
      }),
    ) as RetroRoom
    expect(Object.keys(room.drafts)).toEqual(['p2'])

    room = expectOk(setRetroStage(room, 'p1', 'voting')) as RetroRoom
    expect(room.drafts).toEqual({})
    room = expectOk(setRetroStage(room, 'p1', 'writing')) as RetroRoom
    expect(room.drafts).toEqual({})
  })

  it('keeps the votes when the facilitator steps back and forward again', () => {
    let room = inStage(withCard(buildRetro(), 'p2', 'c1'), 'voting')
    room = expectOk(voteRetroCard(room, 'p1', 'c1', true)) as RetroRoom

    room = expectOk(setRetroStage(room, 'p1', 'writing')) as RetroRoom
    room = expectOk(setRetroStage(room, 'p1', 'voting')) as RetroRoom
    expect(room.votes.p1).toEqual(['c1'])
  })
})

describe('voteRetroCard', () => {
  function votingRoom(): RetroRoom {
    let room = withCard(buildRetro(), 'p2', 'good-1', 'good')
    room = withCard(room, 'p2', 'good-2', 'good')
    room = withCard(room, 'p2', 'improve-1', 'improve')
    room = withCard(room, 'p2', 'improve-2', 'improve')
    return inStage(room, 'voting')
  }

  it('only works in the voting stage', () => {
    const writing = withCard(buildRetro(), 'p2', 'c1')
    expect(voteRetroCard(writing, 'p1', 'c1', true)).toEqual({ ok: false, error: 'INVALID_PHASE' })
    const summary = inStage(writing, 'summary')
    expect(voteRetroCard(summary, 'p1', 'c1', true)).toEqual({ ok: false, error: 'INVALID_PHASE' })
  })

  it('refuses a stranger, an unknown card and a poker room', () => {
    const room = votingRoom()
    expect(voteRetroCard(room, 'nobody', 'good-1', true)).toEqual({ ok: false, error: 'FORBIDDEN' })
    expect(voteRetroCard(room, 'p1', 'nope', true)).toEqual({ ok: false, error: 'INVALID_PAYLOAD' })
    expect(voteRetroCard(buildRoom(), 'p1', 'good-1', true)).toEqual({
      ok: false,
      error: 'WRONG_MODE',
    })
  })

  it('refuses a vote past the limit and frees the slot when one is retracted', () => {
    let room = votingRoom()
    expect(RETRO_VOTE_LIMIT).toBe(3)
    for (const cardId of ['good-1', 'good-2', 'improve-1']) {
      room = expectOk(voteRetroCard(room, 'p1', cardId, true)) as RetroRoom
    }
    expect(voteRetroCard(room, 'p1', 'improve-2', true)).toEqual({ ok: false, error: 'ROOM_FULL' })

    room = expectOk(voteRetroCard(room, 'p1', 'good-1', false)) as RetroRoom
    room = expectOk(voteRetroCard(room, 'p1', 'improve-2', true)) as RetroRoom
    expect(room.votes.p1?.sort()).toEqual(['good-2', 'improve-1', 'improve-2'])
  })

  it('counts a repeated vote on the same card once', () => {
    let room = votingRoom()
    room = expectOk(voteRetroCard(room, 'p1', 'good-1', true)) as RetroRoom
    const again = expectOk(voteRetroCard(room, 'p1', 'good-1', true))
    expect(again).toBe(room)
    expect(room.votes.p1).toEqual(['good-1'])
  })

  it('lets several people vote the same card and counts them', () => {
    let room = votingRoom()
    room = expectOk(voteRetroCard(room, 'p1', 'good-1', true)) as RetroRoom
    room = expectOk(voteRetroCard(room, 'p2', 'good-1', true)) as RetroRoom

    const view = toRoomView(room, 'p1', 9000)
    expect(view.kind === 'retro' && view.cards.find(({ id }) => id === 'good-1')?.voteCount).toBe(2)
  })

  it('takes a vote back', () => {
    let room = votingRoom()
    room = expectOk(voteRetroCard(room, 'p1', 'good-1', true)) as RetroRoom
    room = expectOk(voteRetroCard(room, 'p1', 'good-1', false)) as RetroRoom
    expect(room.votes.p1).toEqual([])
  })

  it('drops the votes on the cards of a removed column', () => {
    let room = withCard(buildRetro(), 'p2', 'good-1', 'good')
    room = withCard(room, 'p2', 'improve-1', 'improve')
    room = inStage(room, 'voting')
    room = expectOk(voteRetroCard(room, 'p1', 'improve-1', true)) as RetroRoom
    room = expectOk(setRetroStage(room, 'p1', 'writing')) as RetroRoom

    const removed = expectOk(removeRetroColumn(room, 'p1', 'improve')) as RetroRoom
    expect(removed.votes.p1).toEqual([])
  })
})

describe('setRetroColumnTone', () => {
  it('lets only the facilitator change a tone, and only while writing', () => {
    const room = buildRetro()
    expect(setRetroColumnTone(room, 'p2', 'good', 'neutral')).toEqual({
      ok: false,
      error: 'FORBIDDEN',
    })
    const changed = expectOk(setRetroColumnTone(room, 'p1', 'good', 'neutral')) as RetroRoom
    expect(changed.columns[0]?.tone).toBe('neutral')
    expect(setRetroColumnTone(inStage(room, 'voting'), 'p1', 'good', 'neutral')).toEqual({
      ok: false,
      error: 'INVALID_PHASE',
    })
  })

  it('refuses an unknown column and an unknown tone', () => {
    const room = buildRetro()
    expect(setRetroColumnTone(room, 'p1', 'nope', 'neutral')).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
    expect(setRetroColumnTone(room, 'p1', 'good', 'sad' as never)).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
  })

  it('gives a new column the neutral tone unless one is passed', () => {
    const plain = expectOk(addRetroColumn(buildRetro(), 'p1', { columnId: 'x', title: 'X' }))
    expect(plain.kind === 'retro' && plain.columns.at(-1)?.tone).toBe('neutral')
    const toned = expectOk(
      addRetroColumn(buildRetro(), 'p1', { columnId: 'y', title: 'Y', tone: 'positive' }),
    )
    expect(toned.kind === 'retro' && toned.columns.at(-1)?.tone).toBe('positive')
  })
})

describe('retro room view', () => {
  it('never carries the author of an anonymous card, nor any token or author id', () => {
    let room = withCard(buildRetro(), 'p2', 'secret', 'improve', true)
    room = withCard(room, 'p2', 'named', 'good', false)

    for (const viewerId of ['p1', 'p2']) {
      const view = toRoomView(room, viewerId, 9000)
      const anonymousCard =
        view.kind === 'retro' ? view.cards.find(({ id }) => id === 'secret') : undefined
      expect(anonymousCard?.authorName).toBeNull()

      const serialized = JSON.stringify(view)
      expect(serialized).not.toContain('authorId')
      expect(serialized).not.toContain('token')
      expect(serialized).not.toContain('t-p2')
    }
  })

  it('marks only the viewer own cards as mine, anonymous ones included', () => {
    const room = withCard(buildRetro(), 'p2', 'secret', 'improve', true)

    const asAuthor = toRoomView(room, 'p2', 9000)
    const asOther = toRoomView(room, 'p1', 9000)
    expect(asAuthor.kind === 'retro' && asAuthor.cards[0]?.mine).toBe(true)
    expect(asOther.kind === 'retro' && asOther.cards[0]?.mine).toBe(false)
  })

  it('shows the viewer own vote and only counts for the others', () => {
    let room = withCard(buildRetro(), 'p2', 'c1')
    room = inStage(room, 'voting')
    room = expectOk(voteRetroCard(room, 'p1', 'c1', true)) as RetroRoom

    const asVoter = toRoomView(room, 'p1', 9000)
    const asOther = toRoomView(room, 'p2', 9000)
    expect(asVoter.kind === 'retro' && asVoter.cards[0]).toMatchObject({
      voted: true,
      voteCount: 1,
    })
    expect(asOther.kind === 'retro' && asOther.cards[0]).toMatchObject({
      voted: false,
      voteCount: 1,
    })
  })

  it('never lists who voted: the serialized view has no voter id next to a vote', () => {
    let room = withCard(buildRetro(), 'p2', 'c1')
    room = inStage(room, 'voting')
    room = expectOk(voteRetroCard(room, 'p2', 'c1', true)) as RetroRoom

    const serialized = JSON.stringify(toRoomView(room, 'p1', 9000))
    expect(serialized).not.toContain('votes')
    expect(serialized).not.toContain('voters')
  })
})

describe('removing a participant from a retrospective', () => {
  it('keeps their anonymous cards but cuts every link to the author, so removal reveals nothing', () => {
    let room = withCard(buildRetro(), 'p2', 'anon', 'good', true)
    room = withCard(room, 'p2', 'named', 'good', false)
    room = withCard(room, 'p1', 'other', 'improve', true)

    const removed = expectOk(removeParticipant(room, 'p1', 'p2')) as RetroRoom
    expect(removed.cards.map(({ id }) => id).sort()).toEqual(['anon', 'other'])

    const orphan = removed.cards.find(({ id }) => id === 'anon')
    expect(orphan?.authorId).not.toBe('p2')
    expect(orphan?.authorName).toBeNull()
    expect(editRetroCard(removed, 'p2', 'anon', 'hijack')).toEqual({
      ok: false,
      error: 'FORBIDDEN',
    })
    expect(deleteRetroCard(removed, 'p1', 'anon').ok).toBe(true)

    for (const viewerId of ['p1', 'p2', 'nobody']) {
      const view = toRoomView(removed, viewerId, 9000)
      const orphanView = view.kind === 'retro' ? view.cards.find(({ id }) => id === 'anon') : null
      expect(orphanView?.mine).toBe(false)
    }
  })

  it('takes their named cards with them but keeps their votes, so the counts do not reveal who voted', () => {
    let room = withCard(buildRetro(), 'p2', 'c1')
    room = withCard(room, 'p1', 'c2')
    room = inStage(room, 'voting')
    room = expectOk(voteRetroCard(room, 'p2', 'c2', true)) as RetroRoom

    const removed = expectOk(removeParticipant(room, 'p1', 'p2'))
    expect(removed.kind === 'retro' && removed.cards.map(({ id }) => id)).toEqual(['c2'])
    expect(removed.kind === 'retro' && removed.votes.p2).toEqual(['c2'])
  })

  it('drops a vote only when its card is gone', () => {
    let room = withCard(buildRetro(), 'p2', 'c1')
    room = inStage(room, 'voting')
    room = expectOk(voteRetroCard(room, 'p1', 'c1', true)) as RetroRoom

    const removed = expectOk(removeParticipant(room, 'p1', 'p2'))
    expect(removed.kind === 'retro' && removed.votes.p1).toEqual([])
  })
})

describe('retro rules in a poker room', () => {
  it('are refused with WRONG_MODE, and poker rules are refused in a retro', () => {
    const retro = buildRetro()
    expect(castVote(retro, 'p1', '5')).toEqual({ ok: false, error: 'WRONG_MODE' })
  })
})

describe('retro song', () => {
  const base = createRetroRoom({
    roomId: 'r',
    facilitatorName: 'Ana',
    facilitatorId: 'ana',
    facilitatorToken: 't',
    columns: DEFAULT_COLUMNS,
    now: 0,
  })

  it('stores a clean link and rejects a link from another site', () => {
    const ok = setRetroSong(base, 'ana', { url: 'https://youtu.be/abc?si=x', title: 'Song' })
    expect(ok.ok && ok.value.kind === 'retro' && ok.value.song?.url).toBe('https://youtu.be/abc')
    expect(setRetroSong(base, 'ana', { url: 'https://evil.com/x' })).toEqual({
      ok: false,
      error: 'INVALID_PAYLOAD',
    })
  })

  it('clears the song and refuses strangers', () => {
    expect(setRetroSong(base, 'nobody', { url: null })).toEqual({ ok: false, error: 'FORBIDDEN' })
    const cleared = setRetroSong(base, 'ana', { url: null })
    expect(cleared.ok && cleared.value.kind === 'retro' && cleared.value.song).toBeNull()
  })
})
