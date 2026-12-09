import type { RetroStage } from '@sprintkit/shared'
import { Check } from 'lucide-react'
import { useCopy } from '../../hooks/use-copy.ts'
import { RETRO_STAGE_ORDER } from '../../lib/retro-stage-flow.ts'

export function RetroStepper({ stage }: { stage: RetroStage }) {
  const copy = useCopy()
  const currentIndex = RETRO_STAGE_ORDER.indexOf(stage)

  return (
    <ol className="m-0 flex list-none items-center p-0" aria-label={copy.retro.title}>
      {RETRO_STAGE_ORDER.map((step, index) => {
        const complete = index < currentIndex
        const active = index === currentIndex
        return (
          <li
            key={step}
            aria-current={active ? 'step' : undefined}
            className={`flex items-center gap-2 font-mono text-xs whitespace-nowrap ${
              active ? 'text-primary' : complete ? 'text-foreground' : 'text-muted-foreground'
            } ${index < RETRO_STAGE_ORDER.length - 1 ? 'after:mx-1.5 after:h-px after:w-3 after:bg-border min-[600px]:after:mx-3.5 min-[600px]:after:w-6 min-[800px]:after:w-11' : ''}`}
          >
            <span
              aria-hidden="true"
              className={`grid size-6 shrink-0 place-items-center rounded-full border text-[0.6875rem] ${
                active
                  ? 'border-primary bg-primary text-primary-foreground'
                  : complete
                    ? 'border-primary text-primary'
                    : 'border-border'
              }`}
            >
              {complete ? <Check className="size-3" /> : index + 1}
            </span>
            <span className={active ? '' : 'max-[600px]:sr-only'}>
              {copy.retro.stageStep[step]}
            </span>
            <span className="sr-only">{complete ? '✓' : active ? copy.retro.stage[step] : ''}</span>
          </li>
        )
      })}
    </ol>
  )
}
