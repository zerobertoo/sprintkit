import { CARD_STEP, type CardStep } from './card-script.ts'

export interface CardActions {
  openPeople: () => void
  openTurn: (groupId: string) => Promise<unknown>
  reveal: () => Promise<unknown>
  // Resolves false when the server refuses the value.
  setFinal: (groupId: string, card: string) => Promise<boolean>
  newCard: () => Promise<unknown>
}

export async function runCardStep(
  step: CardStep,
  activeGroupId: string | null,
  actions: CardActions,
): Promise<void> {
  switch (step.kind) {
    case CARD_STEP.assign:
      actions.openPeople()
      return
    case CARD_STEP.call:
      await actions.openTurn(step.group.id)
      return
    case CARD_STEP.reveal:
      if (step.ready) await actions.reveal()
      return
    case CARD_STEP.confirm: {
      if (step.value === null) return
      const confirmed = await actions.setFinal(step.group.id, step.value)
      // Only the group in turn leads on: confirming an older one must not throw away the current votes.
      if (confirmed && step.next && step.group.id === activeGroupId) {
        await actions.openTurn(step.next.id)
      }
      return
    }
    case CARD_STEP.nextCard:
      await actions.newCard()
  }
}
