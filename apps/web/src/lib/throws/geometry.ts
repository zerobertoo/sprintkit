import type { RetroThrowPoint } from '@sprintkit/shared'

export interface BoardRect {
  left: number
  top: number
  width: number
  height: number
}

const clampToUnit = (value: number) => Math.min(1, Math.max(0, value))

export function toBoardPoint(client: { x: number; y: number }, board: BoardRect): RetroThrowPoint {
  if (board.width <= 0 || board.height <= 0) return { x: 0, y: 0 }
  return {
    x: clampToUnit((client.x - board.left) / board.width),
    y: clampToUnit((client.y - board.top) / board.height),
  }
}

export function fromBoardPoint(point: RetroThrowPoint, board: BoardRect): { x: number; y: number } {
  return { x: board.left + point.x * board.width, y: board.top + point.y * board.height }
}

// Where the ray from `from` through `to` leaves the unit square, so the paper plane keeps flying off the screen.
export function planeExitPoint(from: RetroThrowPoint, to: RetroThrowPoint): RetroThrowPoint {
  const dx = to.x - from.x
  const dy = to.y - from.y
  if (dx === 0 && dy === 0) return to

  const distanceToBorder = (start: number, step: number) => {
    if (step === 0) return Number.POSITIVE_INFINITY
    return ((step > 0 ? 1 : 0) - start) / step
  }
  const travel = Math.min(distanceToBorder(from.x, dx), distanceToBorder(from.y, dy))
  return { x: clampToUnit(from.x + dx * travel), y: clampToUnit(from.y + dy * travel) }
}
