import type { ParticipantView, PokerRoomView } from '@sprintkit/shared'
import { Check, ChevronLeft, ChevronRight, Crown, WifiOff } from 'lucide-react'
import { useCopy } from '../../../../hooks/use-copy.ts'
import { useReactionBubbles } from '../../../../hooks/use-reaction-bubbles.ts'
import { groupBadgeOf } from '../../../../lib/group-palette.ts'
import { isParticipantInTurn } from '../../../../lib/group-turn.ts'
import {
  type SeatActionHandlers,
  type SeatAim,
  seatActionsOf,
} from '../../../../lib/seat-actions.ts'
import { SEAT_STATUS_TEXT, seatStatusOf } from '../../../../lib/seat-status.ts'
import { TAG_SIZE } from '../../../../lib/table-pov/tag-layout.ts'
import { Avatar } from '../../../ui/avatar.tsx'
import { AimTargetOverlay } from '../../aim-target-overlay.tsx'
import { ReactionBubbles } from '../../reaction-bubbles.tsx'
import { SeatMenu } from '../../seat-menu.tsx'
import { SignalBadge } from '../../signal-badge.tsx'

interface SeatTagsProps {
  view: PokerRoomView
  colleagues: ParticipantView[]
  // Null until the cards are turned over.
  votes: Record<string, string> | null
  actions: SeatActionHandlers
  register: (participantId: string, element: HTMLLIElement | null) => void
  aimOf: (participant: ParticipantView) => SeatAim | undefined
}

// Unseen but still there: throws fly to it, and the keyboard still reaches the person.
const OFF_FRAME =
  'data-off-frame:not-focus-within:not-has-[[aria-expanded=true]]:not-has-[[data-reaction-bubble]]:opacity-0 data-off-frame:not-focus-within:not-has-[[aria-expanded=true]]:not-has-[[data-reaction-bubble]]:pointer-events-none data-off-frame:not-focus-within:not-has-[[aria-expanded=true]]:not-has-[[data-reaction-bubble]]:**:pointer-events-none'

export function SeatTags({ view, colleagues, votes, actions, register, aimOf }: SeatTagsProps) {
  const copy = useCopy()
  const reactions = useReactionBubbles()

  const aiming = colleagues.some((participant) => aimOf(participant))

  return (
    <ul
      // Above the other controls while aiming, so none of them takes the tap meant for a person.
      className={`pointer-events-none absolute inset-0 m-0 list-none p-0 ${aiming ? 'z-40' : ''}`}
    >
      {colleagues.map((participant) => {
        const inTurn = isParticipantInTurn(view, participant)
        const vote = votes?.[participant.id]
        const badge = groupBadgeOf(view.groups, participant.groupId, copy.groups.noGroup)
        const { onMakeFacilitator, onRemove, moveToGroup } = seatActionsOf(
          view,
          participant,
          actions,
        )
        const voted = participant.hasVoted && inTurn
        const status = SEAT_STATUS_TEXT[seatStatusOf(participant, inTurn)](copy)
        const avatar = (
          <Avatar seed={participant.avatarSeed} size="medium" dimmed={!participant.connected} />
        )

        const signalText = participant.signal ? copy.signals.badge[participant.signal] : null
        const details = [badge?.name, signalText].filter(Boolean).join(' · ')
        const hasMenu = Boolean(onMakeFacilitator || onRemove || moveToGroup)
        const aim = aimOf(participant)

        return (
          // biome-ignore lint/a11y/useKeyWithClickEvents: the keyboard opens the menu on its button; this only widens the pointer target
          <li
            key={participant.id}
            // The press outside the avatar already closed an open menu; opening it again would undo that.
            onPointerDown={(event) => {
              const trigger = event.currentTarget.querySelector('button[aria-expanded]')
              event.currentTarget.dataset.menuWasOpen = trigger?.ariaExpanded ?? ''
            }}
            onClick={(event) => {
              const target = event.target as Element
              // The menu is portaled out of the tag, yet its clicks still arrive here.
              if (!event.currentTarget.contains(target) || target.closest('button')) return
              if (event.currentTarget.dataset.menuWasOpen === 'true') return
              event.currentTarget.querySelector<HTMLButtonElement>('button[aria-expanded]')?.click()
            }}
            ref={(element) => register(participant.id, element)}
            data-seat-tag
            // Without a menu to focus, the tag itself takes the focus that reveals its details.
            tabIndex={details && !hasMenu ? 0 : undefined}
            className={`group/tag pointer-events-auto absolute top-0 left-0 flex ${hasMenu ? 'cursor-pointer' : 'cursor-default'} items-center gap-1.5 rounded-full border border-border bg-surface pr-2 text-foreground shadow-small-card focus-within:z-20 hover:z-20 focus:z-20 has-[[data-reaction-bubble]]:z-10 ${OFF_FRAME}`}
            style={{ width: TAG_SIZE.width, height: TAG_SIZE.height }}
          >
            {aim && <AimTargetOverlay {...aim} />}
            <ChevronLeft
              aria-hidden="true"
              className="absolute top-1/2 -left-1 hidden size-4 -translate-y-1/2 group-data-[edge=left]/tag:block"
            />
            <ChevronRight
              aria-hidden="true"
              className="absolute top-1/2 -right-1 hidden size-4 -translate-y-1/2 group-data-[edge=right]/tag:block"
            />
            <div className="relative ml-0.5 size-11 shrink-0" data-participant-id={participant.id}>
              <ReactionBubbles
                bubbles={reactions.live.filter(
                  ({ participantId }) => participantId === participant.id,
                )}
                onDone={reactions.release}
              />
              {hasMenu ? (
                <SeatMenu
                  participantName={participant.name}
                  onMakeFacilitator={onMakeFacilitator}
                  onRemove={onRemove}
                  moveToGroup={moveToGroup}
                >
                  {avatar}
                </SeatMenu>
              ) : (
                avatar
              )}
              <SignalBadge signal={participant.signal} />
              {participant.id === view.facilitatorId && (
                <span
                  className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full border-2 border-background bg-ochre text-ochre-foreground"
                  title={copy.seat.facilitator}
                >
                  <Crown className="size-2.5" aria-hidden="true" />
                  <span className="sr-only">{copy.seat.facilitator}</span>
                </span>
              )}
            </div>
            <span className="flex min-w-0 flex-1 flex-col text-xs leading-tight">
              <span className="flex items-center gap-1">
                {badge && (
                  <span
                    className="size-2.5 shrink-0 rounded-full border border-current"
                    style={{ background: badge.color ?? 'transparent' }}
                    title={badge.name}
                  >
                    <span className="sr-only">{badge.name}</span>
                  </span>
                )}
                <span className="truncate font-medium" title={participant.name}>
                  {participant.name}
                </span>
              </span>
              <span className="flex items-center gap-1 text-muted-foreground">
                {!participant.connected && <WifiOff className="size-3" aria-hidden="true" />}
                {participant.connected && voted && !vote && (
                  <Check className="size-3 text-primary" aria-hidden="true" />
                )}
                <span className={vote ? 'sr-only' : 'truncate'} title={status}>
                  {status}
                </span>
                {vote && (
                  <span className="font-mono text-base leading-none font-semibold text-foreground">
                    {vote}
                  </span>
                )}
              </span>
            </span>
            {details && (
              <span
                data-seat-details
                className="absolute top-full left-1/2 mt-1 hidden w-max max-w-48 -translate-x-1/2 rounded-md border border-border bg-surface px-2 py-1 text-xs shadow-small-card group-focus-within/tag:block group-hover/tag:block group-focus/tag:block"
              >
                {details}
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}
