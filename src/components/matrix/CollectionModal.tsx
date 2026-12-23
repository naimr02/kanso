// Create, edit or delete a collection. Give it a `key` per collection.

import { useId, useRef, useState, type FormEvent } from 'react'
import { Trash2 } from 'lucide-react'
import { type Collection } from '@/db'
import {
  createCollection,
  deleteCollection,
  updateCollection,
} from '@/db/repositories/collections'
import { ColorSwatches } from '@/components/ui/ColorSwatches'
import { Dialog } from '@/components/ui/Dialog'
import {
  dangerButton,
  errorText,
  fieldLabel,
  ghostButton,
  primaryButton,
  quietDangerButton,
  textField,
} from '@/components/ui/styles'
import { COLLECTION_COLORS } from '@/lib/palette'
import { cn } from '@/lib/utils'

interface CollectionModalProps {
  profileId: string
  /** Without a collection, the dialog creates one. */
  collection?: Collection
  onClose: () => void
}

export function CollectionModal({ profileId, collection, onClose }: CollectionModalProps) {
  const id = useId()
  const nameRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(collection?.name ?? '')
  const [color, setColor] = useState(collection?.color ?? COLLECTION_COLORS[0].hex)
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const runAndClose = async (action: () => Promise<unknown>) => {
    if (isSaving) return
    setIsSaving(true)
    setError(null)
    try {
      await action()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The collection could not be saved.')
      setIsSaving(false)
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    void runAndClose(() =>
      collection
        ? updateCollection(collection.id, { name, color })
        : createCollection({ profileId, name, color })
    )
  }

  return (
    <Dialog
      title={collection ? 'Edit collection' : 'New collection'}
      onClose={onClose}
      initialFocus={nameRef}
      className="max-w-[440px]"
    >
      <form noValidate onSubmit={handleSubmit} className="flex flex-col min-h-0">
        <div className="flex flex-col gap-5 p-5 overflow-y-auto">
          <div>
            <label htmlFor={`${id}-name`} className={fieldLabel}>
              Collection name
            </label>
            <input
              ref={nameRef}
              id={`${id}-name`}
              value={name}
              onChange={(event) => setName(event.target.value.replace(/^#/, ''))}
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
          <ColorSwatches label="Colour" colors={COLLECTION_COLORS} value={color} onChange={setColor} />
        </div>

        <footer className="flex flex-wrap items-center gap-2 shrink-0 px-5 py-3 border-t border-line">
          {collection && isConfirmingDelete ? (
            <>
              <p role="status" className="flex-1 min-w-40 text-xs text-muted">
                Its tasks are kept, without a collection.
              </p>
              <button type="button" onClick={() => setIsConfirmingDelete(false)} className={ghostButton}>
                Keep it
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void runAndClose(() => deleteCollection(collection.id))}
                className={dangerButton}
              >
                Delete collection
              </button>
            </>
          ) : (
            <>
              {collection && (
                <button
                  type="button"
                  onClick={() => setIsConfirmingDelete(true)}
                  className={cn(quietDangerButton, '-ml-2')}
                >
                  <Trash2 size={14} aria-hidden />
                  Delete…
                </button>
              )}
              <button type="button" onClick={onClose} className={cn(ghostButton, 'ml-auto')}>
                Cancel
              </button>
              <button type="submit" disabled={isSaving} className={primaryButton}>
                {collection ? 'Save collection' : 'Create collection'}
              </button>
            </>
          )}
        </footer>
      </form>
    </Dialog>
  )
}
