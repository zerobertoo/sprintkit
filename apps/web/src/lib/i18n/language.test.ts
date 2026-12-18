import { describe, expect, it } from 'vitest'
import { en } from './en.ts'
import { resolveLanguage } from './language.ts'
import { ptBR } from './pt-br.ts'

describe('resolveLanguage', () => {
  it('prefers a stored choice over the browser', () => {
    expect(resolveLanguage('en', ['pt-BR'])).toBe('en')
    expect(resolveLanguage('pt-BR', ['en-US'])).toBe('pt-BR')
  })

  it('ignores a stored value that is not a supported language', () => {
    expect(resolveLanguage('fr', ['pt-PT'])).toBe('pt-BR')
  })

  it('picks the first supported browser language, whatever the region', () => {
    expect(resolveLanguage(null, ['fr-FR', 'pt-PT', 'en'])).toBe('pt-BR')
    expect(resolveLanguage(null, ['en-GB', 'pt-BR'])).toBe('en')
  })

  it('falls back to English', () => {
    expect(resolveLanguage(null, ['de', 'ja'])).toBe('en')
    expect(resolveLanguage(null, [])).toBe('en')
  })
})

describe('dictionaries', () => {
  it('translate the plural-sensitive entries', () => {
    expect(en.results.voteCount(1)).toBe('1 vote')
    expect(en.results.voteCount(3)).toBe('3 votes')
    expect(ptBR.results.voteCount(1)).toBe('1 voto')
    expect(ptBR.results.voteCount(3)).toBe('3 votos')
    expect(ptBR.room.votedCount(1, 4)).toBe('1/4 votou')
    expect(ptBR.room.votedCount(2, 4)).toBe('2/4 votaram')
    expect(en.room.mood.waiting(1)).toBe('1 missing')
    expect(en.room.mood.waiting(2)).toBe('2 missing')
    expect(ptBR.room.mood.waiting(1)).toBe('Falta 1')
    expect(ptBR.room.mood.waiting(2)).toBe('Faltam 2')
  })

  it('name the coffee card for screen readers in each language', () => {
    expect(en.deck.vote('☕')).toBe('Vote coffee break')
    expect(ptBR.deck.vote('☕')).toBe('Votar pausa para o café')
    expect(ptBR.deck.vote('5')).toBe('Votar 5')
  })
})
