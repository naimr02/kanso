// Create, rename, recolour and delete workspaces

import { useId, useRef, useState, type FormEvent } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { type Profile } from '@/db'
import {
  countWorkspace,
  createProfile,
  deleteProfile,
  updateProfile,
} from '@/db/repositories/profiles'
import { ColorSwatches } from '@/components/ui/ColorSwatches'
import { Dialog } from '@/components/ui/Dialog'
import {
  dangerButton,
  errorText,
  fieldLabel,
  ghostButton,
  iconButton,
  primaryButton,
  secondaryButton,
  textField,
} from '@/components/ui/styles'
import { saveActiveProfileId, useActiveProfile } from '@/hooks/useActiveProfile'
import { pickColor, PROFILE_COLORS } from '@/lib/palette'
import { cn, plural } from '@/lib/utils'

export function WorkspaceManager() {
  const { profiles, activeProfileId } = useActiveProfile()
  const [editing, setEditing] = useState<Profile | 'new' | null>(null)
  const [deleting, setDeleting] = useState<{ profile: Profile; contents: string } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const askToDelete = async (profile: Profile) => {
    setError(null)
    try {
      const { tasks, collections } = await countWorkspace(profile.id)
      setDeleting({
        profile,
        contents: `${plural(tasks, 'task')} and ${plural(collections, 'collection')}`,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The workspace could not be read.')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] text-muted">Each workspace has its own tasks and collections.</p>
        <button type="button" onClick={() => setEditing('new')} className={secondaryButton}>
          <Plus size={14} aria-hidden />
          New workspace
        </button>
      </div>

      {error && (
        <p role="alert" className={errorText}>
          {error}
        </p>
      )}

      <ul className="rounded-lg border border-line-strong divide-y divide-line-strong">
        {profiles.map((profile) => (
          <li key={profile.id} className="flex items-center gap-1 pl-3 pr-1.5 py-1.5">
            <span
              aria-hidden
              className="size-3 mr-2 rounded-full shrink-0"
              style={{ backgroundColor: profile.color ?? PROFILE_COLORS[0].hex }}
            />
            <span className="flex-1 min-w-0 truncate text-[13px]">{profile.name}</span>
            {profile.id === activeProfileId && <span className="mr-2 text-xs text-muted">Active</span>}
            <button
              type="button"
              onClick={() => setEditing(profile)}
              className={iconButton}
              aria-label={`Edit ${profile.name}`}
            >
              <Pencil size={14} aria-hidden />
            </button>
            {profiles.length > 1 && (
              <button
                type="button"
                onClick={() => void askToDelete(profile)}
                className={iconButton}
                aria-label={`Delete ${profile.name}`}
              >
                <Trash2 size={14} aria-hidden />
              </button>
            )}
          </li>
        ))}
      </ul>

      {editing && (
        <WorkspaceForm
          key={editing === 'new' ? 'new' : editing.id}
          profile={editing === 'new' ? undefined : editing}
          defaultColor={pickColor(PROFILE_COLORS, profiles.length)}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && <DeleteWorkspace key={deleting.profile.id} {...deleting} onClose={() => setDeleting(null)} />}
    </div>
  )
}

interface WorkspaceFormProps {
  /** Without a workspace, the form creates one and switches to it. */
  profile?: Profile
  defaultColor: string
  onClose: () => void
}

function WorkspaceForm({ profile, defaultColor, onClose }: WorkspaceFormProps) {
  const id = useId()
  const nameRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(profile?.name ?? '')
  const [color, setColor] = useState(profile?.color ?? defaultColor)
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (isSaving) return
    if (!name.trim()) {
      setError('Workspace name is required.')
      return
    }
    setIsSaving(true)
    setError(null)
    try {
      if (profile) await updateProfile(profile.id, { name, color })
      else saveActiveProfileId(await createProfile(name, color))
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The workspace could not be saved.')
      setIsSaving(false)
    }
  }

  return (
    <Dialog
      title={profile ? 'Edit workspace' : 'New workspace'}
      onClose={onClose}
      initialFocus={nameRef}
      className="max-w-[440px]"
    >
      <form noValidate onSubmit={(event) => void handleSubmit(event)} className="flex flex-col min-h-0">
        <div className="flex flex-col gap-5 p-5 overflow-y-auto">
          <div>
            <label htmlFor={`${id}-name`} className={fieldLabel}>
              Workspace name
            </label>
            <input
              ref={nameRef}
              id={`${id}-name`}
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={50}
              required
              autoComplete="off"
              aria-invalid={error !== null}
              aria-describedby={error ? `${id}-error` : undefined}
              className={textField}
            />
            {error && (
              <p id={`${id}-error`} role="alert" className={cn(errorText, 'mt-1.5')}>
                {error}
              </p>
            )}
          </div>
          <ColorSwatches label="Colour" colors={PROFILE_COLORS} value={color} onChange={setColor} />
        </div>
        <footer className="flex justify-end gap-2 shrink-0 px-5 py-3 border-t border-line">
          <button type="button" onClick={onClose} className={ghostButton}>
            Cancel
          </button>
          <button type="submit" disabled={isSaving} className={primaryButton}>
            {profile ? 'Save workspace' : 'Create workspace'}
          </button>
        </footer>
      </form>
    </Dialog>
  )
}

interface DeleteWorkspaceProps {
  profile: Profile
  /** "1 task and 0 collections" */
  contents: string
  onClose: () => void
}

function DeleteWorkspace({ profile, contents, onClose }: DeleteWorkspaceProps) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const handleDelete = async () => {
    setIsDeleting(true)
    try {
      await deleteProfile(profile.id)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The workspace could not be deleted.')
      setIsDeleting(false)
    }
  }

  return (
    <Dialog title="Delete workspace" onClose={onClose} initialFocus={cancelRef} className="max-w-[440px]">
      <div className="p-5 text-[13px]">
        <p>
          Delete {profile.name} with its {contents}? This cannot be undone.
        </p>
        {error && (
          <p role="alert" className={cn(errorText, 'mt-2')}>
            {error}
          </p>
        )}
      </div>
      <footer className="flex justify-end gap-2 shrink-0 px-5 py-3 border-t border-line">
        <button ref={cancelRef} type="button" onClick={onClose} className={ghostButton}>
          Cancel
        </button>
        <button type="button" disabled={isDeleting} onClick={() => void handleDelete()} className={dangerButton}>
          Delete workspace
        </button>
      </footer>
    </Dialog>
  )
}
