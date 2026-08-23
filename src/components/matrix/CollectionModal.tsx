// src/components/matrix/CollectionModal.tsx — Accessible, keyboard-first Collection Modal for Add, Edit & Delete

import { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X,
  Folder,
  Trash2,
  AlertTriangle,
  CornerDownLeft,
  Pipette,
  Check,
  Palette,
} from 'lucide-react'
import { type Collection } from '@/db'
import { PRIMARY_COLLECTION_COLORS } from '@/hooks/useCollections'
import { cn } from '@/lib/utils'

export interface CollectionModalProps {
  isOpen: boolean
  collection?: Collection | null
  onClose: () => void
  onCreate?: (name: string, color?: string) => Promise<string | void>
  onUpdate?: (id: string, updates: { name?: string; color?: string }) => Promise<void>
  onDelete?: (id: string) => Promise<void>
}

export function CollectionModal({
  isOpen,
  collection,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
}: CollectionModalProps) {
  const isEditMode = Boolean(collection)

  // Form state
  const [name, setName] = useState('')
  const [color, setColor] = useState('#38bdf8')
  const [hexInput, setHexInput] = useState('#38BDF8')
  const [validationError, setValidationError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const nameInputRef = useRef<HTMLInputElement>(null)
  const colorInputRef = useRef<HTMLInputElement>(null)
  const modalContainerRef = useRef<HTMLDivElement>(null)

  // Sync state when modal opens
  useEffect(() => {
    if (isOpen) {
      if (collection) {
        const rawName = collection.name.replace(/^#/, '')
        setName(rawName)
        const initialColor = collection.color || '#38bdf8'
        setColor(initialColor)
        setHexInput(initialColor.toUpperCase())
      } else {
        setName('')
        const defaultColor = PRIMARY_COLLECTION_COLORS[0]?.hex || '#38bdf8'
        setColor(defaultColor)
        setHexInput(defaultColor.toUpperCase())
      }

      setValidationError('')
      setConfirmDelete(false)

      const timer = setTimeout(() => {
        nameInputRef.current?.focus()
      }, 50)
      return () => clearTimeout(timer)
    }
  }, [isOpen, collection])

  // Color picker sync
  const handleColorChange = useCallback((newColor: string) => {
    setColor(newColor)
    setHexInput(newColor.toUpperCase())
    if (validationError) setValidationError('')
  }, [validationError])

  const handleHexInputChange = useCallback((value: string) => {
    let formatted = value.trim()
    if (!formatted.startsWith('#')) {
      formatted = `#${formatted}`
    }
    setHexInput(formatted)

    if (/^#[0-9a-fA-F]{6}$/.test(formatted)) {
      setColor(formatted)
      if (validationError) setValidationError('')
    }
  }, [validationError])

  // Submit Handler
  const handleSubmit = useCallback(async () => {
    const trimmed = name.trim().replace(/^#/, '')
    if (!trimmed) {
      setValidationError('Collection name is required.')
      nameInputRef.current?.focus()
      return
    }

    // Validate hex color
    if (!/^#[0-9a-fA-F]{6}$/.test(color)) {
      setValidationError('Please select a valid 6-digit hex color (e.g. #38BDF8).')
      return
    }

    setIsSubmitting(true)
    setValidationError('')

    try {
      if (isEditMode && collection) {
        if (onUpdate) {
          await onUpdate(collection.id, {
            name: `#${trimmed}`,
            color,
          })
        }
      } else {
        if (onCreate) {
          await onCreate(`#${trimmed}`, color)
        }
      }
      onClose()
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Failed to save collection')
    } finally {
      setIsSubmitting(false)
    }
  }, [name, color, isEditMode, collection, onUpdate, onCreate, onClose])

  // Delete Handler
  const handleDelete = useCallback(async () => {
    if (!collection || !onDelete) return

    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }

    setIsSubmitting(true)
    try {
      await onDelete(collection.id)
      onClose()
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Failed to delete collection')
      setIsSubmitting(false)
    }
  }, [collection, onDelete, confirmDelete, onClose])

  // Keyboard Shortcuts within modal
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onClose()
      }

      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault()
        e.stopPropagation()
        void handleSubmit()
      }
    },
    [onClose, handleSubmit]
  )

  if (typeof document === 'undefined' || !isOpen) return null

  const isCustomColor = !PRIMARY_COLLECTION_COLORS.some(
    (c) => c.hex.toLowerCase() === color.toLowerCase()
  )

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 overflow-y-auto"
          onKeyDown={handleKeyDown}
          role="dialog"
          aria-modal="true"
          aria-labelledby="collection-modal-title"
        >
          {/* Backdrop overlay with blur */}
          <motion.div
            key="collection-modal-backdrop"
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
            key="collection-modal-panel"
            ref={modalContainerRef}
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className={cn(
              'relative z-10 w-full max-w-[480px]',
              'bg-zinc-900 border border-zinc-800 rounded-xl shadow-2xl',
              'p-6 flex flex-col gap-6 text-zinc-100 overflow-hidden'
            )}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Bar / Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className="w-3 h-3 rounded-full shrink-0 transition-colors shadow-sm"
                  style={{ backgroundColor: color }}
                />
                <span id="collection-modal-title" className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  {isEditMode ? 'Edit Collection' : 'New Collection'}
                </span>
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

            {/* Collection Name Input */}
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium tracking-wider uppercase text-zinc-400 flex items-center gap-1.5">
                <Folder size={13} className="text-zinc-500" />
                Collection Name
              </label>
              <div className="flex items-center border-b border-zinc-800 focus-within:border-zinc-500 transition-colors pb-1">
                <span className="text-zinc-500 text-lg font-medium select-none pr-1">#</span>
                <input
                  ref={nameInputRef}
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value.replace(/^#/, ''))
                    if (validationError) setValidationError('')
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      void handleSubmit()
                    }
                  }}
                  placeholder="marketing, design, personal…"
                  className="text-zinc-100 placeholder:text-zinc-600 bg-transparent text-lg font-medium outline-none flex-1"
                  maxLength={50}
                  aria-label="Collection name"
                />
              </div>
              {validationError && (
                <p className="text-xs text-rose-400 mt-1 flex items-center gap-1">
                  <AlertTriangle size={12} /> {validationError}
                </p>
              )}
            </div>

            {/* Color Selection Palette + Color Wheel */}
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-medium tracking-wider uppercase text-zinc-400 flex items-center gap-1.5">
                  <Palette size={13} className="text-zinc-500" />
                  Accent Color
                </label>
                <span className="text-[11px] font-mono text-zinc-400 font-medium">
                  {color.toUpperCase()}
                </span>
              </div>

              {/* Primary Preset Swatches Grid */}
              <div className="grid grid-cols-6 gap-2.5">
                {PRIMARY_COLLECTION_COLORS.map((preset) => {
                  const isSelected = color.toLowerCase() === preset.hex.toLowerCase()

                  return (
                    <button
                      key={preset.hex}
                      type="button"
                      onClick={() => handleColorChange(preset.hex)}
                      className={cn(
                        'w-full aspect-square rounded-lg flex items-center justify-center transition-transform cursor-pointer relative',
                        'hover:scale-105 active:scale-95 shadow-sm',
                        isSelected ? 'ring-2 ring-white ring-offset-2 ring-offset-zinc-900' : 'opacity-85 hover:opacity-100'
                      )}
                      style={{ backgroundColor: preset.hex }}
                      title={`${preset.name} (${preset.hex})`}
                      aria-label={`Select ${preset.name} color`}
                      aria-pressed={isSelected}
                    >
                      {isSelected && <Check size={14} className="text-white drop-shadow-md stroke-[2.5]" />}
                    </button>
                  )
                })}
              </div>

              {/* Custom Color Option with Color Wheel Trigger & Hex Input */}
              <div className="flex items-center gap-3 pt-2 mt-1 border-t border-zinc-800/60">
                {/* Interactive Color Wheel / Custom Swatch */}
                <div className="relative flex items-center">
                  <button
                    type="button"
                    onClick={() => colorInputRef.current?.click()}
                    className={cn(
                      'flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer shadow-sm',
                      isCustomColor
                        ? 'border-white/40 bg-zinc-800 text-white'
                        : 'border-zinc-800 bg-zinc-950/40 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                    )}
                    title="Open color wheel picker"
                  >
                    {/* Rainbow color wheel icon indicator */}
                    <div
                      className="w-4 h-4 rounded-full border border-white/20 shrink-0 shadow-inner"
                      style={{
                        background: 'conic-gradient(from 0deg, red, yellow, lime, aqua, blue, magenta, red)',
                      }}
                    />
                    <span>Color Wheel…</span>
                  </button>

                  {/* Hidden native color input triggering OS color wheel */}
                  <input
                    ref={colorInputRef}
                    type="color"
                    value={color}
                    onChange={(e) => handleColorChange(e.target.value)}
                    className="sr-only"
                    aria-label="Custom color picker"
                  />
                </div>

                {/* Hex Code Input Field */}
                <div className="flex items-center gap-1.5 bg-zinc-950/60 border border-zinc-800 rounded-lg px-2.5 py-1.5 flex-1 focus-within:border-zinc-600 transition-colors">
                  <Pipette size={13} className="text-zinc-500 shrink-0" />
                  <input
                    type="text"
                    value={hexInput}
                    onChange={(e) => handleHexInputChange(e.target.value)}
                    placeholder="#38BDF8"
                    maxLength={7}
                    className="bg-transparent text-xs font-mono text-zinc-200 outline-none w-full uppercase"
                    aria-label="Hex color value"
                  />
                </div>
              </div>
            </div>

            {/* Live Preview Box */}
            <div className="bg-zinc-950/40 border border-zinc-800/80 rounded-lg p-3 flex flex-col gap-2">
              <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-medium">
                Live Preview
              </span>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-medium text-white">
                  <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                  <span>#{name.trim() || 'collection-name'}</span>
                </div>
                <span className="text-xs text-zinc-500">
                  Tag in Matrix:
                </span>
                <span className="text-xs font-medium flex items-center gap-1 text-zinc-300">
                  <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                  #{name.trim() || 'collection-name'}
                </span>
              </div>
            </div>

            {/* Footer Action Buttons */}
            <div className="flex items-center justify-between pt-4 border-t border-zinc-800/80 mt-1">
              {/* Delete Button (Edit Mode only) with confirmation */}
              {isEditMode ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={isSubmitting}
                    className={cn(
                      'flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer',
                      confirmDelete
                        ? 'bg-rose-500/20 border border-rose-500/40 text-rose-300 hover:bg-rose-500/30'
                        : 'text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10'
                    )}
                    aria-label={confirmDelete ? 'Confirm delete collection' : 'Delete collection'}
                  >
                    <Trash2 size={13} />
                    <span>{confirmDelete ? 'Confirm Delete' : 'Delete'}</span>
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
                  <span>Enter to create</span>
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
                  disabled={isSubmitting || !name.trim()}
                  className={cn(
                    'px-4 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 shadow-md cursor-pointer',
                    'bg-white text-zinc-950 hover:bg-zinc-200 active:scale-[0.98]',
                    'disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100'
                  )}
                >
                  {isSubmitting
                    ? 'Saving…'
                    : isEditMode
                      ? 'Save Collection'
                      : 'Create Collection'}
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
