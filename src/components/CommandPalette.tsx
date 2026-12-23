// src/components/CommandPalette.tsx — Cmd+K spotlight modal using cmdk

import { useEffect, useCallback, useState } from 'react'
import { Command } from 'cmdk'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Search, Plus, Flame, CalendarDays, Users, Inbox,
  Download, Upload, X, FolderPlus, Settings, Sliders, HardDrive
} from 'lucide-react'
import { type Quadrant, QUADRANT_META, type Collection } from '@/db'
import { useTasks } from '@/hooks/useTasks'
import { type SettingsTab } from './settings/SettingsModal'
import { cn } from '@/lib/utils'

interface CommandPaletteProps {
  isOpen: boolean
  profileId: string
  onClose: () => void
  onCreateTask: (quadrant: Quadrant, title: string) => Promise<void>
  onExport: () => void
  onImport: () => void
  collections: Collection[]
  onSelectCollection: (id: string | null) => void
  onAddCollection?: () => void
  onOpenSettings?: (tab?: SettingsTab) => void
}

const QUADRANT_ICONS: Record<Quadrant, React.FC<{ size?: number }>> = {
  q1: ({ size }) => <Flame size={size} />,
  q2: ({ size }) => <CalendarDays size={size} />,
  q3: ({ size }) => <Users size={size} />,
  q4: ({ size }) => <Inbox size={size} />,
}

export function CommandPalette({
  isOpen,
  profileId,
  onClose,
  onCreateTask,
  onExport,
  onImport,
  collections,
  onSelectCollection,
  onAddCollection,
  onOpenSettings,
}: CommandPaletteProps) {
  const [search, setSearch] = useState('')
  const [createMode, setCreateMode] = useState<Quadrant | null>(null)
  const [createTitle, setCreateTitle] = useState('')

  const { tasks } = useTasks({ profileId })

  // Reset state on close
  useEffect(() => {
    if (!isOpen) {
      setSearch('')
      setCreateMode(null)
      setCreateTitle('')
    }
  }, [isOpen])

  const handleCreateInQuadrant = useCallback(
    async (quadrant: Quadrant) => {
      if (createMode === quadrant && createTitle.trim()) {
        await onCreateTask(quadrant, createTitle.trim())
        onClose()
      } else {
        setCreateMode(quadrant)
        setCreateTitle('')
      }
    },
    [createMode, createTitle, onCreateTask, onClose]
  )

  const filteredTasks = search.length > 1
    ? tasks.filter((t) =>
        t.title.toLowerCase().includes(search.toLowerCase()) ||
        t.tags?.some((tag) => tag.toLowerCase().includes(search.toLowerCase()))
      ).slice(0, 8)
    : []

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden
          />

          {/* Panel */}
          <motion.div
            key="panel"
            initial={{ opacity: 0, scale: 0.97, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -12 }}
            transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
            className={cn(
              'fixed inset-x-0 z-50 mx-auto top-[15vh]',
              'w-full max-w-[600px] px-4'
            )}
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
          >
            <div className="bg-[#1c1c1f] rounded-xl border border-[#27272a] shadow-2xl overflow-hidden">

              {/* Create task sub-mode */}
              {createMode ? (
                <div className="flex items-center px-4 py-3 border-b border-[#27272a] gap-3">
                  <div
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: QUADRANT_META[createMode].accent }}
                  />
                  <input
                    autoFocus
                    value={createTitle}
                    onChange={(e) => setCreateTitle(e.target.value)}
                    onKeyDown={async (e) => {
                      if (e.key === 'Enter' && createTitle.trim()) {
                        await onCreateTask(createMode, createTitle.trim())
                        onClose()
                      }
                      if (e.key === 'Escape') {
                        setCreateMode(null)
                      }
                    }}
                    placeholder={`Task title for "${QUADRANT_META[createMode].label}"…`}
                    className="flex-1 bg-transparent text-[15px] text-on-surface outline-none placeholder-zinc-600"
                    aria-label="New task title"
                    maxLength={255}
                  />
                  <button
                    onClick={() => setCreateMode(null)}
                    className="text-zinc-500 hover:text-zinc-300 p-0.5 rounded cursor-pointer"
                    aria-label="Cancel"
                  >
                    <X size={14} />
                  </button>
                  <kbd className="text-[10px] font-mono bg-[#27272a] px-1.5 py-0.5 rounded text-zinc-400">
                    ↵
                  </kbd>
                </div>
              ) : (
                <Command shouldFilter={false}>
                  {/* Search input */}
                  <div className="flex items-center px-4 py-3 border-b border-[#27272a] gap-3">
                    <Search size={16} className="text-zinc-500 shrink-0" />
                    <Command.Input
                      value={search}
                      onValueChange={setSearch}
                      placeholder="Search tasks, boards, or commands…"
                      className="flex-1 bg-transparent text-[15px] text-on-surface outline-none placeholder-zinc-600"
                      aria-label="Search or run commands"
                    />
                    <kbd className="text-[10px] font-mono bg-[#27272a] px-1.5 py-0.5 rounded text-zinc-400">
                      ESC
                    </kbd>
                  </div>

                  <Command.List className="max-h-[380px] overflow-y-auto p-2 scrollbar-kanso">
                    <Command.Empty className="py-8 text-center text-[13px] text-zinc-600">
                      No results found
                    </Command.Empty>

                    {/* Task search results */}
                    {filteredTasks.length > 0 && (
                      <Command.Group heading="Tasks">
                        {filteredTasks.map((task) => {
                          const Icon = QUADRANT_ICONS[task.quadrant]
                          const meta = QUADRANT_META[task.quadrant]
                          return (
                            <Command.Item
                              key={task.id}
                              value={task.id}
                              onSelect={() => onClose()}
                              className="cursor-pointer"
                            >
                              <Icon size={14} />
                              <span className="flex-1 truncate">{task.title}</span>
                              <span
                                className="text-[10px] px-1.5 py-0.5 rounded"
                                style={{
                                  backgroundColor: meta.accentLight,
                                  color: meta.accent,
                                }}
                              >
                                {meta.label}
                              </span>
                            </Command.Item>
                          )
                        })}
                      </Command.Group>
                    )}

                    {/* Create task actions */}
                    {!search && (
                      <Command.Group heading="Create Task">
                        {(['q1', 'q2', 'q3', 'q4'] as Quadrant[]).map((q) => {
                          const meta = QUADRANT_META[q]
                          const Icon = QUADRANT_ICONS[q]
                          return (
                            <Command.Item
                              key={q}
                              value={`create-${q}`}
                              onSelect={() => { void handleCreateInQuadrant(q) }}
                              className="cursor-pointer"
                            >
                              <Plus size={14} />
                              <span>New task in &ldquo;{meta.label}&rdquo;</span>
                              <Icon size={12} />
                            </Command.Item>
                          )
                        })}
                      </Command.Group>
                    )}

                    {/* Settings & System Actions */}
                    {!search && onOpenSettings && (
                      <Command.Group heading="Settings & Preferences">
                        <Command.Item
                          value="open-settings"
                          onSelect={() => {
                            onClose()
                            onOpenSettings()
                          }}
                          className="cursor-pointer"
                        >
                          <Settings size={14} />
                          <span>Open Workspace Settings</span>
                        </Command.Item>
                        <Command.Item
                          value="open-storage"
                          onSelect={() => {
                            onClose()
                            onOpenSettings('storage')
                          }}
                          className="cursor-pointer"
                        >
                          <HardDrive size={14} />
                          <span>Storage & Health Diagnostics</span>
                        </Command.Item>
                        <Command.Item
                          value="open-preferences"
                          onSelect={() => {
                            onClose()
                            onOpenSettings('preferences')
                          }}
                          className="cursor-pointer"
                        >
                          <Sliders size={14} />
                          <span>Preferences & Keyboard Shortcuts</span>
                        </Command.Item>
                      </Command.Group>
                    )}

                    {/* Collections */}
                    {!search && (
                      <Command.Group heading="Collections">
                        {onAddCollection && (
                          <Command.Item
                            value="create-new-collection"
                            onSelect={() => {
                              onClose()
                              onAddCollection()
                            }}
                            className="cursor-pointer"
                          >
                            <FolderPlus size={14} className="text-zinc-400" />
                            <span>Create new collection…</span>
                          </Command.Item>
                        )}
                        <Command.Item
                          value="collection-all"
                          onSelect={() => { onSelectCollection(null); onClose() }}
                          className="cursor-pointer"
                        >
                          <div className="w-2 h-2 rounded-full bg-zinc-500" />
                          All tasks
                        </Command.Item>
                        {collections.map((col) => (
                          <Command.Item
                            key={col.id}
                            value={`collection-${col.slug}`}
                            onSelect={() => { onSelectCollection(col.id); onClose() }}
                            className="cursor-pointer"
                          >
                            <div
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: col.color }}
                            />
                            {col.name}
                          </Command.Item>
                        ))}
                      </Command.Group>
                    )}

                    {/* Data actions */}
                    {!search && (
                      <Command.Group heading="Data & Portability">
                        <Command.Item
                          value="export-json"
                          onSelect={() => { onExport(); onClose() }}
                          className="cursor-pointer"
                        >
                          <Download size={14} />
                          Export as JSON Backup
                        </Command.Item>
                        <Command.Item
                          value="import-json"
                          onSelect={() => { onImport(); onClose() }}
                          className="cursor-pointer"
                        >
                          <Upload size={14} />
                          Import JSON backup
                        </Command.Item>
                      </Command.Group>
                    )}
                  </Command.List>
                </Command>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
