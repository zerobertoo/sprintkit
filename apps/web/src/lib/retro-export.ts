import { type RetroCardView, type RetroRoomView, rankRetroCards } from '@sprintkit/shared'

export interface RetroExportLabels {
  title: string
  anonymous: string
  votes: (count: number) => string
  song: string
  topics: string
  untitledTopic: string
  actions: string
  noOwner: string
}

function cardLine(card: RetroCardView, labels: RetroExportLabels): string {
  const author = card.authorName ?? labels.anonymous
  const votes = card.voteCount > 0 ? ` — ${labels.votes(card.voteCount)}` : ''
  return `- ${card.text.replaceAll('\n', ' ')} (${author})${votes}`
}

// Anonymous cards carry no author here, because the view never had one to begin with.
export function buildRetroMarkdown(view: RetroRoomView, labels: RetroExportLabels): string {
  const lines = [`# ${labels.title}`, '']
  for (const column of view.columns) {
    lines.push(`## ${column.title}`, '')
    const cards = rankRetroCards(view.cards.filter((card) => card.column === column.id))
    if (cards.length === 0) lines.push('-', '')
    for (const card of cards) lines.push(cardLine(card, labels))
    if (cards.length > 0) lines.push('')
  }
  const topics = view.groups
    .map((group) => ({ group, cards: view.cards.filter((card) => card.groupId === group.id) }))
    .filter(({ cards }) => cards.length > 0)
  if (topics.length > 0) {
    lines.push(`## ${labels.topics}`, '')
    for (const { group, cards } of topics) {
      lines.push(`### ${group.title || labels.untitledTopic}`, '')
      for (const card of cards) lines.push(cardLine(card, labels))
      lines.push('')
    }
  }
  if (view.actionItems.length > 0) {
    const nameOf = (ownerId: string | null) =>
      view.participants.find(({ id }) => id === ownerId)?.name ?? labels.noOwner
    lines.push(`## ${labels.actions}`, '')
    for (const item of view.actionItems) {
      const text = [item.problem, item.action].filter(Boolean).join(' → ').replaceAll('\n', ' ')
      lines.push(`- [${item.done ? 'x' : ' '}] ${text} (${nameOf(item.ownerId)})`)
    }
    lines.push('')
  }
  if (view.song) {
    const detail = [view.song.title, view.song.artist].filter(Boolean).join(' · ')
    lines.push(`## ${labels.song}`, '', detail ? `${detail}: ${view.song.url}` : view.song.url, '')
  }
  return lines.join('\n')
}
