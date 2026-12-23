import { createHash, timingSafeEqual } from 'node:crypto'

// Hashing first gives both sides the same length, which timingSafeEqual requires.
export function isAccessCodeValid(expected: string, received: string | undefined): boolean {
  if (received === undefined) return false
  const digest = (value: string) => createHash('sha256').update(value).digest()
  return timingSafeEqual(digest(expected), digest(received))
}
