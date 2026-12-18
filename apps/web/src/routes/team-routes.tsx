import { ERROR_CODE } from '@sprintkit/shared'
import { Check, Copy, Dices, UserX } from 'lucide-react'
import { type FormEvent, useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { PageFooter, PageHeader } from '../components/poker/page-chrome.tsx'
import { Button } from '../components/ui/button.tsx'
import { NameField } from '../components/ui/name-field.tsx'
import { useCopy } from '../hooks/use-copy.ts'
import {
  addRosterName,
  chooseChooser,
  createTeam,
  drawChooser,
  loadAdminTeam,
  loadInviteTeam,
  removeRosterName,
  rotateInvite,
  type TeamApiResult,
  type TeamView,
} from '../lib/team-api.ts'

const MAX_ROSTER_NAME_LENGTH = 40

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col">
      <PageHeader />
      <main className="page-width mx-auto w-full max-w-[40rem] flex-1 py-10">
        <h1 className="font-serif text-4xl">{title}</h1>
        <div className="mt-6 flex flex-col gap-6">{children}</div>
      </main>
      <PageFooter backToHome />
    </div>
  )
}

function LinkBox({ label, url }: { label: string; url: string }) {
  const copy = useCopy()
  const [copied, setCopied] = useState(false)
  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }
  return (
    <div>
      <p className="mb-2 text-[0.8125rem] font-medium">{label}</p>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded-md border border-border bg-surface px-3 py-3 text-xs">
          {url}
        </code>
        <Button variant="outline" onClick={handleCopy} aria-label={`${copy.team.copy}: ${label}`}>
          {copied ? (
            <Check className="size-4" aria-hidden="true" />
          ) : (
            <Copy className="size-4" aria-hidden="true" />
          )}
          {copied ? copy.team.copied : copy.team.copy}
        </Button>
      </div>
    </div>
  )
}

export function TeamCreateRoute() {
  const copy = useCopy()
  const [links, setLinks] = useState<{ inviteSecret: string; adminSecret: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [accessCode, setAccessCode] = useState('')
  const [needsAccessCode, setNeedsAccessCode] = useState(false)
  const navigate = useNavigate()

  async function handleCreate() {
    setBusy(true)
    setError(null)
    const result = await createTeam(accessCode)
    setBusy(false)
    if (result.ok) {
      setLinks(result.value)
      return
    }
    if (result.error === ERROR_CODE.unauthorized) setNeedsAccessCode(true)
    setError(copy.team.createFailed)
  }

  const origin = window.location.origin
  return (
    <Shell title={copy.team.createTitle}>
      {links === null ? (
        <>
          <p className="text-muted-foreground">{copy.team.createNote}</p>
          {needsAccessCode && (
            <NameField
              label={copy.home.accessCodeLabel}
              value={accessCode}
              onChange={setAccessCode}
              autoComplete="off"
              maxLength={128}
              type="password"
            />
          )}
          {error && <p className="text-danger">{error}</p>}
          <Button variant="primary" size="action" disabled={busy} onClick={handleCreate}>
            {busy ? copy.team.creating : copy.team.create}
          </Button>
        </>
      ) : (
        <>
          <p className="rounded-md border border-border-strong p-4 text-[0.875rem]">
            {copy.team.adminWarning}
          </p>
          <LinkBox label={copy.team.inviteLinkLabel} url={`${origin}/t/${links.inviteSecret}`} />
          <LinkBox label={copy.team.adminLinkLabel} url={`${origin}/a/${links.adminSecret}`} />
          <Button
            variant="primary"
            size="action"
            onClick={() => navigate(`/a/${links.adminSecret}`)}
          >
            {copy.team.openTeam}
          </Button>
        </>
      )}
    </Shell>
  )
}

function NotFound() {
  const copy = useCopy()
  return (
    <Shell title={copy.team.notFoundTitle}>
      <p className="text-muted-foreground">{copy.team.notFoundNote}</p>
      <Link to="/" className="underline">
        {copy.status.home}
      </Link>
    </Shell>
  )
}

function Roster({
  team,
  onRemove,
  onChoose,
}: {
  team: TeamView
  onRemove?: (name: string) => void
  onChoose?: (name: string) => void
}) {
  const copy = useCopy()
  if (team.roster.length === 0)
    return <p className="text-muted-foreground">{copy.team.rosterEmpty}</p>
  return (
    <ul className="flex flex-col gap-2">
      {team.roster.map((name) => {
        const chose = team.chosenThisCycle.includes(name)
        return (
          <li
            key={name}
            className="flex items-center justify-between gap-3 rounded-md border border-border px-4 py-3"
          >
            <span className={chose ? 'text-muted-foreground line-through' : undefined}>
              {name}
              {chose && <span className="sr-only"> ({copy.team.alreadyChose})</span>}
            </span>
            <span className="flex gap-2">
              {onChoose && (
                <Button
                  variant="outline"
                  onClick={() => onChoose(name)}
                  aria-label={copy.team.chooseFor(name)}
                  title={copy.team.chooseFor(name)}
                >
                  <Dices className="size-4" aria-hidden="true" />
                </Button>
              )}
              {onRemove && (
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => onRemove(name)}
                  aria-label={copy.team.removeFor(name)}
                  title={copy.team.removeFor(name)}
                >
                  <UserX className="size-4" aria-hidden="true" />
                </Button>
              )}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

export function TeamInviteRoute() {
  const copy = useCopy()
  const { secret = '' } = useParams()
  const [team, setTeam] = useState<TeamView | null | 'missing'>(null)

  useEffect(() => {
    loadInviteTeam(secret).then((result) => setTeam(result.ok ? result.value : 'missing'))
  }, [secret])

  if (team === 'missing') return <NotFound />
  return (
    <Shell title={copy.team.viewTitle}>
      {team && (
        <>
          {team.lastChooser && (
            <p className="text-muted-foreground">{copy.team.lastChooser(team.lastChooser)}</p>
          )}
          <Roster team={team} />
        </>
      )}
    </Shell>
  )
}

export function TeamAdminRoute() {
  const copy = useCopy()
  const { secret = '' } = useParams()
  const [team, setTeam] = useState<TeamView | null | 'missing'>(null)
  const [newName, setNewName] = useState('')
  const [nameError, setNameError] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState<string | null>(null)
  const [newInviteUrl, setNewInviteUrl] = useState<string | null>(null)

  useEffect(() => {
    loadAdminTeam(secret).then((result) => setTeam(result.ok ? result.value : 'missing'))
  }, [secret])

  const apply = useCallback((result: TeamApiResult<TeamView & { chooser?: string }>) => {
    if (!result.ok) return false
    setTeam(result.value)
    if (result.value.chooser) setAnnouncement(result.value.chooser)
    return true
  }, [])

  async function handleAdd(event: FormEvent) {
    event.preventDefault()
    if (await apply(await addRosterName(secret, newName))) {
      setNewName('')
      setNameError(null)
    } else setNameError(copy.team.addFailed)
  }

  async function handleDraw() {
    const result = await drawChooser(secret)
    if (!apply(result)) setNameError(copy.team.emptyRoster)
  }

  async function handleRotate() {
    const result = await rotateInvite(secret)
    if (result.ok) setNewInviteUrl(`${window.location.origin}/t/${result.value.inviteSecret}`)
  }

  if (team === 'missing') return <NotFound />
  return (
    <Shell title={copy.team.viewTitle}>
      {team && (
        <>
          <div aria-live="polite">
            {announcement && (
              <p className="rounded-md border border-border-strong p-4 font-serif text-2xl">
                {copy.team.chosenIs(announcement)}
              </p>
            )}
          </div>
          <Button variant="primary" size="action" onClick={handleDraw}>
            <Dices className="size-4" aria-hidden="true" />
            {copy.team.draw}
          </Button>
          <h2 className="font-serif text-2xl">{copy.team.rosterTitle}</h2>
          <Roster
            team={team}
            onRemove={async (name) => apply(await removeRosterName(secret, name))}
            onChoose={async (name) => apply(await chooseChooser(secret, name))}
          />
          <form onSubmit={handleAdd} className="flex items-end gap-2" noValidate>
            <div className="flex-1">
              <NameField
                label={copy.team.addLabel}
                value={newName}
                onChange={setNewName}
                error={nameError}
                autoComplete="off"
                maxLength={MAX_ROSTER_NAME_LENGTH}
              />
            </div>
            <Button type="submit" variant="outline" size="action">
              {copy.team.add}
            </Button>
          </form>
          <div>
            <Button variant="outline" onClick={handleRotate}>
              {copy.team.rotateInvite}
            </Button>
            <p className="mt-2 text-[0.8125rem] text-muted-foreground">
              {copy.team.rotateInviteNote}
            </p>
          </div>
          {newInviteUrl && <LinkBox label={copy.team.inviteLinkLabel} url={newInviteUrl} />}
        </>
      )}
    </Shell>
  )
}
