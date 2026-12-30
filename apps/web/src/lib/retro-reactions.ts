import { RETRO_STICKER_KINDS, type RetroStickerView } from '@sprintkit/shared'

// Ties follow the kind order so the note never reshuffles; the viewer's own reaction always shows.
export function topReactions(
  stickers: RetroStickerView[],
  limit: number,
): { shown: RetroStickerView[]; hidden: number } {
  const used = stickers
    .filter(({ count }) => count > 0)
    .sort(
      (first, second) =>
        second.count - first.count ||
        RETRO_STICKER_KINDS.indexOf(first.kind) - RETRO_STICKER_KINDS.indexOf(second.kind),
    )
  const shown = used.slice(0, limit)
  const own = used.find(({ mine }) => mine)
  if (own && !shown.includes(own) && shown.length > 0) shown[shown.length - 1] = own
  return { shown, hidden: used.length - shown.length }
}
