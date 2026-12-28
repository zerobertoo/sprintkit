// The body is padded by the safe-area insets, which floating panels positioned against the window would ignore.
export function sideMargins(minimum: number): { left: number; right: number } {
  const { paddingLeft, paddingRight } = window.getComputedStyle(document.body)
  return {
    left: minimum + (Number.parseFloat(paddingLeft) || 0),
    right: minimum + (Number.parseFloat(paddingRight) || 0),
  }
}
