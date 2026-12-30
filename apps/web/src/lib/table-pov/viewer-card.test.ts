import { describe, expect, it } from 'vitest'
import { seatCardDepth } from '../table3d/seat-card-layout.ts'
import { povFov, povPose, TABLE_HEIGHT } from './camera.ts'
import { HAND_CARD_ASPECT, handLayout } from './hand-layout.ts'
import { povSeats, TABLE_CARD_WIDTH } from './seating.ts'
import { povSeatsOnStage } from './viewer-card.ts'

const SELECTED_LIFT_PX = 28

function screenY(point: [number, number, number], count: number, width: number, height: number) {
  const { position, pitch } = povPose(count)
  const up = point[1] - position[1]
  const back = point[2] - position[2]
  const y = up * Math.cos(pitch) + back * Math.sin(pitch)
  const z = back * Math.cos(pitch) - up * Math.sin(pitch)
  const halfTan = Math.tan((povFov(count, width / height) * Math.PI) / 360)
  return (height / 2) * (1 - y / -z / halfTan)
}

describe("the viewer's card on the table", () => {
  it.each([
    [2, 1872, 937],
    [8, 1872, 937],
    [18, 800, 840],
    [8, 1280, 650],
    [5, 1024, 500],
    [6, 1024, 500],
    [7, 1024, 500],
    [2, 1872, 507],
    [8, 1872, 547],
    [18, 1872, 500],
    [2, 2560, 480],
  ])('shows above the hand with %i people on a %ix%i stage', (count, width, height) => {
    const [x, , z] = povSeatsOnStage(count, { width, height }, 10)[0]?.card ?? [0, 0, 0]
    const nearEdge = screenY(
      [x, TABLE_HEIGHT, z + seatCardDepth(TABLE_CARD_WIDTH) / 2],
      count,
      width,
      height,
    )
    const layout = handLayout(10, { width, height })
    const handTop =
      Math.min(...layout.cards.map((card) => card.y)) -
      (layout.cardWidthPx * HAND_CARD_ASPECT) / 2 -
      SELECTED_LIFT_PX
    expect(nearEdge).toBeLessThan(handTop)
  })

  it.each([
    [8, 1872, 947],
    [8, 1280, 715],
    [8, 800, 847],
    [2, 1872, 947],
  ])('stays put with %i people where it already shows (%ix%i)', (count, width, height) => {
    expect(povSeatsOnStage(count, { width, height }, 10)).toEqual(povSeats(count))
  })

  it("never leaves the viewer's side of the table", () => {
    const [viewer] = povSeatsOnStage(2, { width: 3840, height: 480 }, 20)
    expect(viewer?.card[2]).toBeGreaterThan(0)
  })

  it('waits for the stage to be measured', () => {
    expect(povSeatsOnStage(8, { width: 0, height: 700 }, 10)).toEqual(povSeats(8))
  })
})
