// src/components/settings/SettingsModal.tsx — Complete Settings Drawer / Modal for Project Kanso

import { useState, useCallback, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X,
  Database,
  HardDrive,
  FolderKanban,
  Sliders,
  CheckCircle2,
  ShieldCheck,
  ShieldAlert,
  RefreshCw,
  Command,
  Info,
} from 'lucide-react'
import { useStorageQuota } from '@/hooks/useStorageQuota'
import { usePreferences, type CompletedTaskVisibility } from '@/hooks/usePreferences'
import { CollectionManager } from './CollectionManager'
import { DataBackupTab } from './DataBackupTab'
import { cn } from '@/lib/utils'

export type SettingsTab = 'data' | 'storage' | 'collections' | 'preferences'

export interface SettingsModalProps {
  isOpen: boolean
  onClose: () => void
  initialTab?: SettingsTab
}

const TABS: { id: SettingsTab; label: string; icon: typeof Database }[] = [
  { id: 'data', label: 'Data & Backup', icon: Database },
  { id: 'storage', label: 'Storage & Health', icon: HardDrive },
  { id: 'collections', label: 'Collections', icon: FolderKanban },
  { id: 'preferences', label: 'Preferences & Shortcuts', icon: Sliders },
]

const KEYBOARD_SHORTCUTS = [
  { key: '⌘K / Ctrl+K', description: 'Global Spotlight & Command Palette' },
  { key: 'C', description: 'Quick Add Task Modal' },
  { key: '[', description: 'Toggle Navigation Rail' },
  { key: 'Esc', description: 'Close Modals / Dismiss Dialogs' },
  { key: '⌘Enter / Ctrl+Enter', description: 'Save & Submit in Modals' },
  { key: '1 - 4', description: 'Quick Add to Quadrants Q1–Q4' },
]

export function SettingsModal({
  isOpen,
  onClose,
  initialTab = 'data',
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab)

  // Synchronize activeTab whenever modal is opened or initialTab changes
  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab)
      setPersistenceFeedback(null)
    }
  }, [isOpen, initialTab])

  // Storage metrics
  const storage = useStorageQuota()
  const [isRequestingPersistence, setIsRequestingPersistence] = useState(false)
  const [persistenceFeedback, setPersistenceFeedback] = useState<{
    type: 'success' | 'info'
    message: string
  } | null>(null)

  // User preferences
  const { preferences, setCompletedTaskVisibility } = usePreferences()

  const handleTabChange = (tab: SettingsTab) => {
    setActiveTab(tab)
    setPersistenceFeedback(null)
  }

  const handleRequestPersistence = async () => {
    setIsRequestingPersistence(true)
    setPersistenceFeedback(null)
    try {
      const granted = await storage.requestPersistence()
      await storage.refresh()
      if (granted) {
        setPersistenceFeedback({
          type: 'success',
          message: 'Storage eviction protection is now active! Your local database is protected from automatic browser cleanups.',
        })
      } else {
        setPersistenceFeedback({
          type: 'info',
          message: 'Storage remains in best-effort mode. Browsers grant full persistence once Project Kanso is installed as a PWA, bookmarked, or frequently used.',
        })
      }
    } catch {
      setPersistenceFeedback({
        type: 'info',
        message: 'Storage persistence API is not supported in this browser context.',
      })
    } finally {
      setIsRequestingPersistence(false)
    }
  }

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onClose()
      }
    },
    [onClose]
  )

  if (typeof document === 'undefined' || !isOpen) return null

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
          onKeyDown={handleKeyDown}
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-modal-title"
        >
          {/* Backdrop */}
          <motion.div
            key="settings-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />

          {/* Modal Card */}
          <motion.div
            key="settings-modal-panel"
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 14 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className={cn(
              'relative z-10 w-full max-w-2xl',
              'bg-zinc-900 border border-zinc-800 rounded-xl shadow-2xl',
              'flex flex-col text-zinc-100 overflow-hidden max-h-[85vh]'
            )}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Bar / Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-300">
                  <Sliders size={15} />
                </div>
                <div>
                  <h2 id="settings-modal-title" className="text-sm font-semibold text-zinc-100">
                    Workspace Settings
                  </h2>
                  <p className="text-[11px] text-zinc-500">
                    Manage data portability, storage health, collections, and preferences.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="text-zinc-500 hover:text-zinc-300 p-1.5 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
                aria-label="Close settings"
              >
                <X size={17} />
              </button>
            </div>

            {/* Modal Body with Tab Navigation */}
            <div className="flex flex-col md:flex-row flex-1 min-h-0 overflow-hidden">
              {/* Left Tab Rail (Desktop) / Top Segmented (Mobile) */}
              <div className="w-full md:w-52 border-b md:border-b-0 md:border-r border-zinc-800 p-3 bg-zinc-950/40 shrink-0 flex md:flex-col gap-1 overflow-x-auto">
                {TABS.map((tab) => {
                  const Icon = tab.icon
                  const isActive = activeTab === tab.id
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => handleTabChange(tab.id)}
                      className={cn(
                        'relative flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-left cursor-pointer shrink-0 md:w-full transition-colors',
                        isActive
                          ? 'text-white'
                          : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60'
                      )}
                    >
                      {/* Active sliding tab indicator animation */}
                      {isActive && (
                        <motion.div
                          layoutId="active-settings-tab"
                          className="absolute inset-0 bg-zinc-800 rounded-lg border border-zinc-700/60 shadow-sm"
                          transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                        />
                      )}
                      <Icon size={14} className={cn('relative z-10 transition-colors', isActive ? 'text-white' : 'text-zinc-500')} />
                      <span className="relative z-10 truncate">{tab.label}</span>
                    </button>
                  )
                })}
              </div>

              {/* Tab Content Area with Smooth Page Transition */}
              <div className="flex-1 p-6 overflow-y-auto scrollbar-kanso">
                <AnimatePresence mode="wait" initial={false}>
                  {/* 1. Data & Backup Tab */}
                  {activeTab === 'data' && (
                    <motion.div
                      key="tab-data"
                      initial={{ opacity: 0, y: 8, filter: 'blur(2px)' }}
                      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                      exit={{ opacity: 0, y: -8, filter: 'blur(2px)' }}
                      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
                    >
                      <DataBackupTab />
                    </motion.div>
                  )}

                  {/* 2. Storage & Health Tab */}
                  {activeTab === 'storage' && (
                    <motion.div
                      key="tab-storage"
                      initial={{ opacity: 0, y: 8, filter: 'blur(2px)' }}
                      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                      exit={{ opacity: 0, y: -8, filter: 'blur(2px)' }}
                      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
                      className="space-y-6"
                    >
                      {/* Storage Metrics Header */}
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-sm font-medium text-zinc-200">Local Storage Metrics</h3>
                          <p className="text-xs text-zinc-500">
                            Client-side IndexedDB capacity reporting via Web Storage API.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void storage.refresh()}
                          className="p-1.5 rounded-md text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800 transition-colors cursor-pointer"
                          title="Refresh storage estimate"
                        >
                          <RefreshCw size={13} />
                        </button>
                      </div>

                      {/* Storage Progress Bar */}
                      <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-950/40 space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-zinc-400 font-medium">Used Space</span>
                          <span className="font-mono text-zinc-200">
                            {storage.usedMB} MB / {storage.quotaMB} MB ({storage.percentage}%)
                          </span>
                        </div>

                        <div className="w-full h-2 rounded-full bg-zinc-800 overflow-hidden">
                          <div
                            className={cn(
                              'h-full transition-all duration-300 rounded-full',
                              storage.isHealthy ? 'bg-emerald-400' : 'bg-amber-400'
                            )}
                            style={{ width: `${Math.max(1, storage.percentage)}%` }}
                          />
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-zinc-500">
                          <span>Database: KansoDB</span>
                          <span className="flex items-center gap-1.5">
                            <span
                              className={cn(
                                'w-2 h-2 rounded-full',
                                storage.isHealthy ? 'bg-emerald-400' : 'bg-amber-400'
                              )}
                            />
                            {storage.isHealthy ? 'Healthy Storage Level' : 'Storage Space Low'}
                          </span>
                        </div>
                      </div>

                      {/* Persistent Storage Request */}
                      <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-950/40 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {storage.isPersisted ? (
                              <ShieldCheck size={16} className="text-emerald-400 shrink-0" />
                            ) : (
                              <ShieldAlert size={16} className="text-amber-400 shrink-0" />
                            )}
                            <div>
                              <span className="text-xs font-semibold text-zinc-200">
                                Storage Eviction Protection
                              </span>
                              <p className="text-[11px] text-zinc-500">
                                {storage.isPersisted
                                  ? 'Your browser will not evict Kanso data when disk is low.'
                                  : 'Storage is currently best-effort and may be purged under disk pressure.'}
                              </p>
                            </div>
                          </div>

                          {!storage.isPersisted && (
                            <button
                              type="button"
                              onClick={() => void handleRequestPersistence()}
                              disabled={isRequestingPersistence}
                              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white text-zinc-950 hover:bg-zinc-200 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                            >
                              {isRequestingPersistence ? 'Requesting…' : 'Enable Persistence'}
                            </button>
                          )}
                        </div>

                        {/* Persistence Feedback Notification */}
                        {persistenceFeedback && (
                          <motion.div
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            className={cn(
                              'p-2.5 rounded-lg text-xs flex items-start gap-2 border',
                              persistenceFeedback.type === 'success'
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                                : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                            )}
                          >
                            {persistenceFeedback.type === 'success' ? (
                              <CheckCircle2 size={14} className="shrink-0 mt-0.5" />
                            ) : (
                              <Info size={14} className="shrink-0 mt-0.5" />
                            )}
                            <span className="leading-relaxed">{persistenceFeedback.message}</span>
                          </motion.div>
                        )}
                      </div>

                      {/* App Health Status Pills */}
                      <div className="space-y-2 pt-2 border-t border-zinc-800/80">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                          Diagnostics & App Status
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                          <div className="p-3 rounded-lg bg-zinc-950/30 border border-zinc-800/80 flex flex-col gap-1">
                            <span className="text-zinc-500 text-[11px]">IndexedDB</span>
                            <span className="font-mono text-zinc-200 font-medium">v2 (Multi-Profile)</span>
                          </div>
                          <div className="p-3 rounded-lg bg-zinc-950/30 border border-zinc-800/80 flex flex-col gap-1">
                            <span className="text-zinc-500 text-[11px]">Offline PWA</span>
                            <span className="font-mono text-emerald-400 font-medium">Precache Ready</span>
                          </div>
                          <div className="p-3 rounded-lg bg-zinc-950/30 border border-zinc-800/80 flex flex-col gap-1">
                            <span className="text-zinc-500 text-[11px]">Build Version</span>
                            <span className="font-mono text-zinc-200 font-medium">v0.1.0 Strict</span>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* 3. Collections Tab */}
                  {activeTab === 'collections' && (
                    <motion.div
                      key="tab-collections"
                      initial={{ opacity: 0, y: 8, filter: 'blur(2px)' }}
                      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                      exit={{ opacity: 0, y: -8, filter: 'blur(2px)' }}
                      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
                    >
                      <CollectionManager />
                    </motion.div>
                  )}

                  {/* 4. Preferences & Shortcuts Tab */}
                  {activeTab === 'preferences' && (
                    <motion.div
                      key="tab-preferences"
                      initial={{ opacity: 0, y: 8, filter: 'blur(2px)' }}
                      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                      exit={{ opacity: 0, y: -8, filter: 'blur(2px)' }}
                      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
                      className="space-y-6"
                    >
                      {/* Completed Task Behavior */}
                      <div className="space-y-3">
                        <div>
                          <h3 className="text-sm font-medium text-zinc-200">Completed Task Visibility</h3>
                          <p className="text-xs text-zinc-500">
                            Configure how tasks appear in the Eisenhower matrix once checked off.
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {(
                            [
                              { id: 'keep', label: 'Keep in Place', desc: 'Strikethrough text in original order' },
                              { id: 'bottom', label: 'Move to Bottom', desc: 'Auto-reorder below active tasks' },
                              { id: 'hide', label: 'Hide Completed', desc: 'Filter out from active matrix view' },
                            ] as { id: CompletedTaskVisibility; label: string; desc: string }[]
                          ).map((opt) => {
                            const isSelected = preferences.completedTaskVisibility === opt.id
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setCompletedTaskVisibility(opt.id)}
                                className={cn(
                                  'flex flex-col items-start p-3 rounded-xl border transition-all text-left cursor-pointer',
                                  isSelected
                                    ? 'bg-zinc-800 border-zinc-600 text-white shadow-sm'
                                    : 'bg-zinc-950/40 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60'
                                )}
                              >
                                <div className="flex items-center gap-1.5 text-xs font-semibold mb-1">
                                  <div
                                    className={cn(
                                      'w-2 h-2 rounded-full',
                                      isSelected ? 'bg-white' : 'bg-zinc-600'
                                    )}
                                  />
                                  <span>{opt.label}</span>
                                </div>
                                <span className="text-[11px] text-zinc-500 leading-tight">
                                  {opt.desc}
                                </span>
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      {/* Keyboard Shortcuts Cheat Sheet */}
                      <div className="space-y-3 pt-4 border-t border-zinc-800/80">
                        <div className="flex items-center gap-2">
                          <Command size={14} className="text-zinc-400" />
                          <h3 className="text-sm font-medium text-zinc-200">
                            Keyboard Shortcuts Cheat Sheet
                          </h3>
                        </div>

                        <div className="divide-y divide-zinc-800 border border-zinc-800 rounded-xl overflow-hidden bg-zinc-950/30">
                          {KEYBOARD_SHORTCUTS.map((sc) => (
                            <div
                              key={sc.key}
                              className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                            >
                              <span className="text-zinc-300 font-normal">{sc.description}</span>
                              <kbd className="font-mono text-[11px] bg-zinc-800 border border-zinc-700 px-2 py-0.5 rounded text-zinc-200">
                                {sc.key}
                              </kbd>
                            </div>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Bottom Footer */}
            <div className="flex items-center justify-between px-6 py-3 border-t border-zinc-800 bg-zinc-950/60 text-xs text-zinc-500">
              <span className="text-[11px] text-zinc-500 italic truncate pr-4">
                &ldquo;The urgent are not important, and the important are never urgent.&rdquo;
              </span>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-lg text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  )
}
