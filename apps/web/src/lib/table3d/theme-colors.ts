export const TABLE3D_THEME = { light: 'light', dark: 'dark' } as const
export type Table3dTheme = (typeof TABLE3D_THEME)[keyof typeof TABLE3D_THEME]

interface Table3dColors {
  felt: string
  rail: string
  // The app's --primary token, which the scene cannot read from CSS.
  primary: string
  // Scales the scene's lights; the night table is lit more softly, like the 2D felt in dark mode.
  light: number
}

// Felt and rail base tones from DESIGN.md; the scene's light adds the lit centre and darker edge.
const COLORS_BY_THEME: Record<Table3dTheme, Table3dColors> = {
  [TABLE3D_THEME.light]: { felt: '#c9dfc5', rail: '#8d7053', primary: '#2f6f5e', light: 1 },
  [TABLE3D_THEME.dark]: { felt: '#1a2a20', rail: '#4d3c2c', primary: '#7fae95', light: 0.85 },
}

export function table3dColorsFor(theme: Table3dTheme): Table3dColors {
  return COLORS_BY_THEME[theme]
}
