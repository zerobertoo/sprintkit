const SIXTY_HZ_FRAME_MS = 1000 / 60
const SAMPLED_FRAMES = 20

export function typicalFrameMs(gaps: readonly number[]): number {
  const sorted = [...gaps].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)] ?? SIXTY_HZ_FRAME_MS
}

let displayFrame = SIXTY_HZ_FRAME_MS

/** How far apart this browser draws frames when it has nothing to do: 33 ms in an energy saver. */
export const displayFrameMs = () => displayFrame

export function measureDisplayFrameMs(): Promise<void> {
  return new Promise((resolve) => {
    const gaps: number[] = []
    let previous: number | null = null
    const sample = (time: number) => {
      if (previous !== null) gaps.push(time - previous)
      previous = time
      if (gaps.length < SAMPLED_FRAMES) return void requestAnimationFrame(sample)
      displayFrame = typicalFrameMs(gaps)
      resolve()
    }
    requestAnimationFrame(sample)
  })
}
