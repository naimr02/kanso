// src/components/layout/ProfilePopover.tsx — Profile & Workspace Switcher Popover (Desktop) & Bottom Sheet (Mobile)

import { useState, useRef, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence, useDragControls } from 'framer-motion'
import {
  Check,
  Plus,
  Sliders,
  X,
  Edit3,
  Trash2,
  AlertCircle,
  Briefcase,
} from 'lucide-react'
import { type Profile } from '@/db'
import {
  computeAvatarInitials,
  countWorkspace,
  createProfile,
  deleteProfile,
  updateProfile,
} from '@/db/repositories/profiles'
import { saveActiveProfileId, useActiveProfile } from '@/hooks/useActiveProfile'
import { useTasks } from '@/hooks/useTasks'
import { PROFILE_COLORS } from '@/lib/palette'
import { cn, plural } from '@/lib/utils'

export interface ProfilePopoverProps {
  onOpenSettings?: () => void
}

export function ProfilePopover({ onOpenSettings }: ProfilePopoverProps) {
  const [isOpen, setIsOpen] = useState(false)
  const desktopPopoverRef = useRef<HTMLDivElement>(null)
  const mobileSheetRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const dragControls = useDragControls()

  const { profiles, activeProfile, activeProfileId } = useActiveProfile()

  const { tasks } = useTasks({ profileId: activeProfileId })

  // Creation State
  const [isCreating, setIsCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [newColor, setNewColor] = useState('#38bdf8')

  // Edit State
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editColor, setEditColor] = useState('#38bdf8')

  const [pendingDelete, setPendingDelete] = useState<{
    profile: Profile
    taskCount: number
    collectionCount: number
  } | null>(null)

  // Error State
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const handleClose = useCallback(() => {
    setIsOpen(false)
    setIsCreating(false)
    setEditingProfileId(null)
    setPendingDelete(null)
    setErrorMessage(null)
  }, [])

  // Close on click outside (scoped to trigger, desktop popover, AND mobile sheet) & Escape key
  useEffect(() => {
    if (!isOpen) return

    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node
      if (
        (desktopPopoverRef.current && desktopPopoverRef.current.contains(target)) ||
        (mobileSheetRef.current && mobileSheetRef.current.contains(target)) ||
        (triggerRef.current && triggerRef.current.contains(target))
      ) {
        return
      }
      handleClose()
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose()
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('touchstart', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('touchstart', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, handleClose])

  const handleToggle = () => {
    if (isOpen) {
      handleClose()
    } else {
      setIsOpen(true)
      setIsCreating(false)
      setEditingProfileId(null)
      setErrorMessage(null)
    }
  }

  const handleSelectProfile = (id: string) => {
    saveActiveProfileId(id)
    handleClose()
  }

  // Create Workspace Handlers
  const handleStartCreate = (e?: React.MouseEvent) => {
    e?.stopPropagation()
    setIsCreating(true)
    setEditingProfileId(null)
    setNewName('')
    const defaultColor =
      PROFILE_COLORS[profiles.length % PROFILE_COLORS.length]?.hex || '#38bdf8'
    setNewColor(defaultColor)
    setErrorMessage(null)
  }

  const handleCancelCreate = (e?: React.MouseEvent) => {
    e?.stopPropagation()
    setIsCreating(false)
    setNewName('')
    setErrorMessage(null)
  }

  const handleSaveCreate = async (e?: React.MouseEvent) => {
    e?.stopPropagation()
    const trimmed = newName.trim()
    if (!trimmed) {
      setErrorMessage('Workspace name cannot be empty')
      return
    }

    try {
      saveActiveProfileId(await createProfile(trimmed, newColor))
      setIsCreating(false)
      setNewName('')
      handleClose()
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to create workspace')
    }
  }

  // Edit Workspace Handlers
  const handleStartEdit = (e: React.MouseEvent, profile: Profile) => {
    e.stopPropagation()
    setEditingProfileId(profile.id)
    setEditName(profile.name)
    setEditColor(profile.color || '#38bdf8')
    setIsCreating(false)
    setErrorMessage(null)
  }

  const handleCancelEdit = (e?: React.MouseEvent) => {
    e?.stopPropagation()
    setEditingProfileId(null)
    setEditName('')
    setErrorMessage(null)
  }

  const handleSaveEdit = async (e: React.MouseEvent | undefined, id: string) => {
    e?.stopPropagation()
    const trimmed = editName.trim()
    if (!trimmed) {
      setErrorMessage('Workspace name cannot be empty')
      return
    }

    try {
      await updateProfile(id, { name: trimmed, color: editColor })
      setEditingProfileId(null)
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update workspace')
    }
  }

  // Deleting takes two steps: ask, showing what would be lost, then confirm.
  const handleAskDelete = async (e: React.MouseEvent, profile: Profile) => {
    e.stopPropagation()
    setErrorMessage(null)
    try {
      const { tasks, collections } = await countWorkspace(profile.id)
      setPendingDelete({ profile, taskCount: tasks, collectionCount: collections })
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to read workspace')
    }
  }

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return
    try {
      await deleteProfile(pendingDelete.profile.id)
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to delete workspace')
    } finally {
      setPendingDelete(null)
    }
  }

  const initials = activeProfile.avatarInitials || computeAvatarInitials(activeProfile.name)

  const deleteConfirmation = pendingDelete && (
    <div
      role="alertdialog"
      aria-label={`Delete ${pendingDelete.profile.name}?`}
      className="m-2 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 space-y-2.5"
    >
      <p>
        Delete <strong>{pendingDelete.profile.name}</strong> with its{' '}
        {plural(pendingDelete.taskCount, 'task')} and{' '}
        {plural(pendingDelete.collectionCount, 'collection')}? This cannot be undone.
      </p>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          autoFocus
          onClick={() => setPendingDelete(null)}
          className="px-2.5 py-1.5 rounded-md text-zinc-300 hover:bg-zinc-800 cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => void handleConfirmDelete()}
          className="px-2.5 py-1.5 rounded-md font-semibold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
        >
          Delete workspace
        </button>
      </div>
    </div>
  )

  return (
    <div className="relative inline-block text-left">
      {/* ── TopBar Trigger Button ────────────────────────────────────────────── */}
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        className={cn(
          'w-7 h-7 rounded-lg border transition-all flex items-center justify-center cursor-pointer relative shrink-0',
          isOpen
            ? 'border-zinc-500 bg-zinc-800 text-white shadow-sm'
            : 'border-zinc-800 bg-zinc-900/90 hover:border-zinc-600 text-zinc-300 hover:text-white active:scale-95'
        )}
        style={{
          boxShadow: activeProfile.color ? `0 0 10px ${activeProfile.color}25` : undefined,
        }}
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label={`Current Workspace: ${activeProfile.name}. Click to switch.`}
        title={`Workspace: ${activeProfile.name}`}
      >
        <span
          className="text-[11px] font-bold tracking-tight"
          style={{ color: activeProfile.color || '#38bdf8' }}
        >
          {initials}
        </span>
        <span
          className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full border border-[#09090b]"
          style={{ backgroundColor: activeProfile.color || '#38bdf8' }}
        />
      </button>

      {/* ── 1. DESKTOP FLOATING POPOVER (>= 768px) ────────────────────────────── */}
      <div className="hidden md:block">
        <AnimatePresence>
          {isOpen && (
            <motion.div
              ref={desktopPopoverRef}
              initial={{ opacity: 0, y: -6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
              className={cn(
                'absolute right-0 mt-2 w-72 z-50',
                'bg-zinc-900 border border-zinc-800 rounded-xl shadow-2xl',
                'flex flex-col text-zinc-100 overflow-hidden'
              )}
              role="menu"
              aria-orientation="vertical"
            >
              {/* Active Workspace Header */}
              <div className="p-3 border-b border-zinc-800/80 bg-zinc-950/40 flex items-center justify-between">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 shadow-sm border border-white/10"
                    style={{
                      backgroundColor: `${activeProfile.color || '#38bdf8'}20`,
                      color: activeProfile.color || '#38bdf8',
                    }}
                  >
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-zinc-100 truncate">
                        {activeProfile.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 mt-0.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      <span className="text-[10px] text-zinc-400 font-medium">
                        Active Workspace
                      </span>
                    </div>
                  </div>
                </div>

                <span className="text-[10px] font-mono bg-zinc-800 border border-zinc-700/60 px-1.5 py-0.5 rounded text-zinc-400 shrink-0">
                  {plural(tasks.length, 'task')}
                </span>
              </div>

              {/* Error Notification */}
              {errorMessage && (
                <div className="mx-2 mt-2 p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[11px] flex items-center gap-1.5">
                  <AlertCircle size={12} className="shrink-0" />
                  <span className="truncate">{errorMessage}</span>
                </div>
              )}

              {deleteConfirmation}

              {/* Workspaces List Section */}
              <div className="p-1.5 max-h-60 overflow-y-auto scrollbar-kanso space-y-0.5">
                <div className="px-2 py-1 flex items-center justify-between">
                  <span className="text-[10px] uppercase font-semibold tracking-wider text-zinc-500">
                    Workspaces
                  </span>
                  {!isCreating && (
                    <button
                      type="button"
                      onClick={handleStartCreate}
                      className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Plus size={11} />
                      <span>New</span>
                    </button>
                  )}
                </div>

                {/* Inline Create Form */}
                {isCreating && (
                  <div className="p-2.5 my-1 rounded-lg bg-zinc-950/70 border border-zinc-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase text-zinc-400">
                        New Workspace
                      </span>
                      <button
                        type="button"
                        onClick={handleCancelCreate}
                        className="text-zinc-500 hover:text-zinc-300 cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    </div>

                    <input
                      autoFocus
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      maxLength={50}
                      placeholder="e.g. Side Project, Client A"
                      className="w-full bg-zinc-900 border border-zinc-700/80 rounded px-2 py-1 text-xs text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-zinc-500"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void handleSaveCreate()
                        if (e.key === 'Escape') handleCancelCreate()
                      }}
                    />

                    {/* Swatches */}
                    <div className="flex items-center justify-between gap-1 pt-1">
                      <div className="flex items-center gap-1 flex-wrap">
                        {PROFILE_COLORS.slice(0, 5).map((c) => {
                          const isSelected = newColor.toLowerCase() === c.hex.toLowerCase()
                          return (
                            <button
                              key={c.hex}
                              type="button"
                              onClick={() => setNewColor(c.hex)}
                              className={cn(
                                'w-4 h-4 rounded-full transition-transform cursor-pointer',
                                isSelected ? 'ring-2 ring-white scale-110' : 'opacity-70 hover:opacity-100'
                              )}
                              style={{ backgroundColor: c.hex }}
                              title={c.name}
                            />
                          )
                        })}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={handleCancelCreate}
                          className="px-2 py-0.5 text-[11px] text-zinc-400 hover:text-zinc-200 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveCreate}
                          disabled={!newName.trim()}
                          className="px-2.5 py-0.5 rounded text-[11px] font-medium bg-white text-zinc-950 hover:bg-zinc-200 disabled:opacity-40 cursor-pointer"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Profiles */}
                {profiles.map((profile) => {
                  const isActive = profile.id === activeProfileId
                  const isEditing = editingProfileId === profile.id

                  if (isEditing) {
                    return (
                      <div key={profile.id} className="p-2 rounded-lg bg-zinc-950/80 border border-zinc-800 space-y-2">
                        <input
                          autoFocus
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          maxLength={50}
                          className="w-full bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-xs text-zinc-100 outline-none"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void handleSaveEdit(undefined, profile.id)
                            if (e.key === 'Escape') handleCancelEdit()
                          }}
                        />
                        <div className="flex items-center justify-between pt-1">
                          <div className="flex items-center gap-1">
                            {PROFILE_COLORS.slice(0, 5).map((c) => {
                              const isSelected = editColor.toLowerCase() === c.hex.toLowerCase()
                              return (
                                <button
                                  key={c.hex}
                                  type="button"
                                  onClick={() => setEditColor(c.hex)}
                                  className={cn(
                                    'w-3.5 h-3.5 rounded-full transition-transform cursor-pointer',
                                    isSelected ? 'ring-2 ring-white scale-110' : 'opacity-70 hover:opacity-100'
                                  )}
                                  style={{ backgroundColor: c.hex }}
                                />
                              )
                            })}
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={handleCancelEdit}
                              className="text-[10px] text-zinc-400 hover:text-zinc-200 px-1.5 py-0.5 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={(e) => void handleSaveEdit(e, profile.id)}
                              className="px-2 py-0.5 rounded text-[10px] font-medium bg-white text-zinc-950 hover:bg-zinc-200 cursor-pointer"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  }

                  return (
                    <div
                      key={profile.id}
                      onClick={() => handleSelectProfile(profile.id)}
                      className={cn(
                        'group flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer',
                        isActive
                          ? 'bg-zinc-800/80 text-white font-medium'
                          : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40'
                      )}
                      role="menuitem"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm"
                          style={{ backgroundColor: profile.color || '#38bdf8' }}
                        />
                        <span className="truncate">{profile.name}</span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {isActive && (
                          <Check size={13} className="text-sky-400 shrink-0 mr-1" />
                        )}

                        {/* Edit / Rename action */}
                        <button
                          type="button"
                          onClick={(e) => handleStartEdit(e, profile)}
                          className="opacity-0 group-hover:opacity-100 p-1 hover:text-zinc-100 text-zinc-500 rounded transition-opacity cursor-pointer"
                          title={`Rename ${profile.name}`}
                          aria-label={`Rename ${profile.name}`}
                        >
                          <Edit3 size={11} />
                        </button>

                        {/* Delete action (disabled if only 1 profile) */}
                        {profiles.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => void handleAskDelete(e, profile)}
                            className="opacity-0 group-hover:opacity-100 p-1 hover:text-rose-400 text-zinc-500 rounded transition-opacity cursor-pointer"
                            title={`Delete ${profile.name}`}
                            aria-label={`Delete ${profile.name}`}
                          >
                            <Trash2 size={11} />
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Bottom Footer Separator with Settings Link */}
              <div className="p-1.5 border-t border-zinc-800 bg-zinc-950/60">
                <button
                  type="button"
                  onClick={() => {
                    handleClose()
                    onOpenSettings?.()
                  }}
                  className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <Sliders size={13} className="text-zinc-500" />
                    <span>Workspace Settings…</span>
                  </div>
                  <kbd className="font-mono text-[10px] bg-zinc-800 px-1 py-0.5 rounded text-zinc-500 hidden md:inline-flex">
                    Esc
                  </kbd>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── 2. MOBILE BOTTOM ACTION SHEET (< 768px via React Portal) ───────── */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div className="md:hidden">
            <AnimatePresence>
              {isOpen && (
                <div className="fixed inset-0 z-50 flex items-end justify-center">
                  {/* Dimmed Backdrop Overlay with Fade */}
                  <motion.div
                    key="mobile-profile-backdrop"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50"
                    onClick={handleClose}
                    aria-hidden="true"
                  />

                  {/* Bottom Action Sheet with Dedicated Drag Handle */}
                  <motion.div
                    ref={mobileSheetRef}
                    key="mobile-profile-sheet"
                    initial={{ y: '100%' }}
                    animate={{ y: 0 }}
                    exit={{ y: '100%' }}
                    transition={{ type: 'spring', damping: 28, stiffness: 320 }}
                    drag="y"
                    dragListener={false}
                    dragControls={dragControls}
                    dragConstraints={{ top: 0, bottom: 0 }}
                    dragElastic={{ top: 0, bottom: 0.4 }}
                    onDragEnd={(_e, { offset, velocity }) => {
                      if (offset.y > 60 || velocity.y > 300) {
                        handleClose()
                      }
                    }}
                    onClick={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                    className={cn(
                      'fixed bottom-0 inset-x-0 z-50 bg-zinc-900 border-t border-zinc-800 rounded-t-2xl',
                      'p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl max-w-lg mx-auto',
                      'flex flex-col text-zinc-100 max-h-[85vh] overflow-y-auto'
                    )}
                    role="dialog"
                    aria-modal="true"
                    aria-label="Workspace Switcher"
                  >
                    {/* Centered Top Drag Pill Handle Area */}
                    <div
                      onPointerDown={(e) => dragControls.start(e)}
                      className="w-full pt-0 pb-3 flex justify-center cursor-grab active:cursor-grabbing touch-none select-none"
                      aria-label="Drag down to close"
                    >
                      <div className="w-10 h-1 bg-zinc-700 rounded-full" />
                    </div>

                    {/* Sheet Header */}
                    <div className="flex items-center justify-between pb-3 mb-2 border-b border-zinc-800">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 shadow-sm border border-white/10"
                          style={{
                            backgroundColor: `${activeProfile.color || '#38bdf8'}20`,
                            color: activeProfile.color || '#38bdf8',
                          }}
                        >
                          <Briefcase size={15} />
                        </div>
                        <div>
                          <h3 className="text-sm font-semibold text-zinc-100">
                            Workspaces
                          </h3>
                          <p className="text-[11px] text-zinc-500">
                            Switch between priority workspaces
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleClose}
                        className="w-9 h-9 flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
                        aria-label="Close sheet"
                      >
                        <X size={18} />
                      </button>
                    </div>

                    {/* Error Notification */}
                    {errorMessage && (
                      <div className="mb-3 p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                        <AlertCircle size={14} className="shrink-0" />
                        <span className="flex-1">{errorMessage}</span>
                      </div>
                    )}

                    {deleteConfirmation}

                    {/* Workspaces List (min 48px touch targets) */}
                    <div className="flex flex-col gap-2 overflow-y-auto max-h-[45vh] pr-0.5">
                      {profiles.map((profile) => {
                        const isActive = profile.id === activeProfileId
                        const isEditing = editingProfileId === profile.id

                        if (isEditing) {
                          return (
                            <div
                              key={profile.id}
                              className="p-3 rounded-xl bg-zinc-950/90 border border-zinc-800 space-y-2.5"
                            >
                              <input
                                autoFocus
                                type="text"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                maxLength={50}
                                className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-100 outline-none"
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') void handleSaveEdit(undefined, profile.id)
                                  if (e.key === 'Escape') handleCancelEdit()
                                }}
                              />
                              <div className="flex items-center justify-between pt-1">
                                <div className="flex items-center gap-1.5">
                                  {PROFILE_COLORS.slice(0, 6).map((c) => {
                                    const isSelected = editColor.toLowerCase() === c.hex.toLowerCase()
                                    return (
                                      <button
                                        key={c.hex}
                                        type="button"
                                        onClick={() => setEditColor(c.hex)}
                                        className={cn(
                                          'w-5 h-5 rounded-full transition-transform cursor-pointer',
                                          isSelected ? 'ring-2 ring-white scale-110' : 'opacity-70 hover:opacity-100'
                                        )}
                                        style={{ backgroundColor: c.hex }}
                                      />
                                    )
                                  })}
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={handleCancelEdit}
                                    className="text-xs text-zinc-400 hover:text-zinc-200 px-2 py-1 cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => void handleSaveEdit(e, profile.id)}
                                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-zinc-950 hover:bg-zinc-200 cursor-pointer"
                                  >
                                    Save
                                  </button>
                                </div>
                              </div>
                            </div>
                          )
                        }

                        return (
                          <div
                            key={profile.id}
                            onClick={() => handleSelectProfile(profile.id)}
                            className={cn(
                              'flex items-center justify-between min-h-[48px] px-3.5 py-2.5 rounded-xl text-sm transition-all cursor-pointer',
                              isActive
                                ? 'border border-zinc-700 bg-zinc-800/60 text-zinc-100 shadow-sm font-medium'
                                : 'border border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/40'
                            )}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className="w-3 h-3 rounded-full shrink-0 shadow-sm"
                                style={{ backgroundColor: profile.color || '#38bdf8' }}
                              />
                              <div className="flex flex-col min-w-0">
                                <span className="text-sm font-medium text-zinc-100 truncate">
                                  {profile.name}
                                </span>
                                {isActive && (
                                  <span className="text-[10px] text-emerald-400">
                                    Current workspace
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {isActive && (
                                <Check size={16} className="text-sky-400 mr-1" />
                              )}

                              <button
                                type="button"
                                onClick={(e) => handleStartEdit(e, profile)}
                                className="min-w-[36px] min-h-[36px] flex items-center justify-center p-1 hover:text-zinc-100 text-zinc-500 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
                                title={`Rename ${profile.name}`}
                                aria-label={`Rename ${profile.name}`}
                              >
                                <Edit3 size={14} />
                              </button>

                              {profiles.length > 1 && (
                                <button
                                  type="button"
                                  onClick={(e) => void handleAskDelete(e, profile)}
                                  className="min-w-[36px] min-h-[36px] flex items-center justify-center p-1 hover:text-rose-400 text-zinc-500 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
                                  title={`Delete ${profile.name}`}
                                  aria-label={`Delete ${profile.name}`}
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>

                    {/* Dedicated + New Workspace Action Row */}
                    {!isCreating ? (
                      <button
                        type="button"
                        onClick={handleStartCreate}
                        className="mt-2 w-full min-h-[48px] flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-zinc-700/80 text-zinc-300 hover:text-white hover:bg-zinc-800/40 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <Plus size={15} />
                        <span>Create New Workspace</span>
                      </button>
                    ) : (
                      <div className="mt-2 p-3 rounded-xl bg-zinc-950/90 border border-zinc-800 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-zinc-300">
                            New Workspace
                          </span>
                          <button
                            type="button"
                            onClick={handleCancelCreate}
                            className="text-zinc-500 hover:text-zinc-300 p-1 cursor-pointer"
                          >
                            <X size={14} />
                          </button>
                        </div>

                        <input
                          autoFocus
                          type="text"
                          value={newName}
                          onChange={(e) => setNewName(e.target.value)}
                          maxLength={50}
                          placeholder="e.g. Side Project, Client A"
                          className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none focus:border-zinc-500"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void handleSaveCreate()
                            if (e.key === 'Escape') handleCancelCreate()
                          }}
                        />

                        {/* Swatches */}
                        <div className="flex items-center justify-between gap-1 pt-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {PROFILE_COLORS.slice(0, 6).map((c) => {
                              const isSelected = newColor.toLowerCase() === c.hex.toLowerCase()
                              return (
                                <button
                                  key={c.hex}
                                  type="button"
                                  onClick={() => setNewColor(c.hex)}
                                  className={cn(
                                    'w-5 h-5 rounded-full transition-transform cursor-pointer',
                                    isSelected ? 'ring-2 ring-white scale-110' : 'opacity-70 hover:opacity-100'
                                  )}
                                  style={{ backgroundColor: c.hex }}
                                  title={c.name}
                                />
                              )
                            })}
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={handleCancelCreate}
                              className="px-2.5 py-1 text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveCreate}
                              disabled={!newName.trim()}
                              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-white text-zinc-950 hover:bg-zinc-200 disabled:opacity-40 cursor-pointer"
                            >
                              Add
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Footer Settings Row */}
                    <div className="mt-4 pt-3 border-t border-zinc-800">
                      <button
                        type="button"
                        onClick={() => {
                          handleClose()
                          onOpenSettings?.()
                        }}
                        className="w-full min-h-[48px] flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60 transition-colors cursor-pointer"
                      >
                        <Sliders size={14} className="text-zinc-500" />
                        <span>Workspace Settings…</span>
                      </button>
                    </div>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>
          </div>,
          document.body
        )}
    </div>
  )
}
