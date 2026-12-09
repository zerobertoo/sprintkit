import { describe, expect, it } from 'vitest'
import { RETRO_STAGE_RULES } from './retro-stages.ts'
import { RETRO_STAGES } from './views.ts'

describe('RETRO_STAGE_RULES', () => {
  it('covers every stage', () => {
    expect(Object.keys(RETRO_STAGE_RULES).sort()).toEqual([...RETRO_STAGES].sort())
  })

  it('lets people write only before voting starts', () => {
    const authoring = RETRO_STAGES.filter((stage) => RETRO_STAGE_RULES[stage].canAuthorCards)
    expect(authoring).toEqual(['writing'])
  })

  it('opens voting in exactly one stage, and only there are votes not yet final', () => {
    const voting = RETRO_STAGES.filter((stage) => RETRO_STAGE_RULES[stage].canVote)
    expect(voting).toEqual(['voting'])
  })

  it('freezes the board while people vote or read the summary', () => {
    expect(RETRO_STAGE_RULES.voting.canArrangeBoard).toBe(false)
    expect(RETRO_STAGE_RULES.summary.canArrangeBoard).toBe(false)
  })

  it('never shows votes, a summary or action items while writing', () => {
    const rules = RETRO_STAGE_RULES.writing
    expect(rules.showsVotes || rules.showsSummary || rules.showsActionItems).toBe(false)
  })
})
