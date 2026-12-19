export const MAX_PARTICIPANTS_PER_ROOM = 30
export const MAX_NAME_LENGTH = 30
export const MIN_CUSTOM_CARDS = 2
export const MAX_CUSTOM_CARDS = 20
export const MAX_CARD_LENGTH = 8
export const MIN_RETRO_COLUMNS = 1
export const MAX_RETRO_COLUMNS = 6
export const MAX_RETRO_COLUMN_TITLE_LENGTH = 40
export const MAX_RETRO_CARD_LENGTH = 280
export const MAX_RETRO_CARDS_PER_ROOM = 300
export const MAX_RETRO_CARDS_PER_PARTICIPANT = 20
export const MAX_RETRO_ACTION_ITEMS = 30
export const MAX_RETRO_ACTION_TEXT_LENGTH = 280
// A typist sends a draft update after each pause (about four a second), far more than any other event.
export const MAX_RETRO_DRAFT_UPDATES_PER_TEN_SECONDS = 200
export const MAX_CARD_NOTE_URL_LENGTH = 2048
export const MAX_CARD_NOTE_LABEL_LENGTH = 60
export const MAX_GROUPS = 8
export const MAX_GROUP_NAME_LENGTH = 20
export const MAX_HISTORY_ENTRIES = 50
export const MIN_TIMER_SECONDS = 10
export const MAX_TIMER_SECONDS = 30 * 60
// Offered as one-tap choices; any value between the limits is accepted.
export const TIMER_PRESET_SECONDS = [30, 60, 120, 180, 300] as const
