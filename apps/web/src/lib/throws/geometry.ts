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
