// src/components/layout/ProfilePopover.tsx — Profile & Workspace Switcher Popover

import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Check,
  Plus,
  Sliders,
  X,
  Edit3,
  Trash2,
  AlertCircle,
} from 'lucide-react'
import { type Profile } from '@/db'
import { useActiveProfile, PRIMARY_PROFILE_COLORS, computeAvatarInitials } from '@/hooks/useActiveProfile'
import { useTasks } from '@/hooks/useTasks'
import { cn } from '@/lib/utils'

export interface ProfilePopoverProps {
  onOpenSettings?: () => void
}

export function ProfilePopover({ onOpenSettings }: ProfilePopoverProps) {
  const [isOpen, setIsOpen] = useState(false)
  const popoverRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  const {
    profiles,
    activeProfile,
    activeProfileId,
    setActiveProfileId,
    createProfile,
    updateProfile,
    deleteProfile,
  } = useActiveProfile()

  const { tasks } = useTasks({ profileId: activeProfileId })

  // Creation State
  const [isCreating, setIsCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [newColor, setNewColor] = useState('#38bdf8')

  // Edit State
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editColor, setEditColor] = useState('#38bdf8')

  // Error State
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // Close on click outside
  useEffect(() => {
    if (!isOpen) return

    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node) &&
        triggerRef.current &&
        !triggerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false)
        setIsCreating(false)
        setEditingProfileId(null)
        setErrorMessage(null)
      }
    }

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false)
        setIsCreating(false)
        setEditingProfileId(null)
        setErrorMessage(null)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('touchstart', handleClickOutside)
    document.addEventListener('keydown', handleEscape)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('touchstart', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [isOpen])

  const handleToggle = () => {
    setIsOpen((prev) => !prev)
    setIsCreating(false)
    setEditingProfileId(null)
    setErrorMessage(null)
  }

  const handleSelectProfile = (id: string) => {
    setActiveProfileId(id)
    setIsOpen(false)
    setErrorMessage(null)
  }

  // Create Workspace
  const handleStartCreate = (e: React.MouseEvent) => {
    e.stopPropagation()
    setIsCreating(true)
    setEditingProfileId(null)
    setNewName('')
    const defaultColor =
      PRIMARY_PROFILE_COLORS[profiles.length % PRIMARY_PROFILE_COLORS.length]?.hex || '#38bdf8'
    setNewColor(defaultColor)
    setErrorMessage(null)
  }

  const handleCancelCreate = () => {
    setIsCreating(false)
    setNewName('')
    setErrorMessage(null)
  }

  const handleSaveCreate = async () => {
    const trimmed = newName.trim()
    if (!trimmed) {
      setErrorMessage('Workspace name cannot be empty')
      return
    }

    try {
      await createProfile(trimmed, newColor)
      setIsCreating(false)
      setNewName('')
      setIsOpen(false)
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to create workspace')
    }
  }

  // Edit Workspace
  const handleStartEdit = (e: React.MouseEvent, profile: Profile) => {
    e.stopPropagation()
    setEditingProfileId(profile.id)
    setEditName(profile.name)
    setEditColor(profile.color || '#38bdf8')
    setIsCreating(false)
    setErrorMessage(null)
  }

  const handleCancelEdit = () => {
    setEditingProfileId(null)
    setEditName('')
    setErrorMessage(null)
  }

  const handleSaveEdit = async (id: string) => {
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

  // Delete Workspace
  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    if (profiles.length <= 1) {
      setErrorMessage('Cannot delete the last remaining workspace')
      return
    }

    try {
      await deleteProfile(id)
      setErrorMessage(null)
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to delete workspace')
    }
  }

  const initials = activeProfile.avatarInitials || computeAvatarInitials(activeProfile.name)

  return (
    <div className="relative inline-block text-left">
      {/* TopBar Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        className={cn(
          'w-7 h-7 rounded-lg border transition-all flex items-center justify-center cursor-pointer relative',
          isOpen
            ? 'border-zinc-500 bg-zinc-800 text-white shadow-sm'
            : 'border-zinc-800 bg-zinc-900/90 hover:border-zinc-600 text-zinc-300 hover:text-white'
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

      {/* Floating Popover Card */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            ref={popoverRef}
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
                {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}
              </span>
            </div>

            {/* Error Notification */}
            {errorMessage && (
              <div className="mx-2 mt-2 p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[11px] flex items-center gap-1.5">
                <AlertCircle size={12} className="shrink-0" />
                <span className="truncate">{errorMessage}</span>
              </div>
            )}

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
                      className="text-zinc-500 hover:text-zinc-300"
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
                      {PRIMARY_PROFILE_COLORS.slice(0, 5).map((c) => {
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
                          if (e.key === 'Enter') void handleSaveEdit(profile.id)
                          if (e.key === 'Escape') handleCancelEdit()
                        }}
                      />
                      <div className="flex items-center justify-between pt-1">
                        <div className="flex items-center gap-1">
                          {PRIMARY_PROFILE_COLORS.slice(0, 5).map((c) => {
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
                            onClick={() => void handleSaveEdit(profile.id)}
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
                          onClick={(e) => void handleDelete(e, profile.id)}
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
                  setIsOpen(false)
                  onOpenSettings?.()
                }}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Sliders size={13} className="text-zinc-500" />
                  <span>Workspace Settings…</span>
                </div>
                <kbd className="font-mono text-[10px] bg-zinc-800 px-1 py-0.5 rounded text-zinc-500">
                  Esc
                </kbd>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
