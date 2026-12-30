// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { sideMargins } from './side-margins.ts'

describe('sideMargins', () => {
  afterEach(() => {
    document.body.removeAttribute('style')
  })

  it('keeps the minimum when the body has no padding', () => {
    expect(sideMargins(8)).toEqual({ left: 8, right: 8 })
  })

  it('adds the padding of each side to the minimum', () => {
    document.body.style.paddingLeft = '47px'
    document.body.style.paddingRight = '21.5px'
    expect(sideMargins(8)).toEqual({ left: 55, right: 29.5 })
  })

  it('ignores the top and bottom insets', () => {
    document.body.style.paddingTop = '59px'
    document.body.style.paddingBottom = '34px'
    expect(sideMargins(12)).toEqual({ left: 12, right: 12 })
  })
})
