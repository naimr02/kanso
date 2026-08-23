// src/components/NavRail.tsx — Collapsible navigation rail with collection list and real-time task save progress

import { motion, AnimatePresence } from 'framer-motion'
import { LayoutGrid, Settings, ChevronLeft, Plus, MoreHorizontal } from 'lucide-react'
import { type Collection } from '@/db'
import { useSaveStatus } from '@/hooks/useSaveStatus'
import { type SettingsTab } from './settings/SettingsModal'
import { cn } from '@/lib/utils'

interface NavRailProps {
  isExpanded: boolean
  onToggle: () => void
  collections: Collection[]
  activeCollectionId: string | null
  onSelectCollection: (id: string | null) => void
  onAddCollection?: () => void
  onEditCollection?: (collection: Collection) => void
  onOpenSettings?: (tab?: SettingsTab) => void
}

export function NavRail({
  isExpanded,
  onToggle,
  collections,
  activeCollectionId,
  onSelectCollection,
  onAddCollection,
  onEditCollection,
  onOpenSettings,
}: NavRailProps) {
  const saveStatus = useSaveStatus()

  return (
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
        {/* Real-time Task Saving Progress Indicator (non-clickable status indicator) */}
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
  )
}
