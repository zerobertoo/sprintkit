import { SIGNAL_KINDS, type SignalKind } from '@sprintkit/shared'
import type { Copy } from './i18n/en.ts'

export type SignalCounts = Record<SignalKind, number>

export function summarizeSignals(
  participants: readonly { signal: SignalKind | null }[],
): SignalCounts {
  const counts: SignalCounts = { hand: 0, context: 0, time: 0 }
  for (const participant of participants) {
    if (participant.signal) counts[participant.signal] += 1
  }
  return counts
}

/** Linha única para o centro da mesa; null quando ninguém sinalizou. */
export function signalSummaryText(counts: SignalCounts, copy: Copy): string | null {
  const parts = SIGNAL_KINDS.filter((kind) => counts[kind] > 0).map((kind) =>
    copy.signals.summary[kind](counts[kind]),
  )
  return parts.length > 0 ? parts.join(' · ') : null
}
