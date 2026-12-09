import type { RetroStage } from '@sprintkit/shared'
import { Check } from 'lucide-react'
import { useCopy } from '../../hooks/use-copy.ts'
import { RETRO_STAGE_ORDER } from '../../lib/retro-stage-flow.ts'

export function RetroStepper({ stage }: { stage: RetroStage }) {
  const copy = useCopy()
  const currentIndex = RETRO_STAGE_ORDER.indexOf(stage)

  return (
    <ol className="m-0 flex list-none items-center gap-1 p-0" aria-label={copy.retro.title}>
      {RETRO_STAGE_ORDER.map((step, index) => {
        const complete = index < currentIndex
        const active = index === currentIndex
        return (
          <li
            key={step}
            aria-current={active ? 'step' : undefined}
            className={`flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-[0.8125rem] ${
              active ? 'bg-accent text-foreground' : 'text-muted-foreground'
            }`}
          >
            <span
              aria-hidden="true"
              className={`grid size-6 shrink-0 place-items-center rounded-full border font-mono text-xs ${
                active
                  ? 'border-primary bg-primary text-primary-foreground'
                  : complete
                    ? 'border-primary text-primary'
                    : 'border-border-strong'
              }`}
            >
              {complete ? <Check className="size-3.5" /> : index + 1}
            </span>
            <span className={active ? 'font-medium' : 'max-[600px]:sr-only'}>
              {copy.retro.stageStep[step]}
            </span>
            <span className="sr-only">{complete ? '✓' : active ? copy.retro.stage[step] : ''}</span>
          </li>
        )
      })}
    </ol>
  )
}
