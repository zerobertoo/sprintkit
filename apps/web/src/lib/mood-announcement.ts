import type { TableMood } from './table-mood.ts'

export interface MoodAnnouncement {
  mood: TableMood
  text: string
  // The group in turn when the announcement was made: a new turn is worth reading out even within the same mood.
  turnKey?: string | null
}

// The count in "2 missing" changes with every vote; only a new mood or a new turn is worth reading out.
export function nextMoodAnnouncement(
  previous: MoodAnnouncement,
  mood: TableMood,
  hint: string | null,
  turnKey: string | null = null,
): MoodAnnouncement {
  const unchanged = previous.mood === mood && (previous.turnKey ?? null) === turnKey
  if (unchanged) return previous
  return turnKey === null ? { mood, text: hint ?? '' } : { mood, text: hint ?? '', turnKey }
}
