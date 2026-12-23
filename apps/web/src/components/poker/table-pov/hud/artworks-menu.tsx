import { WALL_PICTURES_ROUTE, type WallPictureListing } from '@sprintkit/shared'
import { ExternalLink, Palette } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useCopy, useLanguage } from '../../../../hooks/use-copy.ts'
import { useDismissOnOutside } from '../../../../hooks/use-dismiss-on-outside.ts'
import { useWallPictureStore } from '../../../../stores/wall-picture-store.ts'
import { Button } from '../../../ui/button.tsx'
import { ArtworksRefresh } from './artworks-refresh.tsx'

type Listing = WallPictureListing | { failed: true }

async function fetchListing(signal: AbortSignal): Promise<Listing> {
  const response = await fetch(WALL_PICTURES_ROUTE, { signal })
  if (!response.ok) return { failed: true }
  const listing: WallPictureListing = await response.json()
  // the cooldown is timed by the server, whatever this device's clock says
  const skew = Date.now() - Date.parse(response.headers.get('date') ?? '') || 0
  return { ...listing, refreshAvailableAt: listing.refreshAvailableAt + skew }
}

/** Who painted the pictures on the walls, which change every week. */
export function ArtworksMenu({ isFacilitator }: { isFacilitator: boolean }) {
  const language = useLanguage()
  const edition = useWallPictureStore((state) => state.edition)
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
  }, [open])

  // asked again when someone changes the pictures; the old list stays up meanwhile
  useEffect(() => {
    if (!open) return
    const request = new AbortController()
    fetchListing(request.signal)
      .catch((): Listing => ({ failed: true }))
      .then((result) => {
        if (request.signal.aborted) return
        setListing(result)
        // catches the weekly turnover on a page that stayed open
        if ('edition' in result) useWallPictureStore.setState({ edition: result.edition })
      })
    return () => request.abort()
  }, [open, edition])

  const loaded = listing && 'pictures' in listing ? listing : null
  let status: string | null = null
  if (!listing) status = copy.artworks.loading
  else if (!loaded || loaded.pictures.length === 0) status = copy.artworks.failed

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
          className="absolute bottom-full left-0 z-50 mb-2 flex max-h-[calc(var(--stage-height)-7rem)] w-80 max-w-[calc(100cqw-2rem)] cursor-default flex-col gap-2 overflow-y-auto rounded-lg border border-border bg-surface p-3 text-left text-foreground shadow-card select-text"
        >
          <div>
            <p className="m-0 text-[0.8125rem] font-semibold">{copy.artworks.title}</p>
            <p className="m-0 text-xs text-muted-foreground">{copy.artworks.museum}</p>
          </div>
          <p role="status" className="m-0 text-[0.8125rem] text-muted-foreground empty:hidden">
            {status}
          </p>
          {loaded && loaded.pictures.length > 0 && (
            <ul className="-m-0.5 flex min-h-20 list-none flex-col gap-3 overflow-y-auto p-0.5">
              {loaded.pictures.map(({ slot, title, artist, date, url }) => (
                <li key={slot} className="flex gap-3">
                  <img
                    src={`${WALL_PICTURES_ROUTE}/${slot}?edition=${loaded.edition}`}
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
          {loaded && (
            <div className="flex flex-col gap-2 border-t border-border pt-2 text-xs">
              <p className="m-0 text-muted-foreground">
                {copy.artworks.nextChange(
                  new Intl.DateTimeFormat(language, {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                  }).format(loaded.nextChangeAt),
                )}
              </p>
              {isFacilitator && <ArtworksRefresh availableAt={loaded.refreshAvailableAt} />}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
