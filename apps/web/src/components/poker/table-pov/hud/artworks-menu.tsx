import { WALL_PICTURES_ROUTE, type WallPictureCredit } from '@sprintkit/shared'
import { ExternalLink, Palette } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useCopy } from '../../../../hooks/use-copy.ts'
import { useDismissOnOutside } from '../../../../hooks/use-dismiss-on-outside.ts'
import { Button } from '../../../ui/button.tsx'

type Listing = { pictures: WallPictureCredit[] } | { failed: true }

async function fetchListing(signal: AbortSignal): Promise<Listing> {
  const response = await fetch(WALL_PICTURES_ROUTE, { signal })
  const pictures: unknown = response.ok ? await response.json() : null
  if (!Array.isArray(pictures) || pictures.length === 0) return { failed: true }
  return { pictures }
}

/** Who painted the pictures on the walls, which change every week. */
export function ArtworksMenu() {
  const copy = useCopy()
  const [open, setOpen] = useState(false)
  const [listing, setListing] = useState<Listing | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const close = useCallback(() => {
    setOpen(false)
    if (panelRef.current?.contains(document.activeElement)) {
      triggerRef.current?.focus({ preventScroll: true })
    }
  }, [])
  const insideRefs = useMemo(() => [containerRef], [])
  useDismissOnOutside(open, close, insideRefs)

  useEffect(() => {
    if (!open) return
    panelRef.current?.focus({ preventScroll: true })
    const request = new AbortController()
    setListing(null)
    fetchListing(request.signal)
      .catch((): Listing => ({ failed: true }))
      .then((result) => {
        if (!request.signal.aborted) setListing(result)
      })
    return () => request.abort()
  }, [open])

  let status: string | null = null
  if (!listing) status = copy.artworks.loading
  else if ('failed' in listing) status = copy.artworks.failed

  return (
    <div ref={containerRef} className="absolute bottom-4 left-4 cursor-default">
      <Button
        ref={triggerRef}
        data-hud-block
        variant="outline"
        size="icon"
        className="rounded-full bg-surface"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={copy.artworks.title}
        title={copy.artworks.title}
        onClick={() => setOpen((current) => !current)}
      >
        <Palette className="size-4" aria-hidden="true" />
      </Button>
      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label={copy.artworks.title}
          tabIndex={-1}
          className="absolute bottom-full left-0 z-50 mb-2 flex max-h-[calc(var(--stage-height)-5.5rem)] w-80 max-w-[calc(100cqw-2rem)] cursor-default flex-col gap-2 overflow-y-auto rounded-lg border border-border bg-surface p-3 text-left text-foreground shadow-card select-text"
        >
          <div>
            <p className="m-0 text-[0.8125rem] font-semibold">{copy.artworks.title}</p>
            <p className="m-0 text-xs text-muted-foreground">{copy.artworks.museum}</p>
          </div>
          <p role="status" className="m-0 text-[0.8125rem] text-muted-foreground empty:hidden">
            {status}
          </p>
          {listing && 'pictures' in listing && (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {listing.pictures.map(({ slot, title, artist, date, url }) => (
                <li key={slot} className="flex gap-3">
                  <img
                    src={`${WALL_PICTURES_ROUTE}/${slot}`}
                    alt=""
                    className="size-16 shrink-0 rounded-md bg-accent object-contain"
                  />
                  <div className="flex min-w-0 flex-col gap-0.5 text-xs">
                    {url ? (
                      <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-sm text-[0.8125rem] font-medium text-primary underline underline-offset-2"
                      >
                        {title}
                        <ExternalLink className="ml-1 inline size-3" aria-hidden="true" />
                        <span className="sr-only"> {copy.artworks.newTab}</span>
                      </a>
                    ) : (
                      <span className="text-[0.8125rem] font-medium">{title}</span>
                    )}
                    {artist && <span>{artist}</span>}
                    {date && <span className="text-muted-foreground">{date}</span>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
