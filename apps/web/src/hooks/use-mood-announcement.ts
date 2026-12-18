import { useEffect, useState } from 'react'
import { type MoodAnnouncement, nextMoodAnnouncement } from '../lib/mood-announcement.ts'
import type { TableMood } from '../lib/table-mood.ts'

export function useMoodAnnouncement(
  mood: TableMood,
  hint: string | null,
  turnKey: string | null = null,
): string {
  const [announcement, setAnnouncement] = useState<MoodAnnouncement>({
    mood,
    text: hint ?? '',
    turnKey,
  })
  useEffect(() => {
    setAnnouncement((previous) => nextMoodAnnouncement(previous, mood, hint, turnKey))
  }, [mood, hint, turnKey])
  return announcement.text
}
