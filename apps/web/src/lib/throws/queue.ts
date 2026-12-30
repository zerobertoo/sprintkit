export const MAX_CONCURRENT_THROW_ANIMATIONS = 6

// Extra throws are dropped, so a flood never freezes anyone's browser.
export function admitThrow(
  active: readonly string[],
  eventId: string,
  limit = MAX_CONCURRENT_THROW_ANIMATIONS,
): { active: string[]; admitted: boolean } {
  if (active.includes(eventId) || active.length >= limit) {
    return { active: [...active], admitted: false }
  }
  return { active: [...active, eventId], admitted: true }
}

export function releaseThrow(active: readonly string[], eventId: string): string[] {
  return active.filter((id) => id !== eventId)
}
