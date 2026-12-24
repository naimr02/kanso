// Create or edit a task. The form reads its props once, when it mounts: nothing that
// happens elsewhere (a new collection, another tab) can overwrite what was typed.

import { useId, useState, type FormEvent, type KeyboardEvent, type RefObject } from 'react'
import { Trash2, X } from 'lucide-react'
import { QUADRANT_META, QUADRANTS, type Collection, type Quadrant, type Task } from '@/db'
import { type NewTask } from '@/db/repositories/tasks'
import {
  errorText,
  fieldLabel,
  ghostButton,
  primaryButton,
  quietDangerButton,
  textField,
} from '@/components/ui/styles'
import { addDays, formatRelativeDate, today } from '@/lib/dates'
import { cn } from '@/lib/utils'

export type TaskFields = Omit<NewTask, 'profileId' | 'isCompleted'>

const MAX_TAGS = 10

interface TaskFormProps {
  /** Without a task, the form creates one. */
  task?: Task
  initialQuadrant: Quadrant
  initialCollectionId: string | null
  /** The active workspace's collections. */
  collections: Collection[]
  titleRef: RefObject<HTMLInputElement | null>
  onCancel: () => void
  /** Rejects with a message for the user if the task cannot be saved. */
  onSave: (fields: TaskFields) => Promise<void>
  onDelete?: () => void
}

export function TaskForm({
  task,
  initialQuadrant,
  initialCollectionId,
  collections,
  titleRef,
  onCancel,
  onSave,
  onDelete,
}: TaskFormProps) {
  const id = useId()
  const [title, setTitle] = useState(task?.title ?? '')
  const [description, setDescription] = useState(task?.description ?? '')
  const [quadrant, setQuadrant] = useState<Quadrant>(task?.quadrant ?? initialQuadrant)
  const [chosenCollectionId, setChosenCollectionId] = useState(
    task ? task.collectionId : (initialCollectionId ?? undefined)
  )
  const [dueDate, setDueDate] = useState(task?.dueDate ?? '')
  const [tags, setTags] = useState(task?.tags ?? [])
  const [tagInput, setTagInput] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  // The chosen collection may be deleted elsewhere while the form is open.
  const collectionId = collections.some((c) => c.id === chosenCollectionId)
    ? chosenCollectionId
    : undefined

  const withTypedTag = () => {
    const tag = tagInput.trim().replace(/^#/, '')
    return tag && !tags.includes(tag) && tags.length < MAX_TAGS ? [...tags, tag] : tags
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (isSaving) return
    if (!title.trim()) {
      setError('Task title is required.')
      titleRef.current?.focus()
      return
    }
    setIsSaving(true)
    setError(null)
    const allTags = withTypedTag()
    try {
      await onSave({
        title: title.trim(),
        description: description.trim() || undefined,
        quadrant,
        collectionId,
        dueDate: dueDate || undefined,
        tags: allTags.length > 0 ? allTags : undefined,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The task could not be saved.')
      setIsSaving(false)
    }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault()
      event.currentTarget.requestSubmit()
    }
  }

  const presets = [
    { label: 'None', date: '' },
    { label: 'Today', date: today() },
    { label: 'Tomorrow', date: addDays(today(), 1) },
    { label: 'Next week', date: addDays(today(), 7) },
  ]

  return (
    // The handler only adds a shortcut for the submit button.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <form
      noValidate
      onSubmit={(event) => void handleSubmit(event)}
      onKeyDown={handleKeyDown}
      className="flex flex-col min-h-0"
    >
      <div className="flex flex-col gap-5 p-5 overflow-y-auto scrollbar-kanso">
        <div>
          <label htmlFor={`${id}-title`} className={fieldLabel}>
            Task title
          </label>
          <input
            ref={titleRef}
            id={`${id}-title`}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={255}
            required
            autoComplete="off"
            aria-invalid={error !== null && !title.trim()}
            aria-describedby={error ? `${id}-error` : undefined}
            className={cn(textField, 'text-base')}
          />
          {error && (
            <p id={`${id}-error`} role="alert" className={cn(errorText, 'mt-1.5')}>
              {error}
            </p>
          )}
        </div>

        <fieldset>
          <legend className={fieldLabel}>Quadrant</legend>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {QUADRANTS.map((option) => (
              <label
                key={option}
                className="flex items-center gap-2 min-h-9 pointer-coarse:min-h-11 px-3 rounded-lg border border-line-strong text-[13px] text-muted hover:bg-raised has-checked:border-white has-checked:bg-raised has-checked:text-ink"
              >
                <input
                  type="radio"
                  name={`${id}-quadrant`}
                  value={option}
                  checked={quadrant === option}
                  onChange={() => setQuadrant(option)}
                  style={{ accentColor: QUADRANT_META[option].accent }}
                />
                {QUADRANT_META[option].label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid sm:grid-cols-2 gap-5">
          <div>
            <label htmlFor={`${id}-collection`} className={fieldLabel}>
              Collection
            </label>
            <select
              id={`${id}-collection`}
              value={collectionId ?? ''}
              onChange={(event) => setChosenCollectionId(event.target.value || undefined)}
              className={textField}
            >
              <option value="">No collection</option>
              {collections.map((collection) => (
                <option key={collection.id} value={collection.id}>
                  {collection.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={`${id}-due`} className={fieldLabel}>
              Due date
            </label>
            <input
              id={`${id}-due`}
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              className={textField}
            />
            <div role="group" aria-label="Due date shortcuts" className="flex flex-wrap gap-1.5 mt-2">
              {presets.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  aria-pressed={dueDate === preset.date}
                  onClick={() => setDueDate(preset.date)}
                  className="min-h-7 pointer-coarse:min-h-10 px-2 rounded-md border border-line-strong text-xs text-muted hover:bg-raised aria-pressed:border-white aria-pressed:bg-raised aria-pressed:text-ink"
                >
                  {preset.label}
                </button>
              ))}
              {dueDate && !presets.some((preset) => preset.date === dueDate) && (
                <span className="self-center text-xs text-muted">{formatRelativeDate(dueDate)}</span>
              )}
            </div>
          </div>
        </div>

        <div>
          <label htmlFor={`${id}-notes`} className={fieldLabel}>
            Notes
          </label>
          <textarea
            id={`${id}-notes`}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            maxLength={5000}
            className={cn(textField, 'resize-y')}
          />
        </div>

        <div>
          <label htmlFor={`${id}-tag`} className={fieldLabel}>
            Add tag
          </label>
          <input
            id={`${id}-tag`}
            value={tagInput}
            onChange={(event) => setTagInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== ',') return
              if (event.ctrlKey || event.metaKey || event.nativeEvent.isComposing || !tagInput.trim()) return
              event.preventDefault()
              setTags(withTypedTag())
              setTagInput('')
            }}
            disabled={tags.length >= MAX_TAGS}
            maxLength={30}
            autoComplete="off"
            aria-describedby={`${id}-tag-hint`}
            className={textField}
          />
          <p id={`${id}-tag-hint`} className="mt-1.5 text-xs text-muted">
            {tags.length < MAX_TAGS ? 'Press Enter after each tag.' : `A task can have ${MAX_TAGS} tags.`}
          </p>
          {tags.length > 0 && (
            <ul aria-label="Tags" className="flex flex-wrap gap-1.5 mt-2">
              {tags.map((tag) => (
                <li
                  key={tag}
                  className="inline-flex items-center gap-1 pl-2 rounded border border-line-strong bg-raised text-xs"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => setTags(tags.filter((other) => other !== tag))}
                    className="inline-flex items-center justify-center size-6 pointer-coarse:size-9 rounded text-muted hover:text-ink"
                    aria-label={`Remove tag ${tag}`}
                  >
                    <X size={12} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <footer className="flex items-center gap-2 shrink-0 px-5 py-3 border-t border-line">
        {onDelete && (
          <button type="button" onClick={onDelete} className={cn(quietDangerButton, '-ml-2')}>
            <Trash2 size={14} aria-hidden />
            Delete
          </button>
        )}
        <button type="button" onClick={onCancel} className={cn(ghostButton, 'ml-auto')}>
          Cancel
        </button>
        <button type="submit" disabled={isSaving} className={primaryButton}>
          {task ? 'Save task' : 'Create task'}
        </button>
      </footer>
    </form>
  )
}
