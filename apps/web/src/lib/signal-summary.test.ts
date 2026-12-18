import { describe, expect, it } from 'vitest'
import { en } from './i18n/en.ts'
import { ptBR } from './i18n/pt-br.ts'
import { signalSummaryText, summarizeSignals } from './signal-summary.ts'

describe('summarizeSignals', () => {
  it('counts each kind and ignores people with no signal', () => {
    expect(
      summarizeSignals([
        { signal: 'hand' },
        { signal: null },
        { signal: 'context' },
        { signal: 'context' },
      ]),
    ).toEqual({ hand: 1, context: 2, time: 0 })
  })

  it('counts nothing for an empty table', () => {
    expect(summarizeSignals([])).toEqual({ hand: 0, context: 0, time: 0 })
  })
})

describe('signalSummaryText', () => {
  it('is null when nobody raised a signal, so the line stays empty', () => {
    expect(signalSummaryText({ hand: 0, context: 0, time: 0 }, en)).toBeNull()
  })

  it('reads naturally in English, singular and plural', () => {
    expect(signalSummaryText({ hand: 1, context: 0, time: 0 }, en)).toBe('1 wants to talk')
    expect(signalSummaryText({ hand: 0, context: 2, time: 0 }, en)).toBe('2 need context')
    expect(signalSummaryText({ hand: 1, context: 0, time: 3 }, en)).toBe(
      '1 wants to talk · 3 need more time',
    )
  })

  it('reads naturally in Portuguese, singular and plural', () => {
    expect(signalSummaryText({ hand: 1, context: 0, time: 0 }, ptBR)).toBe('1 quer falar')
    expect(signalSummaryText({ hand: 0, context: 2, time: 0 }, ptBR)).toBe('2 precisam de contexto')
    expect(signalSummaryText({ hand: 2, context: 1, time: 0 }, ptBR)).toBe(
      '2 querem falar · 1 precisa de contexto',
    )
  })
})
