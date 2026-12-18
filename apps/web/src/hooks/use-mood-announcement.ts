import { useEffect, useState } from 'react'
import { type MoodAnnouncement, nextMoodAnnouncement } from '../lib/mood-announcement.ts'
import type { TableMood } from '../lib/table-mood.ts'

export function useMoodAnnouncement(mood: TableMood, hint: string | null): string {
  const [announcement, setAnnouncement] = useState<MoodAnnouncement>({
    mood,
    text: hint ?? '',
  })
  useEffect(() => {
    setAnnouncement((previous) => nextMoodAnnouncement(previous, mood, hint))
  }, [mood, hint])
  return announcement.text
}
