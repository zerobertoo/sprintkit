import { RETRO_STAGES } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { nextRetroStage, previousRetroStage, RETRO_STAGE_ORDER } from './retro-stage-flow.ts'

describe('retro stage flow', () => {
  it('follows the order of the shared stages', () => {
    expect([...RETRO_STAGE_ORDER]).toEqual([...RETRO_STAGES])
    expect([...RETRO_STAGE_ORDER]).toEqual(['writing', 'voting', 'summary', 'discussing'])
  })

  it('goes forward one stage at a time and stops at the discussion', () => {
    expect(nextRetroStage('writing')).toBe('voting')
    expect(nextRetroStage('voting')).toBe('summary')
    expect(nextRetroStage('summary')).toBe('discussing')
    expect(nextRetroStage('discussing')).toBeNull()
  })

  it('goes back one stage at a time and stops at writing', () => {
    expect(previousRetroStage('discussing')).toBe('summary')
    expect(previousRetroStage('summary')).toBe('voting')
    expect(previousRetroStage('voting')).toBe('writing')
    expect(previousRetroStage('writing')).toBeNull()
  })
})
