import type { Copy } from './i18n/en.ts'
import { TABLE_MOOD, type TableMood } from './table-mood.ts'

type HintOf = (missing: number, copy: Copy) => string | null

const HINT_BY_MOOD: Record<TableMood, HintOf> = {
  [TABLE_MOOD.alone]: (_missing, copy) => copy.room.mood.alone,
  [TABLE_MOOD.gathering]: (_missing, copy) => copy.room.mood.gathering,
  [TABLE_MOOD.allVoted]: (_missing, copy) => copy.room.mood.allVoted,
  [TABLE_MOOD.waiting]: (missing, copy) => copy.room.mood.waiting(missing),
  [TABLE_MOOD.voting]: () => null,
  [TABLE_MOOD.revealed]: () => null,
}

export function moodHintOf(mood: TableMood, missing: number, copy: Copy): string | null {
  return HINT_BY_MOOD[mood](missing, copy)
}
