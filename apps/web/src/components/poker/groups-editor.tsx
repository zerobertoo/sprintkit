import { MAX_GROUP_NAME_LENGTH, type PokerRoomView } from '@sprintkit/shared'
import { Plus, Trash2, Users } from 'lucide-react'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { useCopy } from '../../hooks/use-copy.ts'
import {
  canAddGroup,
  GROUP_NAME_PROBLEM,
  groupDraftsAreDirty,
  groupNameProblem,
  groupsPayloadFrom,
  normalizeGroupName,
  removalNeedsConfirmation,
} from '../../lib/group-editing.ts'
import { type DraftGroup, useGroupsEditorStore } from '../../stores/groups-editor-store.ts'
import { Button } from '../ui/button.tsx'
import { GroupPopover } from './group-popover.tsx'

interface GroupsEditorProps {
  view: Pick<PokerRoomView, 'groups' | 'participants' | 'groupResults'>
  onSave: (groups: { id: string | null; name: string }[]) => void
}

interface EditorFormProps extends GroupsEditorProps {
  onDone: () => void
  onDirtyChange: (dirty: boolean) => void
}

function EditorForm({ view, onSave, onDone, onDirtyChange }: EditorFormProps) {
  const copy = useCopy()
  const [initialDrafts] = useState<DraftGroup[]>(() =>
    view.groups.length === 0
      ? [{ key: 0, id: null, name: '' }]
      : view.groups.map((group, key) => ({ key, id: group.id, name: group.name })),
  )
  const drafts = useGroupsEditorStore((state) => state.drafts) ?? initialDrafts
  const storeDrafts = useGroupsEditorStore((state) => state.setDrafts)
  const setDrafts = (change: (current: DraftGroup[]) => DraftGroup[]) =>
    storeDrafts(change(useGroupsEditorStore.getState().drafts ?? initialDrafts))
  const nextKey = useRef(Math.max(...drafts.map((draft) => draft.key), 0))
  const [pendingRemovalKey, setPendingRemovalKey] = useState<number | null>(null)
  const [showProblems, setShowProblems] = useState(false)
  const dirty = groupDraftsAreDirty(view.groups, drafts)
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange])
  const focusLastOnRender = useRef(false)

  const isFilled = (draft: DraftGroup) => draft.id !== null || normalizeGroupName(draft.name) !== ''
  const problems = drafts.map((draft) =>
    groupNameProblem(
      draft.name,
      drafts.filter((other) => other.key !== draft.key).map((other) => other.name),
    ),
  )

  function rename(key: number, name: string) {
    setDrafts((current) => current.map((draft) => (draft.key === key ? { ...draft, name } : draft)))
  }

  function addDraft() {
    nextKey.current += 1
    const key = nextKey.current
    focusLastOnRender.current = true
    setDrafts((current) => [...current, { key, id: null, name: '' }])
  }

  function removeDraft(key: number) {
    setDrafts((current) => current.filter((draft) => draft.key !== key))
    setPendingRemovalKey(null)
  }

  function askOrRemove(draft: DraftGroup) {
    if (removalNeedsConfirmation(draft.id, view.participants, view.groupResults)) {
      setPendingRemovalKey(draft.key)
    } else {
      removeDraft(draft.key)
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const filled = drafts.filter(isFilled)
    const filledProblem = filled.some(
      (draft) =>
        groupNameProblem(
          draft.name,
          filled.filter((other) => other.key !== draft.key).map((other) => other.name),
        ) !== null,
    )
    if (filledProblem) {
      setShowProblems(true)
      return
    }
    if (dirty) onSave(groupsPayloadFrom(view.groups, filled))
    onDone()
  }

  return (
    <form onSubmit={submit} noValidate>
      <h2 className="px-1 text-sm font-semibold">{copy.groups.editorTitle}</h2>
      <p className="px-1 pb-2 text-xs text-muted-foreground">{copy.groups.editorHint}</p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {drafts.map((draft, index) => {
          const problem = showProblems && isFilled(draft) ? problems[index] : null
          const errorId = `group-error-${draft.key}`
          const confirming = pendingRemovalKey === draft.key
          return (
            <li key={draft.key}>
              <div className="flex items-center gap-1">
                <input
                  ref={(element) => {
                    if (element && index === drafts.length - 1 && focusLastOnRender.current) {
                      focusLastOnRender.current = false
                      element.focus()
                    }
                  }}
                  value={draft.name}
                  maxLength={MAX_GROUP_NAME_LENGTH}
                  placeholder={copy.groups.groupNamePlaceholder}
                  aria-label={copy.groups.groupNameLabel}
                  aria-invalid={problem !== null}
                  aria-describedby={problem ? errorId : undefined}
                  onChange={(event) => rename(draft.key, event.target.value)}
                  className="min-h-11 min-w-0 flex-1 rounded-md border border-border-strong bg-background px-3 text-[0.8125rem] pointer-coarse:text-base"
                />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={copy.groups.removeGroup(draft.name || copy.groups.groupNameLabel)}
                  title={copy.groups.removeGroup(draft.name || copy.groups.groupNameLabel)}
                  onClick={() => askOrRemove(draft)}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </div>
              {problem && (
                <p id={errorId} className="px-1 pt-1 text-xs text-danger">
                  {problem === GROUP_NAME_PROBLEM.duplicate
                    ? copy.groups.nameTaken
                    : copy.groups.nameEmpty}
                </p>
              )}
              {confirming && (
                <div role="alert" className="mt-1 rounded-md border border-border p-2">
                  <p className="text-xs">{copy.groups.removeQuestion(draft.name)}</p>
                  <div className="mt-2 flex gap-2">
                    <Button
                      variant="primary"
                      className="flex-1"
                      onClick={() => removeDraft(draft.key)}
                    >
                      {copy.groups.confirmRemove}
                    </Button>
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => setPendingRemovalKey(null)}
                    >
                      {copy.groups.keep}
                    </Button>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          variant="outline"
          className="w-full"
          disabled={!canAddGroup(drafts.length)}
          onClick={addDraft}
        >
          <Plus className="size-4" aria-hidden="true" />
          {copy.groups.addGroup}
        </Button>
        <Button variant="outline" className="flex-1" onClick={onDone}>
          {copy.groups.cancel}
        </Button>
        <Button type="submit" variant="primary" className="flex-1">
          {copy.groups.done}
        </Button>
      </div>
    </form>
  )
}

// Mutually exclusive in the page (the felt while there are no groups, the controls row after), so one id is enough.
export const GROUPS_EDITOR_TRIGGER_ID = 'groups-editor-trigger'

export function GroupsEditor({
  view,
  onSave,
  triggerClassName,
}: GroupsEditorProps & { triggerClassName?: string }) {
  const copy = useCopy()
  const hasGroups = view.groups.length > 0
  const open = useGroupsEditorStore((state) => state.open)
  const setOpen = useGroupsEditorStore((state) => state.setOpen)
  return (
    <GroupPopover
      open={open}
      onOpenChange={setOpen}
      triggerLabel={
        <>
          <Users className="size-4" aria-hidden="true" />

          {hasGroups ? copy.groups.editorTitle : copy.groups.addGroups}
        </>
      }
      triggerClassName={triggerClassName}
      triggerId={GROUPS_EDITOR_TRIGGER_ID}
      panelLabel={copy.groups.editorTitle}
    >
      {(close, setDirty) => (
        <EditorForm view={view} onSave={onSave} onDone={close} onDirtyChange={setDirty} />
      )}
    </GroupPopover>
  )
}
