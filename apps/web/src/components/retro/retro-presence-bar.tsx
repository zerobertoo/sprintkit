import type { BaseParticipantView } from '@sprintkit/shared'
import { Crown, Shuffle, UserX, WifiOff } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useCallback, useId, useRef, useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import { useDismissOnOutside } from '../../hooks/use-dismiss-on-outside.ts'
import { usePresenceAnnouncement } from '../../hooks/use-presence-announcement.ts'
import { ALL_PRESENCE_KINDS } from '../../lib/presence-changes.ts'
import { Avatar } from '../ui/avatar.tsx'
import { Button } from '../ui/button.tsx'

const VISIBLE_AVATARS = 6

interface RetroPresenceBarProps {
  participants: readonly BaseParticipantView[]
  viewerId: string
  facilitatorId: string
  onRemove: (participantId: string) => void
  onRegenerateAvatar: () => void
}

export function RetroPresenceBar({
  participants,
  viewerId,
  facilitatorId,
  onRemove,
  onRegenerateAvatar,
}: RetroPresenceBarProps) {
  const copy = useCopy()
  const reduced = useReducedMotion()
  const listId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const announcement = usePresenceAnnouncement(participants, viewerId, ALL_PRESENCE_KINDS)
  const isFacilitator = viewerId === facilitatorId

  const connected = participants.filter((person) => person.connected)
  // The viewer comes first so there is always a face that means "me".
  const ordered = [...connected].sort(
    (first, second) => Number(second.id === viewerId) - Number(first.id === viewerId),
  )
  const shown = ordered.slice(0, VISIBLE_AVATARS)
  const hiddenCount = ordered.length - shown.length

  const close = useCallback(() => setOpen(false), [])
  useDismissOnOutside(open, close, rootRef)

  return (
    <div ref={rootRef} className="relative flex min-w-0 items-center gap-3">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={copy.retro.presence.open(connected.length)}
        onClick={() => setOpen(!open)}
        className="inline-flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-1 hover:bg-accent"
      >
        <span className="flex items-center -space-x-2">
          <AnimatePresence initial={false}>
            {shown.map((person) => (
              <motion.span
                key={person.id}
                layout={!reduced}
                initial={{ opacity: 0, scale: reduced ? 1 : 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: reduced ? 1 : 0.5 }}
                transition={{ duration: 0.2 }}
                className={`rounded-full border-2 border-background ${
                  person.id === viewerId ? 'ring-2 ring-primary' : ''
                }`}
              >
                <Avatar seed={person.avatarSeed} />
              </motion.span>
            ))}
          </AnimatePresence>
          {hiddenCount > 0 && (
            <span className="relative z-10 grid size-8 place-items-center rounded-full border-2 border-background bg-accent font-mono text-xs">
              +{hiddenCount}
            </span>
          )}
        </span>
        <span className="font-mono text-xs text-muted-foreground">
          {copy.retro.presence.here(connected.length)}
        </span>
      </button>

      <p
        role="status"
        aria-live="polite"
        className="min-h-5 text-[0.8125rem] text-muted-foreground"
      >
        {announcement &&
          (announcement.kind === 'joined' || announcement.kind === 'returned'
            ? copy.retro.presence.joined(announcement.name)
            : copy.retro.presence.left(announcement.name))}
      </p>

      {open && (
        <section
          id={listId}
          aria-label={copy.retro.presence.label}
          className="absolute top-full left-0 z-30 mt-1 w-[min(22rem,calc(100vw-2rem))] rounded-md border border-border-strong bg-surface p-2 shadow-small-card"
        >
          <ul className="m-0 flex max-h-[min(24rem,60svh)] list-none flex-col gap-1 overflow-y-auto p-0">
            {participants.map((person) => (
              <li key={person.id} className="flex items-center gap-3 rounded-md px-2 py-1">
                <Avatar seed={person.avatarSeed} dimmed={!person.connected} />
                <span className="min-w-0 flex-1 truncate text-[0.8125rem]">
                  {person.name}
                  {person.id === viewerId && (
                    <span className="text-muted-foreground"> ({copy.seat.you})</span>
                  )}
                  {!person.connected && (
                    <span className="ml-2 inline-flex items-center gap-1 font-mono text-xs text-muted-foreground">
                      <WifiOff className="size-3" aria-hidden="true" />
                      {copy.retro.presence.disconnected}
                    </span>
                  )}
                </span>
                {person.id === facilitatorId && (
                  <span
                    className="inline-flex items-center gap-1 font-mono text-xs text-olive"
                    title={copy.seat.facilitator}
                  >
                    <Crown className="size-3.5" aria-hidden="true" />
                    {copy.seat.facilitator}
                  </span>
                )}
                {person.id === viewerId && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={copy.retro.presence.newFace}
                    title={copy.retro.presence.newFaceHint}
                    onClick={onRegenerateAvatar}
                  >
                    <Shuffle className="size-4" aria-hidden="true" />
                  </Button>
                )}
                {isFacilitator && person.id !== viewerId && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={copy.seat.removeFor(person.name)}
                    title={copy.seat.removeFor(person.name)}
                    onClick={() => onRemove(person.id)}
                  >
                    <UserX className="size-4" aria-hidden="true" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
