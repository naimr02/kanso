// src/components/matrix/TaskModal.tsx — Accessible, keyboard-first Task Modal for Create, Edit & Delete workflows

import { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X,
  Calendar,
  Flame,
  CalendarDays,
  Users,
  Inbox,
  Trash2,
  AlertTriangle,
  Folder,
  Tag,
  CornerDownLeft,
} from 'lucide-react'
import { type Task, type Quadrant, QUADRANT_META, type Collection } from '@/db'
import { useCollections } from '@/hooks/useCollections'
import { formatRelativeDate, cn } from '@/lib/utils'

export interface TaskModalProps {
  isOpen: boolean
  task?: Task | null
  initialQuadrant?: Quadrant
  initialCollectionId?: string | null
  onClose: () => void
  onCreate?: (taskData: Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'order'>) => Promise<string | void>
  onUpdate?: (id: string, data: Partial<Omit<Task, 'id' | 'createdAt'>>) => Promise<void>
  onDelete?: (id: string) => Promise<void>
  onMove?: (id: string, toQuadrant: Quadrant) => Promise<void>
}

const QUADRANTS: { id: Quadrant; label: string; icon: typeof Flame }[] = [
  { id: 'q1', label: 'Do First', icon: Flame },
  { id: 'q2', label: 'Schedule', icon: CalendarDays },
  { id: 'q3', label: 'Delegate', icon: Users },
  { id: 'q4', label: 'Backlog', icon: Inbox },
]

const QUADRANT_STYLES: Record<Quadrant, {
  active: string
  inactive: string
  iconColor: string
}> = {
  q1: {
    active: 'border-rose-500/30 text-rose-300 bg-rose-500/5',
    inactive: 'border-zinc-800 hover:border-rose-500/20 text-zinc-400 hover:text-zinc-200',
    iconColor: '#f43f5e',
  },
  q2: {
    active: 'border-sky-500/30 text-sky-300 bg-sky-500/5',
    inactive: 'border-zinc-800 hover:border-sky-500/20 text-zinc-400 hover:text-zinc-200',
    iconColor: '#38bdf8',
  },
  q3: {
    active: 'border-amber-500/30 text-amber-300 bg-amber-500/5',
    inactive: 'border-zinc-800 hover:border-amber-500/20 text-zinc-400 hover:text-zinc-200',
    iconColor: '#f59e0b',
  },
  q4: {
    active: 'border-zinc-500/30 text-zinc-300 bg-zinc-500/5',
    inactive: 'border-zinc-800 hover:border-zinc-500/20 text-zinc-400 hover:text-zinc-200',
    iconColor: '#71717a',
  },
}

type DatePreset = 'none' | 'today' | 'tomorrow' | 'next_week' | 'custom'

export function TaskModal({
  isOpen,
  task,
  initialQuadrant = 'q1',
  initialCollectionId,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
  onMove,
}: TaskModalProps) {
  const isEditMode = Boolean(task)
  const { collections } = useCollections()

  // Form State
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [quadrant, setQuadrant] = useState<Quadrant>(initialQuadrant)
  const [collectionId, setCollectionId] = useState<string | undefined>(undefined)
  const [dueDate, setDueDate] = useState<string>('')
  const [tagInput, setTagInput] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [datePreset, setDatePreset] = useState<DatePreset>('none')
  const [isCustomDateOpen, setIsCustomDateOpen] = useState(false)

  // UX & Validation state
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [validationError, setValidationError] = useState('')

  const titleInputRef = useRef<HTMLInputElement>(null)
  const modalContainerRef = useRef<HTMLDivElement>(null)

  // Initialize form values whenever task or open state changes
  useEffect(() => {
    if (isOpen) {
      if (task) {
        setTitle(task.title)
        setDescription(task.description ?? '')
        setQuadrant(task.quadrant)
        setCollectionId(task.collectionId ?? undefined)
        setTags(task.tags ?? [])

        if (task.dueDate) {
          const dateOnly = task.dueDate.split('T')[0]
          setDueDate(dateOnly)
          setDatePreset('custom')
        } else {
          setDueDate('')
          setDatePreset('none')
        }
      } else {
        // Create mode
        setTitle('')
        setDescription('')
        setQuadrant(initialQuadrant)
        
        // Find default collection: active collection, or #engineering, or first collection
        const defaultCollection = initialCollectionId
          ? initialCollectionId
          : collections.find((c: Collection) => c.slug === 'engineering')?.id ?? collections[0]?.id

        setCollectionId(defaultCollection)
        setDueDate('')
        setDatePreset('none')
        setTags([])
      }

      setConfirmDelete(false)
      setValidationError('')
      setIsCustomDateOpen(false)

      // Autofocus title input after modal finishes animating in
      const timer = setTimeout(() => {
        titleInputRef.current?.focus()
      }, 50)
      return () => clearTimeout(timer)
    }
  }, [isOpen, task, initialQuadrant, initialCollectionId, collections])

  // Preset Date Handlers
  const handleSetDatePreset = useCallback((preset: DatePreset) => {
    setDatePreset(preset)
    const now = new Date()

    if (preset === 'none') {
      setDueDate('')
      setIsCustomDateOpen(false)
    } else if (preset === 'today') {
      const todayStr = now.toISOString().split('T')[0]
      setDueDate(todayStr)
      setIsCustomDateOpen(false)
    } else if (preset === 'tomorrow') {
      const tomorrow = new Date(now.getTime() + 86400000)
      setDueDate(tomorrow.toISOString().split('T')[0])
      setIsCustomDateOpen(false)
    } else if (preset === 'next_week') {
      const nextWeek = new Date(now.getTime() + 7 * 86400000)
      setDueDate(nextWeek.toISOString().split('T')[0])
      setIsCustomDateOpen(false)
    } else if (preset === 'custom') {
      setIsCustomDateOpen(true)
    }
  }, [])

  // Save / Submit Handler
  const handleSubmit = useCallback(async () => {
    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setValidationError('Task title is required.')
      titleInputRef.current?.focus()
      return
    }

    setIsSubmitting(true)
    setValidationError('')

    try {
      // Calculate ISO date if due date is set (end of that day 23:59:59)
      let isoDueDate: string | undefined = undefined
      if (dueDate) {
        const [year, month, day] = dueDate.split('-').map(Number)
        if (year && month && day) {
          const dateObj = new Date(year, month - 1, day, 23, 59, 59, 999)
          isoDueDate = dateObj.toISOString()
        }
      }

      if (isEditMode && task) {
        if (onUpdate) {
          await onUpdate(task.id, {
            title: trimmedTitle,
            description: description.trim() || undefined,
            quadrant,
            collectionId: collectionId || undefined,
            dueDate: isoDueDate,
            tags: tags.length > 0 ? tags : undefined,
          })
        }
        if (onMove && task.quadrant !== quadrant) {
          await onMove(task.id, quadrant)
        }
      } else {
        if (onCreate) {
          await onCreate({
            title: trimmedTitle,
            description: description.trim() || undefined,
            quadrant,
            collectionId: collectionId || undefined,
            dueDate: isoDueDate,
            isCompleted: false,
            tags: tags.length > 0 ? tags : undefined,
          })
        }
      }

      onClose()
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Failed to save task')
    } finally {
      setIsSubmitting(false)
    }
  }, [
    title,
    dueDate,
    description,
    quadrant,
    collectionId,
    tags,
    isEditMode,
    task,
    onUpdate,
    onMove,
    onCreate,
    onClose,
  ])

  // Delete Handler
  const handleDelete = useCallback(async () => {
    if (!task || !onDelete) return

    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }

    setIsSubmitting(true)
    try {
      await onDelete(task.id)
      onClose()
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Failed to delete task')
      setIsSubmitting(false)
    }
  }, [task, onDelete, confirmDelete, onClose])

  // Keyboard Shortcuts within modal
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onClose()
      }

      // Cmd + Enter or Ctrl + Enter to submit
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault()
        e.stopPropagation()
        void handleSubmit()
      }
    },
    [onClose, handleSubmit]
  )

  // Tag Management
  const handleAddTag = useCallback(() => {
    const trimmed = tagInput.trim().replace(/^#/, '')
    if (trimmed && !tags.includes(trimmed) && tags.length < 10) {
      setTags((prev) => [...prev, trimmed])
      setTagInput('')
    }
  }, [tagInput, tags])

  const handleRemoveTag = useCallback((tagToRemove: string) => {
    setTags((prev) => prev.filter((t) => t !== tagToRemove))
  }, [])

  if (typeof document === 'undefined' || !isOpen) return null

  const activeMeta = QUADRANT_META[quadrant]

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
          onKeyDown={handleKeyDown}
          role="dialog"
          aria-modal="true"
          aria-labelledby="task-modal-title"
        >
          {/* Backdrop overlay with blur */}
          <motion.div
            key="task-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />

          {/* Modal Container Card */}
          <motion.div
            key="task-modal-panel"
            ref={modalContainerRef}
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className={cn(
              'relative z-10 w-full max-w-[580px]',
              'bg-zinc-900 border border-zinc-800 rounded-xl shadow-2xl',
              'p-6 flex flex-col gap-6 text-zinc-100 overflow-hidden'
            )}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Bar / Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: activeMeta.accent }}
                />
                <span id="task-modal-title" className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  {isEditMode ? 'Edit Task' : 'Create New Task'}
                </span>
                <span className="text-zinc-600 text-xs">•</span>
                <span className="text-xs font-medium text-zinc-400">{activeMeta.label}</span>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="text-zinc-500 hover:text-zinc-300 p-1 rounded-md transition-colors hover:bg-zinc-800 cursor-pointer"
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            {/* Title Input */}
            <div className="flex flex-col gap-1">
              <input
                ref={titleInputRef}
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                  if (validationError) setValidationError('')
                }}
                placeholder="What needs to be done?"
                className={cn(
                  'text-zinc-100 placeholder:text-zinc-600 bg-transparent text-lg font-medium',
                  'border-b border-zinc-800 focus:border-zinc-500 outline-none pb-2 transition-colors'
                )}
                maxLength={255}
                aria-label="Task title"
              />
              {validationError && (
                <p className="text-xs text-rose-400 mt-1 flex items-center gap-1">
                  <AlertTriangle size={12} /> {validationError}
                </p>
              )}
            </div>

            {/* Quadrant Selector with Full 1px Perimeter Borders & Subtle Tints */}
            <div className="flex flex-col gap-2">
              <label className="text-[11px] font-medium tracking-wider uppercase text-zinc-400">
                Quadrant
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {QUADRANTS.map((q) => {
                  const isSelected = quadrant === q.id
                  const styling = QUADRANT_STYLES[q.id]
                  const Icon = q.icon

                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setQuadrant(q.id)}
                      className={cn(
                        'flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-all duration-150 cursor-pointer border',
                        isSelected ? styling.active : styling.inactive
                      )}
                      aria-pressed={isSelected}
                    >
                      <Icon
                        size={14}
                        style={{ color: styling.iconColor }}
                        className={cn('shrink-0 transition-opacity', isSelected ? 'opacity-100' : 'opacity-70')}
                      />
                      <span className="truncate">{q.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Collection & Due Date Row (Streamlined layout) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Collection Picker */}
              <div className="flex flex-col gap-2">
                <label className="text-[11px] font-medium tracking-wider uppercase text-zinc-400 flex items-center gap-1.5">
                  <Folder size={13} className="text-zinc-500" />
                  Collection
                </label>
                <select
                  value={collectionId ?? ''}
                  onChange={(e) => setCollectionId(e.target.value ? e.target.value : undefined)}
                  className={cn(
                    'w-full bg-zinc-950/60 border border-zinc-800 rounded-lg px-3 py-2',
                    'text-xs text-zinc-200 focus:border-zinc-600 outline-none transition-colors cursor-pointer'
                  )}
                  aria-label="Select collection"
                >
                  <option value="">No Collection (Inbox)</option>
                  {collections.map((col: Collection) => (
                    <option key={col.id} value={col.id}>
                      {col.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Due Date Presets & Custom Picker */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-medium tracking-wider uppercase text-zinc-400 flex items-center gap-1.5">
                    <Calendar size={13} className="text-zinc-500" />
                    Due Date
                  </label>
                  {dueDate && (
                    <span className="text-[11px] text-zinc-400">
                      {formatRelativeDate(new Date(dueDate).toISOString())}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5 items-center">
                  {(
                    [
                      { id: 'none', label: 'None' },
                      { id: 'today', label: 'Today' },
                      { id: 'tomorrow', label: 'Tmrw' },
                      { id: 'next_week', label: 'Next Wk' },
                      { id: 'custom', label: 'Custom…' },
                    ] as const
                  ).map((preset) => {
                    const isSelected = datePreset === preset.id
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSetDatePreset(preset.id)}
                        className={cn(
                          'px-2 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer',
                          isSelected
                            ? 'bg-zinc-800 text-white border border-zinc-700'
                            : 'bg-zinc-950/40 border border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40'
                        )}
                      >
                        {preset.label}
                      </button>
                    )
                  })}

                  {(isCustomDateOpen || datePreset === 'custom' || dueDate) && (
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => {
                        setDueDate(e.target.value)
                        setDatePreset(e.target.value ? 'custom' : 'none')
                      }}
                      className={cn(
                        'w-full mt-1 bg-zinc-950/80 border border-zinc-800 rounded-md px-2.5 py-1 text-xs text-zinc-200',
                        'focus:border-zinc-600 outline-none transition-colors'
                      )}
                      aria-label="Custom due date"
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Description / Notes */}
            <div className="flex flex-col gap-2">
              <label className="text-[11px] font-medium tracking-wider uppercase text-zinc-400">
                Notes / Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add details, markdown links, or checklist items…"
                rows={3}
                className={cn(
                  'w-full bg-zinc-950/40 border border-zinc-800 rounded-lg p-3',
                  'text-xs text-zinc-200 placeholder:text-zinc-600',
                  'focus:border-zinc-700 outline-none resize-none transition-colors leading-relaxed'
                )}
                maxLength={5000}
                aria-label="Task description"
              />
            </div>

            {/* Tags section */}
            <div className="flex flex-col gap-2">
              <label className="text-[11px] font-medium tracking-wider uppercase text-zinc-400 flex items-center gap-1.5">
                <Tag size={13} className="text-zinc-500" />
                Tags
              </label>
              <div className="flex flex-wrap gap-1.5 items-center">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 bg-zinc-800/90 text-zinc-300 px-2 py-0.5 rounded text-xs border border-zinc-700/60"
                  >
                    #{tag}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      className="text-zinc-500 hover:text-zinc-300 ml-0.5 cursor-pointer"
                      aria-label={`Remove tag ${tag}`}
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}

                {tags.length < 10 && (
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault()
                        handleAddTag()
                      }
                    }}
                    placeholder="+ Tag (press Enter)"
                    className="bg-transparent text-xs text-zinc-300 placeholder:text-zinc-600 outline-none w-28 py-0.5 px-1"
                    maxLength={30}
                    aria-label="Add tag"
                  />
                )}
              </div>
            </div>

            {/* Footer Action Buttons */}
            <div className="flex items-center justify-between pt-4 border-t border-zinc-800/80 mt-2">
              {/* Delete Button (Edit Mode only) with subtle transition */}
              {isEditMode ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={isSubmitting}
                    className={cn(
                      'flex items-center gap-1.5 text-xs font-medium px-2 py-1.5 rounded-lg transition-colors cursor-pointer',
                      confirmDelete
                        ? 'bg-rose-500/20 border border-rose-500/40 text-rose-300 hover:bg-rose-500/30'
                        : 'text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10'
                    )}
                    aria-label={confirmDelete ? 'Confirm delete task' : 'Delete task'}
                  >
                    <Trash2 size={13} />
                    <span>{confirmDelete ? 'Click to Confirm' : 'Delete Task'}</span>
                  </button>
                  {confirmDelete && (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="text-xs text-zinc-500 hover:text-zinc-300 underline cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              ) : (
                <div className="text-xs text-zinc-500 flex items-center gap-1 font-mono">
                  <CornerDownLeft size={12} />
                  <span>Cmd+Enter to save</span>
                </div>
              )}

              {/* Cancel & Save Buttons */}
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleSubmit()}
                  disabled={isSubmitting || !title.trim()}
                  className={cn(
                    'px-4 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 shadow-md cursor-pointer',
                    'bg-white text-zinc-950 hover:bg-zinc-200 active:scale-[0.98]',
                    'disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100'
                  )}
                >
                  {isSubmitting
                    ? 'Saving…'
                    : isEditMode
                      ? 'Save Task'
                      : 'Create Task'}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  )
}
