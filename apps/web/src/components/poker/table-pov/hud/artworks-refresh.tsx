import { type Ack, ERROR_CODE } from '@sprintkit/shared'
import { useEffect, useId, useRef, useState } from 'react'
import { useCopy, useLanguage } from '../../../../hooks/use-copy.ts'
import { useWallPictureStore } from '../../../../stores/wall-picture-store.ts'
import { Button } from '../../../ui/button.tsx'

/** The facilitator's way to change the pictures ahead of the week, asked twice. */
export function ArtworksRefresh({ availableAt }: { availableAt: number }) {
  const copy = useCopy()
  const language = useLanguage()
  const refresh = useWallPictureStore((state) => state.refresh)
  const refreshing = useWallPictureStore((state) => state.refreshing)
  const [confirming, setConfirming] = useState(false)
  const [result, setResult] = useState<Ack | null>(null)
  const cooling = Date.now() < availableAt

  const messageId = useId()
  const confirmRef = useRef<HTMLButtonElement>(null)
  const refreshRef = useRef<HTMLButtonElement>(null)
  const wasConfirming = useRef(false)
  const unavailable = cooling || refreshing

  // focus moves once per step, so a re-render never pulls it away from "Cancel"
  useEffect(() => {
    if (confirming) confirmRef.current?.focus()
    else if (wasConfirming.current) refreshRef.current?.focus()
    wasConfirming.current = confirming
  }, [confirming])

  async function confirm() {
    setConfirming(false)
    setResult(await refresh())
  }

  // the warning holds the place of every later message, so that no step resizes the panel
  let message = copy.artworks.refreshWarning
  if (refreshing) message = copy.artworks.refreshing
  else if (result?.ok) message = copy.artworks.refreshed
  else if (result) {
    message =
      result.error === ERROR_CODE.rateLimited ? copy.artworks.tooSoon : copy.artworks.refreshFailed
  }

  return (
    <>
      <p
        id={messageId}
        role="status"
        className={`m-0 min-h-8 leading-4 ${confirming ? '' : 'text-muted-foreground'}`}
      >
        {message}
      </p>
      {confirming ? (
        <div className="flex gap-2">
          <Button
            variant="primary"
            className="flex-1"
            ref={confirmRef}
            aria-describedby={messageId}
            onClick={() => void confirm()}
          >
            {copy.artworks.confirm}
          </Button>
          <Button className="flex-1" onClick={() => setConfirming(false)}>
            {copy.artworks.cancel}
          </Button>
        </div>
      ) : (
        // not `disabled`: the button has to keep the keyboard focus
        <Button
          ref={refreshRef}
          aria-disabled={unavailable}
          className="aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
          onClick={() => {
            if (unavailable) return
            setResult(null)
            setConfirming(true)
          }}
        >
          {cooling
            ? copy.artworks.availableAgain(
                new Intl.DateTimeFormat(language, {
                  dateStyle: 'short',
                  timeStyle: 'short',
                }).format(availableAt),
              )
            : copy.artworks.refresh}
        </Button>
      )}
    </>
  )
}
