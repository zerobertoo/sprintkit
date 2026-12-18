import { useCopy, useLanguage } from '../../hooks/use-copy.ts'
import { LANGUAGES, type Language } from '../../lib/i18n/language.ts'
import { useLanguageStore } from '../../stores/language-store.ts'

const SHORT_LABELS: Record<Language, string> = { en: 'EN', 'pt-BR': 'BR' }
const FULL_NAMES: Record<Language, string> = { en: 'English', 'pt-BR': 'Português (Brasil)' }

// Two languages fit in a segmented control, which stays in the page's own style and needs no native dropdown.
export function LanguageSwitcher() {
  const copy = useCopy()
  const language = useLanguage()
  const setLanguage = useLanguageStore((state) => state.setLanguage)

  return (
    <fieldset className="m-0 inline-flex min-w-0 gap-1 rounded-md border border-border-strong bg-surface p-1 max-[479px]:gap-0.5 max-[479px]:p-0.5">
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
            className={`min-h-11 min-w-11 cursor-pointer rounded-sm px-2 font-mono text-xs transition-colors ${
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
  )
}
