import { ArrowLeft, Check, Copy, Moon, Sun } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useCopy } from '../../hooks/use-copy.ts'
import { useThemeStore } from '../../stores/theme-store.ts'
import { Button } from '../ui/button.tsx'
import { CalmModeToggle } from '../ui/calm-mode-toggle.tsx'
import { SoundToggle } from '../ui/sound-toggle.tsx'
import { Table3dToggle } from '../ui/table3d-toggle.tsx'
import { BrandMark } from './brand-mark.tsx'
import { LanguageSwitcher } from './language-switcher.tsx'

function ThemeToggle() {
  const copy = useCopy()
  const dark = useThemeStore((state) => state.dark)
  const toggle = useThemeStore((state) => state.toggle)
  const label = dark ? copy.theme.toLight : copy.theme.toDark

  return (
    <Button
      variant="outline"
      size="icon"
      className="rounded-full"
      onClick={toggle}
      aria-label={label}
      title={label}
    >
      {dark ? (
        <Sun className="size-4" aria-hidden="true" />
      ) : (
        <Moon className="size-4" aria-hidden="true" />
      )}
    </Button>
  )
}

interface PageHeaderProps {
  copyState?: 'idle' | 'copied' | 'failed'
  onCopyLink?: () => void
  actions?: ReactNode
  compact?: boolean
  // Drops the wordmark on phones so the header's controls fit on one line.
  markOnlyOnPhones?: boolean
  // Only poker rooms have a table to switch; the toggle shows when this is given.
  table3dSeatCount?: number
}

export function PageHeader({
  copyState = 'idle',
  onCopyLink,
  actions,
  compact = false,
  markOnlyOnPhones = false,
  table3dSeatCount,
}: PageHeaderProps) {
  const copy = useCopy()
  const copyLabel =
    copyState === 'copied'
      ? copy.header.copied
      : copyState === 'failed'
        ? copy.header.copyFailed
        : copy.header.copyLink

  return (
    <header className="border-b border-border">
      <div
        className={`page-width flex flex-wrap items-center justify-between gap-x-1 gap-y-2 py-2 min-[480px]:gap-x-4 ${
          compact ? 'min-h-14 min-[800px]:py-1' : 'min-h-20'
        }`}
      >
        <div className="flex min-w-0 items-center gap-4">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-md"
            aria-label={copy.brandLabel}
          >
            <BrandMark className="size-8" />
            <span
              className={`font-serif text-[1.625rem] leading-none ${markOnlyOnPhones ? 'max-[479px]:sr-only' : ''}`}
            >
              {copy.brand}
            </span>
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-1 min-[480px]:gap-2">
          {actions}
          {onCopyLink && (
            <Button
              variant="outline"
              className="max-[479px]:px-0 max-[479px]:min-w-11"
              onClick={onCopyLink}
              aria-label={copy.header.copyLink}
              title={copy.header.copyLink}
            >
              {copyState === 'copied' ? (
                <Check className="size-4" aria-hidden="true" />
              ) : (
                <Copy className="size-4" aria-hidden="true" />
              )}
              <span className="hidden min-[480px]:inline" aria-live="polite">
                {copyLabel}
              </span>
            </Button>
          )}
          <LanguageSwitcher />
          <SoundToggle />
          {table3dSeatCount !== undefined && <Table3dToggle seatCount={table3dSeatCount} />}
          <CalmModeToggle />
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}

export function PageFooter({
  backToHome = false,
  compact = false,
  hideWhenShort = false,
}: {
  backToHome?: boolean
  compact?: boolean
  hideWhenShort?: boolean
}) {
  const copy = useCopy()
  return (
    <footer
      className={`mt-auto border-t border-border ${hideWhenShort ? '[@media(min-width:800px)_and_(max-height:899px)]:hidden' : ''}`}
    >
      <div
        className={`page-width flex items-center justify-between gap-4 text-muted-foreground ${
          compact ? 'min-h-12' : 'min-h-16'
        }`}
      >
        {backToHome ? (
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-md text-[0.8125rem] hover:text-foreground"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {copy.footer.back}
          </Link>
        ) : (
          <span className="text-[0.8125rem]">{copy.footer.note}</span>
        )}
      </div>
    </footer>
  )
}
