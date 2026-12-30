// One pending timeout per room, so timer and reveal deadlines don't wait for the next maintenance run.
export class TimerScheduler {
  private readonly pending = new Map<string, NodeJS.Timeout>()

  schedule(roomId: string, delayMs: number, onDue: () => void): void {
    this.cancel(roomId)
    const handle = setTimeout(() => {
      this.pending.delete(roomId)
      onDue()
    }, delayMs)
    // A pending timer must never keep the process alive on shutdown.
    handle.unref()
    this.pending.set(roomId, handle)
  }

  cancel(roomId: string): void {
    const handle = this.pending.get(roomId)
    if (handle === undefined) return
    clearTimeout(handle)
    this.pending.delete(roomId)
  }

  cancelAll(): void {
    for (const handle of this.pending.values()) clearTimeout(handle)
    this.pending.clear()
  }
}
