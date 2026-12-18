import type { TableMood } from './table-mood.ts'

export interface MoodAnnouncement {
  mood: TableMood
  text: string
}

// The count in "2 missing" changes with every vote; only a change of mood is worth reading out.
export function nextMoodAnnouncement(
  previous: MoodAnnouncement,
  mood: TableMood,
  hint: string | null,
): MoodAnnouncement {
  return previous.mood === mood ? previous : { mood, text: hint ?? '' }
}
