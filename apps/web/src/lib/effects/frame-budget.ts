interface FrameBudgetOptions {
  windowSize?: number
  slowMs?: number
  slowShare?: number
}

/** `record` latches: once tripped it stays true, so the effect that tripped it stays off. */
export function createFrameBudget({
  windowSize = 60,
  slowMs = 24,
  slowShare = 0.3,
}: FrameBudgetOptions = {}): { record: (deltaMs: number) => boolean } {
  const recent: boolean[] = []
  let tripped = false

  return {
    record(deltaMs) {
      if (tripped) return true
      recent.push(deltaMs > slowMs)
      if (recent.length > windowSize) recent.shift()
      if (recent.length === windowSize) {
        const slow = recent.filter(Boolean).length
        tripped = slow / windowSize >= slowShare
      }
      return tripped
    },
  }
}
