import { useCopy, useLanguage } from '../../hooks/use-copy.ts'
import { LANGUAGES, type Language } from '../../lib/i18n/language.ts'
import { useLanguageStore } from '../../stores/language-store.ts'

const SHORT_LABELS: Record<Language, string> = { en: 'EN', 'pt-BR': 'BR' }
const FULL_NAMES: Record<Language, string> = { en: 'English', 'pt-BR': 'Português (Brasil)' }

// Two languages fit in a segmented control, which stays in the page's own style and needs no native dropdown.
// Under 480px a single button shows the current language and switches to the next, to keep the header on one row.
export function LanguageSwitcher() {
  const copy = useCopy()
  const language = useLanguage()
  const setLanguage = useLanguageStore((state) => state.setLanguage)

  const next = LANGUAGES[(LANGUAGES.indexOf(language) + 1) % LANGUAGES.length] ?? language

  return (
    <>
      <button
        type="button"
        aria-label={`${copy.language.label}: ${FULL_NAMES[next]}`}
        title={FULL_NAMES[next]}
        onClick={() => setLanguage(next)}
        className="inline-flex min-h-9 pointer-coarse:min-h-11 min-w-9 pointer-coarse:min-w-11 cursor-pointer items-center justify-center rounded-md border border-border-strong bg-surface font-mono text-xs min-[480px]:hidden"
      >
        {SHORT_LABELS[language]}
      </button>
      <fieldset className="m-0 hidden min-[480px]:inline-flex h-9 pointer-coarse:h-11 min-w-0 gap-0.5 rounded-md border border-border-strong bg-surface p-0.5">
        <legend className="sr-only">{copy.language.label}</legend>
        {LANGUAGES.map((option) => {
          const selected = option === language
          return (
            <button
              key={option}
              type="button"
              lang={option}
              aria-pressed={selected}
              aria-label={FULL_NAMES[option]}
              title={FULL_NAMES[option]}
              onClick={() => setLanguage(option)}
              className={`relative min-w-9 pointer-coarse:min-w-11 cursor-pointer rounded-sm before:absolute before:inset-x-0 before:-inset-y-[3px] px-2 font-mono text-xs transition-colors ${
                selected
                  ? 'bg-primary font-medium text-primary-foreground'
                  : 'text-foreground hover:bg-accent'
              }`}
            >
              {SHORT_LABELS[option]}
            </button>
          )
        })}
      </fieldset>
    </>
  )
}
