import {
  CUSTOM_CARD_RULES,
  customCardsSchema,
  type Deck,
  MIN_CUSTOM_CARDS,
  parseCustomCards,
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
      new Set(searchParams.getAll('preview').filter((mode): mode is RoomKind => mode === 'retro')),
  )
  const [kind, setKind] = useState<RoomKind>('poker')
  const [templateId, setTemplateId] = useState<RetroTemplateId>(DEFAULT_RETRO_TEMPLATE_ID)
  const [initialPreferences] = useState(loadRoomPreferences)
  const [name, setName] = useState(initialPreferences.name)
  const [deck, setDeck] = useState<Deck>(initialPreferences.deck)
  const [customCardsText, setCustomCardsText] = useState(initialPreferences.customCards)
  const [customCardsError, setCustomCardsError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Only shown once the server says this instance gates room creation.
  const [needsAccessCode, setNeedsAccessCode] = useState(false)
  const [accessCode, setAccessCode] = useState('')
  const [accessCodeError, setAccessCodeError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!name.trim()) {
      setError(copy.join.invalidName)
      return
    }
    setError(null)
    setAccessCodeError(null)
    setCustomCardsError(null)

    const customCards = parseCustomCards(customCardsText)
    if (
      kind === 'poker' &&
      deck === 'custom' &&
      !customCardsSchema.safeParse(customCards).success
    ) {
      setCustomCardsError(
        copy.home.customCardsInvalid(
          MIN_CUSTOM_CARDS,
          CUSTOM_CARD_RULES.maxCards,
          CUSTOM_CARD_RULES.maxLength,
        ),
      )
      return
    }

    setCreating(true)
    const result =
      kind === 'retro'
        ? await createRetroRoom(name.trim(), retroTemplateColumns(templateId, language), accessCode)
        : await createRoom(name.trim(), deck, customCards, accessCode)
    setCreating(false)
    if (result.ok) {
      saveRoomPreferences({ deck, name: name.trim(), customCards: customCardsText })
      await navigate(`/r/${result.roomId}`)
    } else if (result.error === 'UNAUTHORIZED') {
      setAccessCodeError(needsAccessCode ? copy.home.accessCodeWrong : copy.home.accessCodeRequired)
      setNeedsAccessCode(true)
    } else if (result.error === 'RATE_LIMITED') {
      setError(copy.home.rateLimited)
    } else {
      setError(copy.home.createFailed)
    }
  }

  return (
    <div className="flex min-h-svh flex-col overflow-clip">
      <PageHeader />
      <main className="page-width grid flex-1 items-center gap-6 py-10 min-[800px]:grid-cols-2 min-[800px]:py-16">
        <motion.div
          className="mx-auto w-full max-w-[34rem]"
          initial={{ opacity: 0, y: reduced ? 0 : 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65 }}
        >
          <p className="font-mono text-xs text-muted-foreground">{copy.home.eyebrow}</p>
          <h1 className="mt-4 font-serif text-[clamp(2.75rem,6vw,4.5rem)] leading-[1.08]">
            {copy.home.title}
            <br />
            <span className="text-primary">{copy.home.titleAccent}</span>
          </h1>
          <p className="mt-5 max-w-[34ch] text-muted-foreground">{copy.home.introduction}</p>
          <form
            className="mt-8 flex max-w-[24rem] flex-col gap-5"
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
            {kind === 'poker' && <DeckPicker value={deck} onChange={setDeck} />}
            {kind === 'retro' && (
              <RetroTemplatePicker value={templateId} onChange={setTemplateId} />
            )}
            {kind === 'poker' && deck === 'custom' && (
              <div>
                <NameField
                  label={copy.home.customCardsLabel}
                  value={customCardsText}
                  onChange={setCustomCardsText}
                  placeholder={copy.home.customCardsPlaceholder}
                  error={customCardsError}
                  autoComplete="off"
                  maxLength={200}
                />
                <p className="mt-2 text-[0.8125rem] text-muted-foreground">
                  {copy.home.customCardsHint(
                    MIN_CUSTOM_CARDS,
                    CUSTOM_CARD_RULES.maxCards,
                    CUSTOM_CARD_RULES.maxLength,
                  )}
                </p>
              </div>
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
                : kind === 'retro'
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
              {kind === 'retro' ? copy.modes.retroNote : copy.home.note}
            </p>
          </form>
        </motion.div>
        <HomeArt />
      </main>
      <PageFooter />
    </div>
  )
}
