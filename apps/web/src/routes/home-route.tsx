import {
  CUSTOM_CARD_RULES,
  CUSTOM_DECK,
  customCardsSchema,
  type Deck,
  ERROR_CODE,
  MIN_CUSTOM_CARDS,
  ROOM_KIND,
  type RoomKind,
} from '@sprintkit/shared'
import { ArrowRight, Sparkles } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { type FormEvent, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { DeckPicker } from '../components/poker/deck-picker.tsx'
import { HomeArt } from '../components/poker/home-art.tsx'
import { ComingSoonBadge, ModePicker } from '../components/poker/mode-picker.tsx'
import { PageFooter, PageHeader } from '../components/poker/page-chrome.tsx'
import { RetroTemplatePicker } from '../components/retro/retro-template-picker.tsx'
import { Button } from '../components/ui/button.tsx'
import { CardListField } from '../components/ui/card-list-field.tsx'
import { NameField } from '../components/ui/name-field.tsx'
import { useCopy, useLanguage } from '../hooks/use-copy.ts'
import {
  DEFAULT_RETRO_TEMPLATE_ID,
  type RetroTemplateId,
  retroTemplateColumns,
} from '../lib/retro-templates.ts'
import { loadRoomPreferences, saveRoomPreferences } from '../lib/room-preferences.ts'
import { useRoomStore } from '../stores/room-store.ts'

export function HomeRoute() {
  const copy = useCopy()
  const language = useLanguage()
  const reduced = useReducedMotion()
  const navigate = useNavigate()
  const createRoom = useRoomStore((state) => state.createRoom)
  const createRetroRoom = useRoomStore((state) => state.createRetroRoom)
  const [searchParams] = useSearchParams()
  const [previewModes] = useState(
    () =>
      new Set(
        searchParams.getAll('preview').filter((mode): mode is RoomKind => mode === ROOM_KIND.retro),
      ),
  )
  const [kind, setKind] = useState<RoomKind>(ROOM_KIND.poker)
  const [templateId, setTemplateId] = useState<RetroTemplateId>(DEFAULT_RETRO_TEMPLATE_ID)
  const [initialPreferences] = useState(loadRoomPreferences)
  const [name, setName] = useState(initialPreferences.name)
  const [deck, setDeck] = useState<Deck>(initialPreferences.deck)
  const [customCards, setCustomCards] = useState(initialPreferences.customCards)
  const [customCardsError, setCustomCardsError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [needsAccessCode, setNeedsAccessCode] = useState(false)
  const [accessCode, setAccessCode] = useState('')
  const [accessCodeError, setAccessCodeError] = useState<string | null>(null)

  const editingCards = kind === ROOM_KIND.poker && deck === CUSTOM_DECK

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) {
      setError(copy.join.invalidName)
      return
    }
    setError(null)
    setAccessCodeError(null)
    setCustomCardsError(null)

    if (
      kind === ROOM_KIND.poker &&
      deck === CUSTOM_DECK &&
      !customCardsSchema.safeParse(customCards).success
    ) {
      setCustomCardsError(copy.home.customCardsInvalid(MIN_CUSTOM_CARDS))
      return
    }

    setCreating(true)
    const result =
      kind === ROOM_KIND.retro
        ? await createRetroRoom(name.trim(), retroTemplateColumns(templateId, language), accessCode)
        : await createRoom(name.trim(), deck, customCards, accessCode)
    setCreating(false)
    if (result.ok) {
      saveRoomPreferences({ deck, name: name.trim(), customCards })
      await navigate(`/r/${result.roomId}`)
    } else if (result.error === ERROR_CODE.unauthorized) {
      setAccessCodeError(needsAccessCode ? copy.home.accessCodeWrong : copy.home.accessCodeRequired)
      setNeedsAccessCode(true)
    } else if (result.error === ERROR_CODE.rateLimited) {
      setError(copy.home.rateLimited)
    } else {
      setError(copy.home.createFailed)
    }
  }

  return (
    <div className="flex min-h-svh flex-col overflow-clip">
      <PageHeader compact />
      <main className="page-width grid flex-1 items-center gap-6 py-8 min-[800px]:grid-cols-2 min-[800px]:py-6">
        <motion.div
          className="mx-auto w-full max-w-[34rem] min-[800px]:mx-0"
          initial={{ opacity: 0, y: reduced ? 0 : 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65 }}
        >
          <p className="font-mono text-xs text-muted-foreground">{copy.home.eyebrow}</p>
          <h1 className="mt-3 font-serif text-[clamp(2.25rem,4vw,3.25rem)] leading-[1.08]">
            {copy.home.title}
            <br />
            <span className="text-primary">{copy.home.titleAccent}</span>
          </h1>
          <p className="mt-3 max-w-[48ch] text-muted-foreground">{copy.home.introduction}</p>
          <form
            className="mt-4 flex max-w-[34rem] flex-col gap-3.5"
            onSubmit={handleSubmit}
            noValidate
          >
            <NameField
              label={copy.home.nameLabel}
              value={name}
              onChange={setName}
              placeholder={copy.home.namePlaceholder}
              error={error}
              focusOnMount={!initialPreferences.name}
            />
            {needsAccessCode && (
              <NameField
                label={copy.home.accessCodeLabel}
                value={accessCode}
                onChange={setAccessCode}
                error={accessCodeError}
                autoComplete="off"
                maxLength={128}
                type="password"
              />
            )}
            <ModePicker value={kind} onChange={setKind} previewModes={previewModes} />
            {kind === ROOM_KIND.poker && (
              // Beside the deck and out of the flow, the editor adds no height to the page.
              <div className="relative flex flex-col gap-3.5">
                <DeckPicker value={deck} onChange={setDeck} />
                {editingCards && (
                  <div className="min-[800px]:absolute min-[800px]:top-0 min-[800px]:left-[calc(100%+1.5rem)] min-[800px]:w-full">
                    <CardListField
                      label={copy.home.customCardsLabel}
                      cards={customCards}
                      onChange={(next) => {
                        setCustomCards(next)
                        setCustomCardsError(null)
                      }}
                      maxCards={CUSTOM_CARD_RULES.maxCards}
                      maxLength={CUSTOM_CARD_RULES.maxLength}
                      error={customCardsError}
                      hint={copy.home.customCardsHint(
                        MIN_CUSTOM_CARDS,
                        CUSTOM_CARD_RULES.maxCards,
                        CUSTOM_CARD_RULES.maxLength,
                      )}
                    />
                  </div>
                )}
              </div>
            )}
            {kind === ROOM_KIND.retro && (
              <RetroTemplatePicker value={templateId} onChange={setTemplateId} />
            )}
            <Button
              type="submit"
              variant="primary"
              size="action"
              disabled={creating}
              className="justify-between"
            >
              {creating
                ? copy.home.creating
                : kind === ROOM_KIND.retro
                  ? copy.modes.createRetro
                  : copy.home.create}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
            <p className="flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
              {copy.team.createTitle}
              <ComingSoonBadge />
            </p>
            <p className="flex items-center gap-2 text-[0.8125rem] text-muted-foreground">
              <Sparkles className="size-3.5 shrink-0" aria-hidden="true" />
              {kind === ROOM_KIND.retro ? copy.modes.retroNote : copy.home.note}
            </p>
          </form>
        </motion.div>
        <HomeArt covered={editingCards} />
      </main>
      <PageFooter compact hideWhenShort />
    </div>
  )
}
