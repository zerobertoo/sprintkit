import { MAX_RETRO_COLUMN_TITLE_LENGTH, MAX_RETRO_COLUMNS } from '@sprintkit/shared'
import { describe, expect, it } from 'vitest'
import { LANGUAGES } from './i18n/language.ts'
import {
  DEFAULT_RETRO_TEMPLATE_ID,
  RETRO_TEMPLATES,
  retroTemplateColumns,
} from './retro-templates.ts'

describe('retro templates', () => {
  it('have unique ids and include the default one', () => {
    const ids = RETRO_TEMPLATES.map(({ id }) => id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toContain(DEFAULT_RETRO_TEMPLATE_ID)
  })

  it('offer valid column titles in every interface language', () => {
    for (const template of RETRO_TEMPLATES) {
      for (const language of LANGUAGES) {
        const titles = retroTemplateColumns(template.id, language).map(({ title }) => title)
        expect(titles.length).toBeGreaterThan(0)
        expect(titles.length).toBeLessThanOrEqual(MAX_RETRO_COLUMNS)
        for (const title of titles) {
          expect(title.trim()).toBe(title)
          expect(title.length).toBeGreaterThan(0)
          expect(title.length).toBeLessThanOrEqual(MAX_RETRO_COLUMN_TITLE_LENGTH)
        }
      }
    }
  })

  it('give every language the same number of columns', () => {
    for (const template of RETRO_TEMPLATES) {
      const counts = LANGUAGES.map((language) => retroTemplateColumns(template.id, language).length)
      expect(new Set(counts).size).toBe(1)
    }
  })

  it('give every column exactly one tone, the same in every language', () => {
    for (const template of RETRO_TEMPLATES) {
      for (const language of LANGUAGES) {
        expect(retroTemplateColumns(template.id, language)).toHaveLength(template.tones.length)
      }
    }
  })

  it('use the tones agreed in the design', () => {
    const tonesOf = (id: (typeof RETRO_TEMPLATES)[number]['id']) =>
      retroTemplateColumns(id, 'en').map(({ tone }) => tone)
    expect(tonesOf('went-well')).toEqual(['positive', 'negative'])
    expect(tonesOf('start-stop-continue')).toEqual(['positive', 'negative', 'neutral'])
    expect(tonesOf('four-ls')).toEqual(['positive', 'neutral', 'negative', 'neutral'])
    expect(tonesOf('mad-sad-glad')).toEqual(['negative', 'negative', 'positive'])
  })
})
