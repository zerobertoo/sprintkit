import type { RetroStage } from '@sprintkit/shared'
import { ArrowRight, Lightbulb, Undo2 } from 'lucide-react'
import { useCopy } from '../../hooks/use-copy.ts'
import { nextRetroStage, previousRetroStage } from '../../lib/retro-stage-flow.ts'
import { Button } from '../ui/button.tsx'
import { RetroStepper } from './retro-stepper.tsx'

interface RetroPhaseHeaderProps {
  stage: RetroStage
  isFacilitator: boolean
  cardCount: number
  votesRemaining: number
  onChangeStage: (stage: RetroStage) => void
}

export function RetroPhaseHeader({
  stage,
  isFacilitator,
  cardCount,
  votesRemaining,
  onChangeStage,
}: RetroPhaseHeaderProps) {
  const copy = useCopy()
  const next = nextRetroStage(stage)
  const previous = previousRetroStage(stage)
  const blocked = stage === 'writing' && cardCount === 0

  return (
    <section
      aria-label={copy.retro.stage[stage]}
      className="mt-6 rounded-md border border-border bg-surface p-3 min-[800px]:px-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <RetroStepper stage={stage} />
        <div className="flex flex-wrap items-center gap-3">
          {stage === 'voting' && (
            <span className="font-mono text-xs text-primary" aria-live="polite">
              {copy.retro.votesLeft(votesRemaining)}
            </span>
          )}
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
      </div>
      <p className="mt-3 flex items-start gap-2 border-t border-border pt-3 text-[0.8125rem] text-muted-foreground">
        <Lightbulb className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <span>
          {copy.retro.stageHint[stage]}
          {!isFacilitator && ` ${copy.retro.waitingForFacilitator}`}
        </span>
      </p>
    </section>
  )
}
