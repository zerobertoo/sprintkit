import { describe, expect, it } from 'vitest'
import { STAMP_TARGET, type StampSnapshot, stampSnapshotOf, stampsDue } from './stamp.ts'

const snapshot = (
  finals: Record<string, string | null>,
  hasTotal = true,
  groupCount = Object.keys(finals).length,
): StampSnapshot => ({
  finals: new Map(Object.entries(finals)),
  groupCount,
  hasTotal,
})

describe('stampsDue', () => {
  it('stamps nothing on the first state or when there is no baseline', () => {
    expect(stampsDue(null, snapshot({ g1: '8' }))).toEqual([])
  })

  it('stamps a group whose final changed to a different card', () => {
    const targets = stampsDue(snapshot({ g1: null, g2: null }), snapshot({ g1: '8', g2: null }))
    expect(targets).toEqual([{ kind: STAMP_TARGET.group, groupId: 'g1' }])
  })

  it('does not stamp the same value again', () => {
    expect(stampsDue(snapshot({ g1: '8' }), snapshot({ g1: '8' }))).toEqual([])
  })

  it('stamps a changed final', () => {
    expect(stampsDue(snapshot({ g1: '8' }), snapshot({ g1: '13' }))).toEqual([
      { kind: STAMP_TARGET.group, groupId: 'g1' },
    ])
  })

  it('does not stamp when a final is cleared', () => {
    expect(stampsDue(snapshot({ g1: '8' }), snapshot({ g1: null }))).toEqual([])
  })

  it('stamps the total together with the group that closes the last one', () => {
    const targets = stampsDue(snapshot({ g1: '8', g2: null }), snapshot({ g1: '8', g2: '3' }))
    expect(targets).toEqual([
      { kind: STAMP_TARGET.group, groupId: 'g2' },
      { kind: STAMP_TARGET.total },
    ])
  })

  it('stamps the total only once, when every group first has a final', () => {
    expect(stampsDue(snapshot({ g1: '8', g2: '3' }), snapshot({ g1: '13', g2: '3' }))).toEqual([
      { kind: STAMP_TARGET.group, groupId: 'g1' },
    ])
  })

  it('never stamps a total that is not shown', () => {
    const targets = stampsDue(
      snapshot({ g1: '8', g2: null }, false),
      snapshot({ g1: '8', g2: 'M' }, false),
    )
    expect(targets).toEqual([{ kind: STAMP_TARGET.group, groupId: 'g2' }])
  })
})

describe('stampsDue with groups that are not shown', () => {
  it('does not stamp a group that just became visible already holding a final', () => {
    expect(
      stampsDue(snapshot({ g1: '8' }, true, 2), snapshot({ g1: '8', g2: '3' }, true, 2)),
    ).toEqual([])
  })

  it('does not stamp the total while a group of the room has no shown result', () => {
    const targets = stampsDue(snapshot({ g1: null }, true, 2), snapshot({ g1: '8' }, true, 2))
    expect(targets).toEqual([{ kind: STAMP_TARGET.group, groupId: 'g1' }])
  })
})

describe('stampSnapshotOf', () => {
  it('reads the finals and whether a total is shown', () => {
    const view = {
      groups: [{ id: 'g1' }, { id: 'g2' }],
      groupResults: [{ groupId: 'g1', final: '8' }],
      totalEnabled: true,
      cards: ['1', '2'],
    }
    const result = stampSnapshotOf(view as never)
    expect(result.finals.get('g1')).toBe('8')
    expect(result.hasTotal).toBe(true)
    expect(result.groupCount).toBe(2)
  })
})
