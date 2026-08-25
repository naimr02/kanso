// src/components/layout/NavigationRail.tsx — Refactored Navigation Sidebar with off-canvas mobile drawer & swipe gestures

import { useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutGrid,
  Settings,
  ChevronLeft,
  Plus,
  MoreHorizontal,
  X,
  Folder,
} from 'lucide-react'
import { type Collection } from '@/db'
import { useActiveProfile } from '@/hooks/useActiveProfile'
import { useSaveStatus } from '@/hooks/useSaveStatus'
import { type SettingsTab } from '@/components/settings/SettingsModal'
import { cn } from '@/lib/utils'

export interface NavigationRailProps {
  isExpanded: boolean
  onToggle: () => void
  collections: Collection[]
  activeCollectionId: string | null
  onSelectCollection: (id: string | null) => void
  onAddCollection?: () => void
  onEditCollection?: (collection: Collection) => void
  onOpenSettings?: (tab?: SettingsTab) => void
  isMobileOpen?: boolean
  onCloseMobile?: () => void
}

export function NavigationRail({
  isExpanded,
  onToggle,
  collections,
  activeCollectionId,
  onSelectCollection,
  onAddCollection,
  onEditCollection,
  onOpenSettings,
  isMobileOpen = false,
  onCloseMobile,
}: NavigationRailProps) {
  const { activeProfile } = useActiveProfile()
  const saveStatus = useSaveStatus()

  // ── Escape Key Listener to dismiss mobile drawer ──────────────────────────
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isMobileOpen) {
        e.preventDefault()
        onCloseMobile?.()
      }
    },
    [isMobileOpen, onCloseMobile]
  )

  useEffect(() => {
    if (isMobileOpen) {
      document.addEventListener('keydown', handleKeyDown)
      return () => document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isMobileOpen, handleKeyDown])

  return (
    <>
      {/* ──────────────────────────────────────────────────────────────────────────
          1. MOBILE OFF-CANVAS DRAWER (< 768px)
         ────────────────────────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {isMobileOpen && (
          <div className="md:hidden fixed inset-0 z-50 overflow-hidden">
            {/* Dimming Backdrop Overlay with Framer Motion Fade */}
            <motion.div
              key="mobile-nav-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40"
              onClick={onCloseMobile}
              aria-hidden="true"
            />

            {/* Off-canvas Drawer Panel with Swipe-to-Dismiss Gesture */}
            <motion.aside
              key="mobile-nav-drawer"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              drag="x"
              dragConstraints={{ left: -320, right: 0 }}
              dragElastic={{ left: 0.1, right: 0 }}
              onDragEnd={(_e, { offset, velocity }) => {
                // Dismiss if swiped left more than 60px or flicked left
                if (offset.x < -60 || velocity.x < -300) {
                  onCloseMobile?.()
                }
              }}
              className={cn(
                'fixed inset-y-0 left-0 z-50',
                'w-[85vw] max-w-[320px] bg-zinc-950 border-r border-zinc-800/80 p-5 shadow-2xl',
                'flex flex-col justify-between text-zinc-100 overflow-y-auto',
                'pt-[max(1.25rem,env(safe-area-inset-top))]',
                'pb-[max(1rem,env(safe-area-inset-bottom))]'
              )}
              role="dialog"
              aria-modal="true"
              aria-label="Navigation drawer"
            >
              {/* Top & Navigation Body */}
              <div className="flex flex-col gap-4">
                {/* Header: Logo & 44x44px Tap Target Close Button */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <img
                      src="/kanso-logo.svg"
                      alt="Kanso Logo"
                      className="w-6 h-6 rounded shrink-0 shadow-sm"
                    />
                    <span className="font-bold text-sm tracking-widest text-zinc-100">
                      KANSO
                    </span>
                    <span className="text-[10px] font-mono text-zinc-500 bg-zinc-900 border border-zinc-800 px-1.5 py-0.5 rounded">
                      簡素
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={onCloseMobile}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center -mr-2 text-zinc-400 hover:text-zinc-100 active:scale-95 transition-transform cursor-pointer rounded-lg hover:bg-zinc-800/60"
                    aria-label="Close navigation drawer"
                  >
                    <X size={20} />
                  </button>
                </div>

                {/* Active Workspace Profile Badge */}
                <div className="p-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800/80 flex items-center gap-2.5">
                  <div
                    className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 shadow-sm border border-white/10"
                    style={{
                      backgroundColor: `${activeProfile.color || '#38bdf8'}20`,
                      color: activeProfile.color || '#38bdf8',
                    }}
                  >
                    {activeProfile.avatarInitials || 'W'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-zinc-200 truncate">
                      {activeProfile.name}
                    </div>
                    <div className="text-[10px] text-zinc-500">Active Workspace</div>
                  </div>
                  <span
                    className="w-2 h-2 rounded-full shrink-0 shadow-sm"
                    style={{ backgroundColor: activeProfile.color || '#38bdf8' }}
                  />
                </div>

                {/* Root Workspace Item: All Tasks (h-11 touch target) */}
                <button
                  type="button"
                  onClick={() => {
                    onSelectCollection(null)
                    onCloseMobile?.()
                  }}
                  className={cn(
                    'w-full h-11 flex items-center gap-3 px-3.5 rounded-lg text-sm font-medium transition-all cursor-pointer',
                    activeCollectionId === null
                      ? 'bg-zinc-900 border border-zinc-700/60 text-zinc-100 shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/40'
                  )}
                >
                  <LayoutGrid size={18} className="text-zinc-400 shrink-0" />
                  <span>All Tasks</span>
                </button>

                {/* Collections Section Header & Actions */}
                <div className="flex flex-col gap-1 pt-1">
                  <div className="flex items-center justify-between px-1 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    <span className="flex items-center gap-1.5">
                      <Folder size={12} /> Collections
                    </span>
                    {onAddCollection && (
                      <button
                        type="button"
                        onClick={() => {
                          onCloseMobile?.()
                          onAddCollection()
                        }}
                        className="text-zinc-400 hover:text-white p-1 rounded-md transition-colors flex items-center gap-1 cursor-pointer min-h-[32px] px-2 hover:bg-zinc-800/60"
                        aria-label="Add collection"
                      >
                        <Plus size={13} />
                        <span className="text-[10px]">New</span>
                      </button>
                    )}
                  </div>

                  {/* Collections List (h-11 items with gap-3 layout) */}
                  <div className="flex flex-col gap-1.5 max-h-[40vh] overflow-y-auto scrollbar-none">
                    {collections.length === 0 ? (
                      <div className="px-3 py-4 text-xs text-zinc-600 text-center">
                        No custom collections yet
                      </div>
                    ) : (
                      collections.map((col) => {
                        const isActive = activeCollectionId === col.id
                        return (
                          <div
                            key={col.id}
                            className={cn(
                              'group/col-item flex items-center justify-between h-11 px-3.5 rounded-lg transition-all',
                              isActive
                                ? 'bg-zinc-900 border border-zinc-700/60 text-zinc-100 shadow-sm font-medium'
                                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/40'
                            )}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                onSelectCollection(col.id)
                                onCloseMobile?.()
                              }}
                              className="flex items-center gap-2.5 flex-1 min-w-0 text-left h-full cursor-pointer"
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm"
                                style={{ backgroundColor: col.color || '#38bdf8' }}
                              />
                              <span className="text-sm truncate">{col.name}</span>
                            </button>

                            {onEditCollection && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  onCloseMobile?.()
                                  onEditCollection(col)
                                }}
                                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-zinc-500 hover:text-zinc-200 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
                                aria-label={`Edit collection ${col.name}`}
                              >
                                <MoreHorizontal size={15} />
                              </button>
                            )}
                          </div>
                        )
                      })
                    )}
                  </div>
                </div>
              </div>

              {/* Mobile Footer Section (IndexedDB Health Pill + Settings Button) */}
              <div className="flex flex-col gap-3 pt-4 border-t border-zinc-800/80">
                {/* Health & Storage Pill */}
                <div
                  className="px-3.5 py-2 bg-zinc-900/80 rounded-lg border border-zinc-800 flex items-center justify-between text-xs text-zinc-400 select-none shadow-sm cursor-default"
                  title={saveStatus.tooltipText}
                  aria-label={`Task save status: ${saveStatus.statusLabel}`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        'w-2 h-2 rounded-full shrink-0 transition-colors',
                        saveStatus.dotColorClass
                      )}
                    />
                    <span className="text-xs font-medium text-zinc-300">
                      {saveStatus.statusLabel}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-zinc-500">IndexedDB</span>
                </div>

                {/* Settings Button (h-11 tap target) */}
                <button
                  type="button"
                  onClick={() => {
                    onCloseMobile?.()
                    onOpenSettings?.('data')
                  }}
                  className="w-full h-11 flex items-center gap-3 px-3.5 rounded-lg text-sm font-medium text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/60 border border-transparent hover:border-zinc-800 transition-all cursor-pointer"
                >
                  <Settings size={18} className="text-zinc-400 shrink-0" />
                  <span>Workspace Settings</span>
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* ──────────────────────────────────────────────────────────────────────────
          2. DESKTOP COLLAPSIBLE NAVIGATION RAIL (>= 768px)
         ────────────────────────────────────────────────────────────────────────── */}
      <motion.nav
        animate={{ width: isExpanded ? 240 : 56 }}
        transition={{ duration: 0.22, ease: [0.4, 0, 0.2, 1] }}
        className={cn(
          'hidden md:flex flex-col h-screen sticky left-0 top-0',
          'border-r border-[#27272a] bg-[#09090b] shrink-0 overflow-hidden'
        )}
        aria-label="Navigation rail"
      >
        {/* ── Top section ── */}
        <div className="flex flex-col pt-6 pb-4 flex-1 min-h-0">
          {/* Logo + title + collapse toggle */}
          <div
            className={cn(
              'flex items-center mb-10 px-4',
              isExpanded ? 'justify-between' : 'justify-center'
            )}
          >
            {isExpanded ? (
              <>
                <div className="flex items-center gap-2.5">
                  <img src="/kanso-logo.svg" alt="Kanso Logo" className="w-5 h-5 rounded shrink-0" />
                  <span className="font-bold text-sm tracking-widest text-on-surface">
                    KANSO
                  </span>
                </div>
                <button
                  onClick={onToggle}
                  className="text-zinc-500 hover:text-on-surface p-1 rounded transition-colors cursor-pointer"
                  aria-label="Collapse sidebar (hotkey [)"
                  title="Collapse sidebar ([)"
                >
                  <ChevronLeft size={16} />
                </button>
              </>
            ) : (
              <button
                onClick={onToggle}
                className="text-zinc-500 hover:text-on-surface p-1 rounded transition-colors cursor-pointer"
                aria-label="Expand sidebar (hotkey [)"
                title="Expand sidebar ([)"
              >
                <img src="/kanso-logo.svg" alt="Kanso Logo" className="w-6 h-6 rounded shrink-0" />
              </button>
            )}
          </div>

          {/* All Tasks — workspace root */}
          <div className="px-2 mb-2">
            <button
              onClick={() => onSelectCollection(null)}
              className={cn(
                'flex items-center gap-3 rounded-lg text-sm transition-colors duration-150 cursor-pointer w-full',
                isExpanded ? 'px-3 py-2' : 'w-10 h-10 justify-center mx-auto',
                activeCollectionId === null
                  ? 'bg-[#18181b] text-on-surface font-medium'
                  : 'text-zinc-400 hover:text-on-surface hover:bg-[#18181b]/50'
              )}
              title="All Tasks"
            >
              <LayoutGrid size={18} className="shrink-0 text-zinc-400" />
              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.span
                    key="all-label"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="truncate text-[13px]"
                  >
                    All Tasks
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          </div>

          {/* Collections header */}
          <AnimatePresence initial={false}>
            {isExpanded && (
              <motion.div
                key="collections-header"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex items-center justify-between px-5 pt-4 pb-2"
              >
                <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Collections
                </span>
                {onAddCollection && (
                  <button
                    onClick={onAddCollection}
                    className="text-zinc-500 hover:text-on-surface transition-colors cursor-pointer"
                    aria-label="Add collection"
                    title="New collection"
                  >
                    <Plus size={14} />
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Collections list */}
          <div className="flex flex-col gap-0.5 px-2 overflow-y-auto flex-1 min-h-0 scrollbar-none">
            {collections.map((col) => (
              <div key={col.id} className="relative group/col-row flex items-center">
                <button
                  onClick={() => onSelectCollection(col.id)}
                  className={cn(
                    'flex items-center gap-2.5 rounded-lg text-sm transition-colors duration-150 cursor-pointer w-full text-left',
                    isExpanded ? 'px-3 py-1.5' : 'w-10 h-10 justify-center mx-auto',
                    activeCollectionId === col.id
                      ? 'bg-[#18181b] text-on-surface font-medium'
                      : 'text-zinc-400 hover:text-on-surface hover:bg-[#18181b]/50'
                  )}
                  title={col.name}
                >
                  {/* Color Dot */}
                  <div
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: col.color }}
                  />

                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.span
                        key="col-label"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="truncate text-[13px] flex-1"
                      >
                        {col.name}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </button>

                {/* Edit collection button (visible on hover) */}
                {isExpanded && onEditCollection && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onEditCollection(col)
                    }}
                    className="absolute right-2 opacity-0 group-hover/col-row:opacity-100 p-1 hover:bg-zinc-700/60 rounded text-zinc-400 hover:text-zinc-200 transition-opacity cursor-pointer"
                    title={`Edit ${col.name}`}
                    aria-label={`Edit ${col.name}`}
                  >
                    <MoreHorizontal size={13} />
                  </button>
                )}
              </div>
            ))}

            {/* Collapsed view add button */}
            {!isExpanded && onAddCollection && (
              <button
                onClick={onAddCollection}
                className="w-10 h-10 rounded-lg flex items-center justify-center text-zinc-500 hover:text-zinc-200 hover:bg-[#18181b] transition-colors cursor-pointer mt-1"
                aria-label="Add new collection"
                title="Add new collection"
              >
                <Plus size={16} />
              </button>
            )}
          </div>
        </div>

        {/* ── Bottom section ── */}
        <div className={cn('flex flex-col px-2 pb-4 gap-2', !isExpanded && 'items-center')}>
          {/* Real-time Task Saving Progress Indicator */}
          <AnimatePresence initial={false}>
            {isExpanded ? (
              <motion.div
                key="save-status-expanded"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="mx-1 px-3 py-1.5 bg-[#18181b] rounded-full border border-[#27272a] flex items-center justify-center gap-2 select-none w-[calc(100%-8px)] shadow-sm cursor-default"
                title={saveStatus.tooltipText}
                aria-label={`Task save status: ${saveStatus.statusLabel}`}
              >
                <div
                  className={cn(
                    'w-1.5 h-1.5 rounded-full shrink-0 transition-colors',
                    saveStatus.dotColorClass
                  )}
                />
                <span className="text-[11px] text-zinc-300 font-medium tracking-tight">
                  {saveStatus.statusLabel}
                </span>
              </motion.div>
            ) : (
              <motion.div
                key="save-status-collapsed"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="w-10 h-6 flex items-center justify-center rounded-full mb-1 select-none cursor-default"
                title={`${saveStatus.statusLabel}: ${saveStatus.tooltipText}`}
                aria-label={`Task save status: ${saveStatus.statusLabel}`}
              >
                <div
                  className={cn(
                    'w-2 h-2 rounded-full transition-colors',
                    saveStatus.dotColorClass
                  )}
                />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Keyboard hint (expanded only) */}
          <AnimatePresence initial={false}>
            {isExpanded && (
              <motion.p
                key="hint"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="text-center text-[11px] text-zinc-600"
              >
                Press{' '}
                <kbd className="bg-[#27272a] px-1 py-0.5 rounded text-zinc-400 font-mono text-[10px]">
                  C
                </kbd>{' '}
                to create
              </motion.p>
            )}
          </AnimatePresence>

          {/* Settings button */}
          <button
            onClick={() => onOpenSettings?.()}
            className={cn(
              'flex items-center gap-2 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-[#18181b] transition-colors duration-150 cursor-pointer',
              isExpanded ? 'w-full px-3 py-2' : 'w-10 h-10 justify-center'
            )}
            aria-label="Settings"
            title="Settings"
          >
            <Settings size={18} />
            <AnimatePresence initial={false}>
              {isExpanded && (
                <motion.span
                  key="label"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-[13px]"
                >
                  Settings
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        </div>
      </motion.nav>
    </>
  )
}
