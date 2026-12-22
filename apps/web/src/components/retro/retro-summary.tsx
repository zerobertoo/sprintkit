import {
  buildRetroSummary,
  type RetroCardView,
  type RetroColumnDef,
  type RetroColumnTone,
} from '@sprintkit/shared'
import {
  ArrowUpRight,
  ChartNoAxesColumnIncreasing,
  MessageCircle,
  ThumbsUp,
  TrendingUp,
  Users,
} from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useCopy } from '../../hooks/use-copy.ts'

interface RetroSummaryProps {
  columns: RetroColumnDef[]
  cards: RetroCardView[]
  online: number
}

function SignalCard({
  icon: Icon,
  title,
  card,
  empty,
}: {
  icon: typeof TrendingUp
  title: string
  card: RetroCardView | null
  empty: string
}) {
  const copy = useCopy()
  return (
    <article className="rounded-md border border-border bg-surface p-4">
      <h3 className="flex items-center gap-2 font-mono text-xs uppercase tracking-wide text-muted-foreground">
        <Icon className="size-4 text-primary" aria-hidden="true" />
        {title}
      </h3>
      {card ? (
        <>
          <p className="mt-3 break-words text-[0.9375rem]">{card.text}</p>
          <p className="mt-2 flex items-center gap-1 font-mono text-xs text-primary">
            <ThumbsUp className="size-3.5" aria-hidden="true" />
            {copy.retro.votesOf(card.voteCount)}
          </p>
        </>
      ) : (
        <p className="mt-3 text-[0.8125rem] text-muted-foreground">{empty}</p>
      )}
    </article>
  )
}

const TONE_LABEL_CLASSES: Record<RetroColumnTone, string> = {
  negative: 'text-ochre',
  positive: 'text-primary',
  neutral: 'text-muted-foreground',
}

function toneLabelClass(tone: RetroColumnTone | undefined): string {
  return TONE_LABEL_CLASSES[tone ?? 'neutral']
}

export function RetroSummary({ columns, cards, online }: RetroSummaryProps) {
  const copy = useCopy()
  const reduced = useReducedMotion()
  const summary = buildRetroSummary({ columns, cards })
  const columnOf = (card: RetroCardView) => columns.find(({ id }) => id === card.column)

  return (
    <motion.section
      aria-labelledby="retro-summary-title"
      className="my-8"
      initial={{ opacity: 0, y: reduced ? 0 : 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0 : 0.35 }}
    >
      <div className="py-4 text-center">
        <p className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wide text-primary">
          <ChartNoAxesColumnIncreasing className="size-4" aria-hidden="true" />
          {copy.retro.summary.eyebrow}
        </p>
        <h2 id="retro-summary-title" className="mt-2 font-serif text-3xl">
          {copy.retro.summary.title}
        </h2>
        <p className="mx-auto mt-2 max-w-prose text-muted-foreground">
          {summary.totalVotes > 0 ? copy.retro.summary.subtitle : copy.retro.summary.noVotes}
        </p>
      </div>

      <dl className="my-4 grid grid-cols-3 border-y border-border text-center">
        {[
          [summary.totalVotes, copy.retro.summary.votes],
          [`${summary.voteShare}%`, copy.retro.summary.share],
          [online, copy.retro.summary.online],
        ].map(([value, label]) => (
          <div key={label} className="py-4">
            <dd className="m-0 font-serif text-3xl">{value}</dd>
            <dt className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
              {label}
            </dt>
          </div>
        ))}
      </dl>

      <div className="grid gap-5 min-[900px]:grid-cols-[minmax(0,1.65fr)_minmax(260px,1fr)]">
        <section aria-labelledby="retro-priorities-title">
          <h3
            id="retro-priorities-title"
            className="border-b border-border pb-3 font-mono text-xs uppercase tracking-wide text-muted-foreground"
          >
            {copy.retro.summary.priorities}
          </h3>
          {summary.themes.length > 0 ? (
            <ol className="m-0 list-none p-0">
              {summary.themes.map((card, index) => (
                <motion.li
                  key={card.id}
                  className="flex items-start gap-4 border-b border-border py-4"
                  initial={{ opacity: 0, x: reduced ? 0 : -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: reduced ? 0 : 0.08 + index * 0.07 }}
                >
                  <span className="font-serif text-2xl text-muted-foreground">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <span
                      className={`block font-mono text-xs uppercase tracking-wide ${toneLabelClass(columnOf(card)?.tone)}`}
                    >
                      {columnOf(card)?.title}
                    </span>
                    <p className="mt-1 break-words">{card.text}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 font-mono text-xs text-primary">
                    <ThumbsUp className="size-3.5" aria-hidden="true" />
                    {card.voteCount}
                  </span>
                </motion.li>
              ))}
            </ol>
          ) : (
            <p className="pt-6 text-[0.8125rem] text-muted-foreground">
              {copy.retro.summary.empty}
            </p>
          )}
        </section>

        <aside aria-label={copy.retro.summary.signals} className="flex flex-col gap-3">
          <SignalCard
            icon={TrendingUp}
            title={copy.retro.summary.strength}
            card={summary.topStrength}
            empty={copy.retro.summary.noStrength}
          />
          <SignalCard
            icon={MessageCircle}
            title={copy.retro.summary.friction}
            card={summary.topFriction}
            empty={copy.retro.summary.noFriction}
          />
        </aside>
      </div>

      <div className="mt-6 flex items-start gap-3 rounded-md border border-border bg-accent p-4">
        <ArrowUpRight className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <strong className="block">{copy.retro.summary.cueTitle}</strong>
          <p className="text-[0.8125rem] text-muted-foreground">
            {summary.lead ? copy.retro.summary.cue(summary.lead.text) : copy.retro.summary.cueEmpty}
          </p>
        </div>
        <span className="hidden items-center gap-1 font-mono text-xs text-muted-foreground min-[600px]:inline-flex">
          <Users className="size-4" aria-hidden="true" />
          {copy.retro.summary.onlineCount(online)}
        </span>
      </div>
    </motion.section>
  )
}
