export function voteWasChanged(previous: string | null, next: string | null): boolean {
  return previous !== null && next !== null && previous !== next
}
