import { RETRO_STAGE_RULES, type RetroStage } from '@sprintkit/shared'
import { ArrowRight, Lightbulb, Undo2, Users } from 'lucide-react'
import { useCopy } from '../../hooks/use-copy.ts'
import { nextRetroStage, previousRetroStage } from '../../lib/retro-stage-flow.ts'
import { Button } from '../ui/button.tsx'
import { RetroStepper } from './retro-stepper.tsx'

interface RetroPhaseHeaderProps {
  stage: RetroStage
  isFacilitator: boolean
  cardCount: number
  voteCount: number
  votesRemaining: number
  online: number
  onChangeStage: (stage: RetroStage) => void
}

export function RetroPhaseHeader({
  stage,
  isFacilitator,
  cardCount,
  voteCount,
  votesRemaining,
  online,
  onChangeStage,
}: RetroPhaseHeaderProps) {
  const copy = useCopy()
  const next = nextRetroStage(stage)
  const previous = previousRetroStage(stage)
  const rules = RETRO_STAGE_RULES[stage]
  const blocked = rules.requiresCardsToAdvance && cardCount === 0

  return (
    <>
      <section
        aria-label={copy.retro.stage[stage]}
        className="mt-7 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-[7px] border border-border bg-surface py-3 pr-3.5 pl-5"
      >
        <RetroStepper stage={stage} />
        <div className="flex flex-wrap items-center gap-3 min-[800px]:gap-4">
          <span
            className="flex items-center gap-1.5 font-mono text-xs whitespace-nowrap text-muted-foreground"
            aria-live={rules.canVote ? 'polite' : 'off'}
          >
            {rules.canVote ? (
              copy.retro.votesLeft(votesRemaining)
            ) : (
              <>
                <Users className="size-3.5" aria-hidden="true" />
                {copy.retro.summary.onlineCount(online)}
              </>
            )}
          </span>
          {isFacilitator && previous && (
            <Button variant="outline" onClick={() => onChangeStage(previous)}>
              <Undo2 className="size-4" aria-hidden="true" />
              {copy.retro.previousStage[stage as Exclude<RetroStage, 'writing'>]}
            </Button>
          )}
          {isFacilitator && next && (
            <Button
              variant="primary"
              disabled={blocked}
              title={blocked ? copy.retro.startVotingNeedsCards : undefined}
              onClick={() => onChangeStage(next)}
            >
              {copy.retro.nextStage[stage as Exclude<RetroStage, 'discussing'>]}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      </section>
      <p className="flex min-h-13 items-center gap-2 text-[0.8125rem] text-muted-foreground">
        <Lightbulb className="size-3.5 shrink-0 text-olive" aria-hidden="true" />
        <span>
          {copy.retro.stageHint[stage]}
          {!isFacilitator && ` ${copy.retro.waitingForFacilitator}`}
        </span>
        <span className="ml-auto font-mono text-xs whitespace-nowrap">
          {copy.retro.stats(cardCount, voteCount)}
        </span>
      </p>
    </>
  )
}
