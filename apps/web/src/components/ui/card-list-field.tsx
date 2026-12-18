import { COFFEE_CARD, UNSURE_CARD } from '@sprintkit/shared'
import { AlertCircle, Coffee, Plus, X } from 'lucide-react'
import { type KeyboardEvent, useId, useRef, useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'

interface CardListFieldProps {
  label: string
  cards: readonly string[]
  onChange: (cards: string[]) => void
  maxCards: number
  maxLength: number
  error?: string | null
  hint: string
}

const SEPARATORS = /[\s,;]+/

function CardLabel({ card }: { card: string }) {
  return card === COFFEE_CARD ? <Coffee className="size-4" aria-hidden="true" /> : card
}

// Cards become chips as soon as a separator is typed or pasted, so the list on screen is always the list that will be sent.
export function CardListField({
  label,
  cards,
  onChange,
  maxCards,
  maxLength,
  error,
  hint,
}: CardListFieldProps) {
  const copy = useCopy()
  const fieldId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const messageId = `${fieldId}-message`
  const message = notice ?? error ?? null

  // Returns the tokens that could not be added, so they can go back to the draft to be fixed.
  function addTokens(tokens: readonly string[]): string[] {
    const next = [...cards]
    const rejected: string[] = []
    let problem: string | null = null
    for (const token of tokens) {
      if (token.length > maxLength) {
        rejected.push(token)
        problem = copy.home.customCardsTooLong(maxLength)
      } else if (next.includes(token)) {
        problem = copy.home.customCardsDuplicate(token)
      } else if (next.length >= maxCards) {
        rejected.push(token)
        problem = copy.home.customCardsFull(maxCards)
      } else {
        next.push(token)
      }
    }
    if (next.length !== cards.length) onChange(next)
    setNotice(problem)
    return rejected
  }

  function commitDraft() {
    const tokens = draft.split(SEPARATORS).filter(Boolean)
    if (tokens.length === 0) return
    setDraft(addTokens(tokens).join(' '))
  }

  function handleChange(value: string) {
    if (!SEPARATORS.test(value)) {
      setDraft(value)
      setNotice(null)
      return
    }
    const parts = value.split(SEPARATORS)
    const unfinished = parts.pop() ?? ''
    const rejected = addTokens(parts.filter(Boolean))
    setDraft([...rejected, unfinished].filter(Boolean).join(' '))
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' && draft.trim() && !event.nativeEvent.isComposing) {
      event.preventDefault()
      commitDraft()
    } else if (event.key === 'Backspace' && draft === '' && cards.length > 0) {
      onChange(cards.slice(0, -1))
      setNotice(null)
    }
  }

  function removeCard(card: string) {
    onChange(cards.filter((candidate) => candidate !== card))
    setNotice(null)
    inputRef.current?.focus()
  }

  function addSuggestion(card: string) {
    addTokens([card])
    inputRef.current?.focus()
  }

  return (
    <div ref={rootRef}>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <label htmlFor={fieldId} className="text-[0.8125rem] font-medium">
          {label}
        </label>
        <span className="font-mono text-xs text-muted-foreground" aria-live="polite">
          {copy.home.customCardsCount(cards.length, maxCards)}
        </span>
      </div>
      <div
        className={`flex max-h-[10.5rem] flex-wrap items-center gap-2 overflow-y-auto rounded-md border bg-surface p-2 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary ${
          error ? 'border-danger' : 'border-border-strong'
        }`}
      >
        {/* biome-ignore lint/a11y/noRedundantRoles: Safari drops the list semantics of an element with display: contents */}
        <ul role="list" className="m-0 contents list-none p-0">
          {cards.map((card) => (
            <li key={card} className="list-none">
              <button
                type="button"
                onClick={() => removeCard(card)}
                aria-label={copy.home.customCardsRemove(card === COFFEE_CARD ? '☕' : card)}
                title={copy.home.customCardsRemove(card === COFFEE_CARD ? '☕' : card)}
                className="inline-flex h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-border-strong bg-accent px-3 font-mono text-sm hover:bg-muted"
              >
                <CardLabel card={card} />
                <X className="size-3.5 text-muted-foreground" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        {[UNSURE_CARD, COFFEE_CARD]
          .filter((card) => !cards.includes(card))
          .map((card) => {
            const label =
              card === COFFEE_CARD ? copy.home.customCardsAddCoffee : copy.home.customCardsAddUnsure
            return (
              <button
                key={card}
                type="button"
                onClick={() => addSuggestion(card)}
                aria-label={label}
                title={label}
                className="inline-flex h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-dashed border-border-strong px-3 font-mono text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <Plus className="size-3.5" aria-hidden="true" />
                <CardLabel card={card} />
              </button>
            )
          })}
        <input
          id={fieldId}
          ref={inputRef}
          value={draft}
          onChange={(event) => handleChange(event.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={(event) => {
            if (!rootRef.current?.contains(event.relatedTarget)) commitDraft()
          }}
          placeholder={cards.length === 0 ? copy.home.customCardsPlaceholder : undefined}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={messageId}
          className="h-11 min-w-[7rem] flex-1 bg-transparent px-2 text-base text-foreground outline-none placeholder:text-muted-foreground"
        />
      </div>
      <p
        id={messageId}
        role="status"
        className={`mt-2 flex min-h-10 gap-2 text-[0.8125rem] ${message ? 'text-danger' : 'text-muted-foreground'}`}
      >
        {message ? (
          <>
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {message}
          </>
        ) : (
          hint
        )}
      </p>
    </div>
  )
}
