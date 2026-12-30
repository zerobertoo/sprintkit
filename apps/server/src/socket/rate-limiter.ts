// In memory like the rooms: one process, so no shared store is needed.
export class RateLimiter {
  private readonly windows = new Map<string, { count: number; resetsAt: number }>()
  private readonly limit: number
  private readonly windowMs: number
  private readonly now: () => number

  // The server runs TypeScript natively, which rejects constructor parameter properties.
  constructor(limit: number, windowMs: number, now: () => number) {
    this.limit = limit
    this.windowMs = windowMs
    this.now = now
  }

  allow(key: string): boolean {
    const currentTime = this.now()
    const window = this.windows.get(key)
    if (!window || currentTime >= window.resetsAt) {
      this.windows.set(key, { count: 1, resetsAt: currentTime + this.windowMs })
      return true
    }
    window.count += 1
    return window.count <= this.limit
  }

  forget(key: string): void {
    this.windows.delete(key)
  }

  sweep(): void {
    const currentTime = this.now()
    for (const [key, window] of this.windows) {
      if (currentTime >= window.resetsAt) this.windows.delete(key)
    }
  }
}
