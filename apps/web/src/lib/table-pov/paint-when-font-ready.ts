type Fonts = Pick<FontFaceSet, 'check'> & { load: (font: string) => Promise<unknown> }

export function paintWhenFontReady(
  fonts: Fonts,
  font: string,
  paint: () => void,
  onRepaint: () => void,
): void {
  paint()
  if (fonts.check(font)) return
  fonts
    .load(font)
    .then(() => {
      paint()
      onRepaint()
    })
    .catch(() => {})
}
