import { describe, expect, it } from 'vitest'
import { TABLE3D_THEME, table3dColorsFor } from './theme-colors.ts'

describe('table3dColorsFor', () => {
  it('uses the DESIGN.md felt and rail in the light theme', () => {
    const colors = table3dColorsFor(TABLE3D_THEME.light)
    expect(colors.felt).toBe('#86b892')
    expect(colors.rail).toBe('#8d7053')
  })

  it('uses the DESIGN.md felt and rail in the dark theme', () => {
    const colors = table3dColorsFor(TABLE3D_THEME.dark)
    expect(colors.felt).toBe('#2b5543')
    expect(colors.rail).toBe('#4d3c2c')
  })
})
