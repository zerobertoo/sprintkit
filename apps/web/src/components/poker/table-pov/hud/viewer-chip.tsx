import type {
  DrinkKind,
  ErrorCode,
  PokerRoomView,
  ReactionKind,
  SignalKind,
} from '@sprintkit/shared'
import { Crown, Shuffle } from 'lucide-react'
import { useCopy } from '../../../../hooks/use-copy.ts'
import type { useReactionBubbles } from '../../../../hooks/use-reaction-bubbles.ts'
import { drinkOf } from '../../../../lib/drink.ts'
import { groupBadgeOf } from '../../../../lib/group-palette.ts'
import { Avatar } from '../../../ui/avatar.tsx'
import { ReactionBubbles } from '../../reaction-bubbles.tsx'
import { ReactionPopover } from '../../reaction-popover.tsx'
import { SignalBadge } from '../../signal-badge.tsx'
import { ThrowAimBar } from '../../throw-aim-bar.tsx'
import { DrinkMenu } from './drink-menu.tsx'

export interface ViewerChipActions {
  onRegenerateAvatar: () => void
  onSetDrink: (drink: DrinkKind) => void
  onReact: (kind: ReactionKind) => Promise<ErrorCode | 'NETWORK' | null>
  onSignal: (signal: SignalKind | null) => void
  onToggleReactions: (enabled: boolean) => void
  onToggleThrows: (enabled: boolean) => void
}

/** The viewer's own seat, which the camera cannot show. */
export function ViewerChip({
  view,
  reactions,
  actions,
}: {
  view: PokerRoomView
  reactions: ReturnType<typeof useReactionBubbles>
  actions: ViewerChipActions
}) {
  const copy = useCopy()
  const viewer = view.participants.find((participant) => participant.id === view.viewerId)
  if (!viewer) return null
  const isFacilitator = view.viewerId === view.facilitatorId
  const badge = groupBadgeOf(view.groups, viewer.groupId, copy.groups.noGroup)

  return (
    <div
      data-hud-block
      className="absolute bottom-(--hand-clearance) left-4 flex w-56 cursor-default flex-col gap-1"
    >
      <ThrowAimBar />
      <div className="flex items-center gap-1.5 rounded-full border border-border bg-surface pr-2 text-foreground shadow-small-card">
        <div className="relative size-11 shrink-0" data-participant-id={viewer.id}>
          <ReactionBubbles
            bubbles={reactions.live.filter(({ participantId }) => participantId === viewer.id)}
            onDone={reactions.release}
            large
          />
          <button
            type="button"
            onClick={actions.onRegenerateAvatar}
            aria-label={copy.seat.newFace}
            title={copy.seat.newFaceHint}
            className="group relative size-11 cursor-pointer rounded-full"
          >
            <Avatar seed={viewer.avatarSeed} size="medium" />
            <span className="absolute -bottom-1 -left-1 grid size-5 place-items-center rounded-full border-2 border-background bg-surface text-muted-foreground group-hover:text-foreground">
              <Shuffle className="size-2.5" aria-hidden="true" />
            </span>
          </button>
          <SignalBadge signal={viewer.signal} />
          {isFacilitator && (
            <span
              className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full border-2 border-background bg-ochre text-ochre-foreground"
              title={copy.seat.facilitator}
            >
              <Crown className="size-2.5" aria-hidden="true" />
              <span className="sr-only">{copy.seat.facilitator}</span>
            </span>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col text-xs leading-tight">
          <span className="truncate font-medium" title={viewer.name}>
            {viewer.name} <span className="font-normal">({copy.seat.you})</span>
          </span>
          {badge && (
            <span className="flex items-center gap-1" title={badge.name}>
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-full border border-current"
                style={{ background: badge.color ?? 'transparent' }}
              />
              <span className="truncate">{badge.name}</span>
            </span>
          )}
          <span className="truncate text-muted-foreground">
            {copy.deck.yourVote}{' '}
            <strong className="font-mono text-primary">
              {view.viewerVote ?? copy.deck.noVote}
            </strong>
          </span>
        </div>
        <DrinkMenu drink={drinkOf(viewer)} onPick={actions.onSetDrink} />
        <ReactionPopover
          reactionsEnabled={view.reactionsEnabled}
          throwsEnabled={view.throwsEnabled}
          signal={viewer.signal}
          isFacilitator={isFacilitator}
          onReact={actions.onReact}
          onSignal={actions.onSignal}
          onToggleReactions={actions.onToggleReactions}
          onToggleThrows={actions.onToggleThrows}
          closeOnReact
        />
      </div>
    </div>
  )
}
