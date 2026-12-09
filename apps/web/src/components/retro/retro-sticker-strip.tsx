import {
  RETRO_STICKER_KINDS,
  type RetroStickerKind,
  type RetroStickerView,
} from '@sprintkit/shared'
import { Plus, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { StickerIcon } from './sticker-icons.tsx'

interface RetroStickerStripProps {
  stickers: RetroStickerView[]
  onSet: (kind: RetroStickerKind, on: boolean) => void
}

export function RetroStickerStrip({ stickers, onSet }: RetroStickerStripProps) {
  const copy = useCopy()
  const [picking, setPicking] = useState(false)
  const isMine = (kind: RetroStickerKind) => stickers.find((entry) => entry.kind === kind)?.mine

  useEffect(() => {
    if (!picking) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPicking(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [picking])

  return (
    // "contents" puts the buttons in the card's footer row, which is also what the floating picker is positioned against.
    <div className="contents">
      {stickers.map(({ kind, count, mine }) => (
        <button
          key={kind}
          type="button"
          aria-pressed={mine}
          aria-label={copy.retro.stickerToggle(copy.retro.stickerNames[kind], count, mine)}
          onClick={() => onSet(kind, !mine)}
          className={`inline-flex h-7 min-w-8 cursor-pointer items-center justify-center gap-1 rounded-full border px-2 font-mono text-xs ${
            mine
              ? 'border-primary bg-accent text-primary'
              : 'border-border text-muted-foreground hover:border-primary hover:text-primary'
          }`}
        >
          <StickerIcon kind={kind} />
          <span aria-hidden="true">{count}</span>
        </button>
      ))}
      <button
        type="button"
        aria-expanded={picking}
        aria-label={copy.retro.addSticker}
        title={copy.retro.addSticker}
        onClick={() => setPicking(!picking)}
        className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
      >
        {picking ? (
          <X className="size-3.5" aria-hidden="true" />
        ) : (
          <Plus className="size-3.5" aria-hidden="true" />
        )}
      </button>
      {picking && (
        <fieldset className="absolute top-full left-0 z-30 m-0 mt-1 flex w-max max-w-full flex-wrap gap-1 rounded-md border border-border bg-surface p-1 shadow-small-card">
          <legend className="sr-only">{copy.retro.stickers}</legend>
          {RETRO_STICKER_KINDS.map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={isMine(kind) ?? false}
              aria-label={copy.retro.stickerNames[kind]}
              title={copy.retro.stickerNames[kind]}
              onClick={() => {
                onSet(kind, !isMine(kind))
                setPicking(false)
              }}
              className="inline-flex size-11 cursor-pointer items-center justify-center rounded-md hover:bg-accent"
            >
              <StickerIcon kind={kind} className="size-6" />
            </button>
          ))}
        </fieldset>
      )}
    </div>
  )
}
