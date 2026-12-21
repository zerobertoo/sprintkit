import { describe, expect, it } from 'vitest'
import { TABLE3D_THEME, table3dColorsFor } from './theme-colors.ts'

describe('table3dColorsFor', () => {
  it('uses the DESIGN.md felt and rail in the light theme', () => {
    const colors = table3dColorsFor(TABLE3D_THEME.light)
    expect(colors.felt).toBe('#c9dfc5')
    expect(colors.rail).toBe('#8d7053')
  })

  it('uses the DESIGN.md felt and rail in the dark theme', () => {
    const colors = table3dColorsFor(TABLE3D_THEME.dark)
    expect(colors.felt).toBe('#1a2a20')
    expect(colors.rail).toBe('#4d3c2c')
  })

  it('lights the table at night more softly than by day', () => {
    expect(table3dColorsFor(TABLE3D_THEME.dark).light).toBeLessThan(
      table3dColorsFor(TABLE3D_THEME.light).light,
    )
    expect(table3dColorsFor(TABLE3D_THEME.dark).light).toBeGreaterThan(0)
  })
})
