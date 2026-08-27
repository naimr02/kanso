// src/components/settings/SettingsModal.tsx — Mobile-optimized Settings Drawer / Modal for Project Kanso

import { useState, useCallback, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence, useDragControls } from 'framer-motion'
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
  Smartphone,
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
  { id: 'preferences', label: 'Preferences', icon: Sliders },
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
  const dragControls = useDragControls()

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
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-hidden"
          onKeyDown={handleKeyDown}
          onClick={onClose}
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
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            aria-hidden="true"
          />

          {/* Modal Card / Responsive Mobile Bottom Sheet with Swipe-Down Gesture */}
          <motion.div
            key="settings-modal-panel"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 40 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            drag="y"
            dragListener={false}
            dragControls={dragControls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.5 }}
            onDragEnd={(_e, { offset, velocity }) => {
              if (offset.y > 60 || velocity.y > 300) {
                onClose()
              }
            }}
            className={cn(
              'relative z-10 w-full sm:max-w-2xl',
              'bg-zinc-900 border-t sm:border border-zinc-800 rounded-t-2xl sm:rounded-2xl shadow-2xl',
              'flex flex-col text-zinc-100 overflow-hidden h-[88dvh] sm:h-[620px] max-h-[88dvh] sm:max-h-[85vh]',
              'pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-0'
            )}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Bar / Header with Drag Handle */}
            <div className="flex flex-col border-b border-zinc-800 shrink-0 bg-zinc-950/40">
              {/* Drag Handle Area (Mobile only: touch & drag down to dismiss) */}
              <div
                onPointerDown={(e) => dragControls.start(e)}
                className="w-full pt-3 pb-1.5 flex flex-col items-center cursor-grab active:cursor-grabbing touch-none select-none sm:hidden"
                aria-label="Drag down to close"
              >
                <div className="w-10 h-1 rounded-full bg-zinc-600 hover:bg-zinc-500 transition-colors" />
              </div>

              <div className="flex items-center justify-between px-5 sm:px-6 py-2.5 sm:py-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-300 shrink-0 shadow-sm">
                    <Sliders size={16} />
                  </div>
                  <div>
                    <h2 id="settings-modal-title" className="text-sm font-semibold text-zinc-100">
                      Workspace Settings
                    </h2>
                    <p className="text-[11px] text-zinc-500 hidden sm:block">
                      Manage data portability, storage health, collections, and preferences.
                    </p>
                  </div>
                </div>

                {/* Close X button (Desktop only, hidden on mobile) */}
                <button
                  type="button"
                  onClick={onClose}
                  className="hidden sm:flex min-w-[44px] min-h-[44px] items-center justify-center text-zinc-400 hover:text-white rounded-xl hover:bg-zinc-800 active:scale-95 transition-all cursor-pointer -mr-2"
                  aria-label="Close settings"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Modal Body with Tab Navigation */}
            <div className="flex flex-col md:flex-row flex-1 min-h-0 overflow-hidden">
              {/* Top Horizontal Pill Navigation (Mobile) / Left Tab Rail (Desktop) */}
              <div className="w-full md:w-52 border-b md:border-b-0 md:border-r border-zinc-800 p-2.5 sm:p-3 bg-zinc-950/60 shrink-0 flex md:flex-col gap-1.5 overflow-x-auto scrollbar-none">
                {TABS.map((tab) => {
                  const Icon = tab.icon
                  const isActive = activeTab === tab.id
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => handleTabChange(tab.id)}
                      className={cn(
                        'relative flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-medium text-left cursor-pointer shrink-0 md:w-full transition-colors min-h-[44px]',
                        isActive
                          ? 'text-white'
                          : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60'
                      )}
                    >
                      {/* Active sliding tab indicator animation */}
                      {isActive && (
                        <motion.div
                          layoutId="active-settings-tab"
                          className="absolute inset-0 bg-zinc-800 rounded-xl border border-zinc-700/60 shadow-sm"
                          transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                        />
                      )}
                      <Icon size={15} className={cn('relative z-10 transition-colors shrink-0', isActive ? 'text-white' : 'text-zinc-500')} />
                      <span className="relative z-10 whitespace-nowrap">{tab.label}</span>
                    </button>
                  )
                })}
              </div>

              {/* Tab Content Area with Smooth Page Transition */}
              <div className="flex-1 p-4 sm:p-6 overflow-y-auto scrollbar-kanso">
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
                      className="space-y-5 sm:space-y-6"
                    >
                      {/* Storage Metrics Header */}
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-sm font-semibold text-zinc-200">Local Storage Metrics</h3>
                          <p className="text-xs text-zinc-500">
                            Client-side IndexedDB capacity reporting via Web Storage API.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void storage.refresh()}
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors cursor-pointer"
                          title="Refresh storage estimate"
                          aria-label="Refresh storage estimate"
                        >
                          <RefreshCw size={15} />
                        </button>
                      </div>

                      {/* Storage Progress Bar Card */}
                      <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-950/50 space-y-3 shadow-sm">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-zinc-400 font-medium">Used Space</span>
                          <span className="font-mono text-zinc-200 font-medium">
                            {storage.usedMB} MB / {storage.quotaMB} MB ({storage.percentage}%)
                          </span>
                        </div>

                        <div className="w-full h-2.5 rounded-full bg-zinc-800 overflow-hidden">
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
                          <span className="flex items-center gap-1.5 font-medium">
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

                      {/* Persistent Storage Request Card */}
                      <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-950/50 space-y-3 shadow-sm">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-2.5">
                            {storage.isPersisted ? (
                              <ShieldCheck size={18} className="text-emerald-400 shrink-0 mt-0.5" />
                            ) : (
                              <ShieldAlert size={18} className="text-amber-400 shrink-0 mt-0.5" />
                            )}
                            <div>
                              <span className="text-xs font-semibold text-zinc-200 block">
                                Storage Eviction Protection
                              </span>
                              <p className="text-[11px] text-zinc-500 leading-relaxed">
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
                              className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold bg-white text-zinc-950 hover:bg-zinc-200 active:scale-95 transition-all cursor-pointer shrink-0 disabled:opacity-50 text-center"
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
                              'p-3 rounded-xl text-xs flex items-start gap-2 border',
                              persistenceFeedback.type === 'success'
                                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                                : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                            )}
                          >
                            {persistenceFeedback.type === 'success' ? (
                              <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
                            ) : (
                              <Info size={15} className="shrink-0 mt-0.5" />
                            )}
                            <span className="leading-relaxed">{persistenceFeedback.message}</span>
                          </motion.div>
                        )}
                      </div>

                      {/* App Health Status Diagnostics */}
                      <div className="space-y-2.5 pt-2 border-t border-zinc-800/80">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                          Diagnostics & App Status
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                          <div className="p-3.5 rounded-xl bg-zinc-950/40 border border-zinc-800/80 flex flex-col gap-1">
                            <span className="text-zinc-500 text-[11px]">IndexedDB</span>
                            <span className="font-mono text-zinc-200 font-medium">v2 (Multi-Profile)</span>
                          </div>
                          <div className="p-3.5 rounded-xl bg-zinc-950/40 border border-zinc-800/80 flex flex-col gap-1">
                            <span className="text-zinc-500 text-[11px]">Offline PWA</span>
                            <span className="font-mono text-emerald-400 font-medium">Precache Ready</span>
                          </div>
                          <div className="p-3.5 rounded-xl bg-zinc-950/40 border border-zinc-800/80 flex flex-col gap-1">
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

                  {/* 4. Preferences & Mobile Gestures Tab */}
                  {activeTab === 'preferences' && (
                    <motion.div
                      key="tab-preferences"
                      initial={{ opacity: 0, y: 8, filter: 'blur(2px)' }}
                      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                      exit={{ opacity: 0, y: -8, filter: 'blur(2px)' }}
                      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
                      className="space-y-5 sm:space-y-6"
                    >
                      {/* Completed Task Behavior */}
                      <div className="space-y-3">
                        <div>
                          <h3 className="text-sm font-semibold text-zinc-200">Completed Task Visibility</h3>
                          <p className="text-xs text-zinc-500">
                            Configure how tasks appear in the Eisenhower matrix once checked off.
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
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
                                  'flex flex-col items-start min-h-[48px] p-3.5 rounded-xl border transition-all text-left cursor-pointer',
                                  isSelected
                                    ? 'bg-zinc-800 border-zinc-600 text-white shadow-sm'
                                    : 'bg-zinc-950/40 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60'
                                )}
                              >
                                <div className="flex items-center gap-2 text-xs font-semibold mb-1">
                                  <div
                                    className={cn(
                                      'w-2.5 h-2.5 rounded-full shrink-0',
                                      isSelected ? 'bg-white' : 'bg-zinc-600'
                                    )}
                                  />
                                  <span>{opt.label}</span>
                                </div>
                                <span className="text-[11px] text-zinc-500 leading-normal">
                                  {opt.desc}
                                </span>
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      {/* Mobile Gestures Primer (Mobile only) */}
                      <div className="space-y-3 pt-3 border-t border-zinc-800/80 sm:hidden">
                        <div className="flex items-center gap-2">
                          <Smartphone size={15} className="text-sky-400" />
                          <h3 className="text-sm font-semibold text-zinc-200">
                            Mobile Touch Controls
                          </h3>
                        </div>

                        <div className="divide-y divide-zinc-800 border border-zinc-800 rounded-xl overflow-hidden bg-zinc-950/40 text-xs">
                          <div className="flex items-center justify-between p-3.5">
                            <span className="text-zinc-300 font-medium">Drag & Drop Tasks</span>
                            <span className="text-zinc-400 font-mono text-[11px] bg-zinc-800 border border-zinc-700 px-2 py-0.5 rounded">
                              250ms press & hold
                            </span>
                          </div>
                          <div className="flex items-center justify-between p-3.5">
                            <span className="text-zinc-300 font-medium">Dismiss Drawers & Sheets</span>
                            <span className="text-zinc-400 font-mono text-[11px] bg-zinc-800 border border-zinc-700 px-2 py-0.5 rounded">
                              Swipe down / tap empty top
                            </span>
                          </div>
                          <div className="flex items-center justify-between p-3.5">
                            <span className="text-zinc-300 font-medium">Quick Move Task</span>
                            <span className="text-zinc-400 font-mono text-[11px] bg-zinc-800 border border-zinc-700 px-2 py-0.5 rounded">
                              Task menu (•••)
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Keyboard Shortcuts Cheat Sheet (Desktop only) */}
                      <div className="space-y-3 pt-4 border-t border-zinc-800/80 hidden sm:block">
                        <div className="flex items-center gap-2">
                          <Command size={15} className="text-zinc-400" />
                          <h3 className="text-sm font-semibold text-zinc-200">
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

            {/* Bottom Action Footer (Desktop only, hidden on mobile) */}
            <div className="hidden sm:flex items-center justify-between px-6 py-3 border-t border-zinc-800 bg-zinc-950/80 backdrop-blur-md text-xs text-zinc-500 shrink-0">
              <span className="text-[11px] text-zinc-500 italic truncate pr-4">
                &ldquo;The urgent are not important, and the important are never urgent.&rdquo;
              </span>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-6 py-2 rounded-xl text-xs font-semibold bg-white text-zinc-950 hover:bg-zinc-200 active:scale-95 transition-all cursor-pointer shadow-md text-center ml-auto"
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
