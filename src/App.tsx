// src/App.tsx — Root application shell orchestrating all state, profiles, and modals

import { useState, useCallback, useEffect } from 'react'
import { type Task, type Quadrant, type Collection } from '@/db'
import { useTasks } from '@/hooks/useTasks'
import { useCollections } from '@/hooks/useCollections'
import { usePreferences } from '@/hooks/usePreferences'
import { useActiveProfile } from '@/hooks/useActiveProfile'
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts'
import {
  createCollection,
  deleteCollection,
  updateCollection,
} from '@/db/repositories/collections'
import {
  createTask,
  deleteTask,
  moveTask,
  toggleTask,
  updateTask,
  type NewTask,
} from '@/db/repositories/tasks'
import { type TimeframeFilter } from '@/lib/dates'
import { NavigationRail } from '@/components/layout/NavigationRail'
import { TopBar } from '@/components/TopBar'
import { EisenhowerCanvas } from '@/components/EisenhowerCanvas'
import { CommandPalette } from '@/components/CommandPalette'
import { TaskModal } from '@/components/matrix/TaskModal'
import { CollectionModal } from '@/components/matrix/CollectionModal'
import { SettingsModal, type SettingsTab } from '@/components/settings/SettingsModal'
import { OnboardingModal, isOnboardingCompleted } from '@/components/onboarding/OnboardingModal'

export default function App() {
  // ── Active Workspace Profile ──────────────────────────────────────────────
  const { activeProfileId } = useActiveProfile()

  // ── UI State ─────────────────────────────────────────────────────────────
  const [isRailExpanded, setIsRailExpanded] = useState(true)
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false)
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(() => !isOnboardingCompleted())
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null)
  const [timeframe, setTimeframe] = useState<TimeframeFilter>('all')
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  // ── User Preferences ─────────────────────────────────────────────────────
  const { preferences } = usePreferences()

  // ── Unified Task Modal State (Create & Edit) ─────────────────────────────
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false)
  const [modalTask, setModalTask] = useState<Task | null>(null)
  const [modalInitialQuadrant, setModalInitialQuadrant] = useState<Quadrant>('q1')

  // ── Collection Modal State (Add & Edit) ──────────────────────────────────
  const [isCollectionModalOpen, setIsCollectionModalOpen] = useState(false)
  const [selectedCollectionForEdit, setSelectedCollectionForEdit] = useState<Collection | null>(null)

  // ── Settings Modal State ──────────────────────────────────────────────────
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('data')

  // ── Data Scoped to Active Profile Workspace ──────────────────────────────
  const { tasksByQuadrant } = useTasks({
    profileId: activeProfileId,
    collectionId: activeCollectionId,
    timeframe,
    completedTaskVisibility: preferences.completedTaskVisibility,
  })

  const { collections, isLoading: areCollectionsLoading } = useCollections(activeProfileId)

  // Reset active collection if it does not exist in the newly selected workspace
  useEffect(() => {
    if (
      activeCollectionId &&
      !areCollectionsLoading &&
      !collections.some((c) => c.id === activeCollectionId)
    ) {
      setActiveCollectionId(null)
    }
  }, [collections, areCollectionsLoading, activeCollectionId])

  // ── Responsive rail default ───────────────────────────────────────────────
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1280px)')
    setIsRailExpanded(mq.matches)
    const handler = (e: MediaQueryListEvent) => setIsRailExpanded(e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])

  // ── Task Modal Open Handlers ──────────────────────────────────────────────
  const handleOpenCreateModal = useCallback((quadrant: Quadrant = 'q1') => {
    setModalTask(null)
    setModalInitialQuadrant(quadrant)
    setIsTaskModalOpen(true)
  }, [])

  const handleOpenEditModal = useCallback((task: Task) => {
    setModalTask(task)
    setIsTaskModalOpen(true)
  }, [])

  const handleCloseTaskModal = useCallback(() => {
    setIsTaskModalOpen(false)
    setModalTask(null)
  }, [])

  // ── Collection Modal Handlers ─────────────────────────────────────────────
  const handleOpenAddCollection = useCallback(() => {
    setSelectedCollectionForEdit(null)
    setIsCollectionModalOpen(true)
  }, [])

  const handleOpenEditCollection = useCallback((collection: Collection) => {
    setSelectedCollectionForEdit(collection)
    setIsCollectionModalOpen(true)
  }, [])

  const handleCloseCollectionModal = useCallback(() => {
    setIsCollectionModalOpen(false)
    setSelectedCollectionForEdit(null)
  }, [])

  const handleCreateCollection = useCallback(
    async (name: string, color?: string) => {
      await createCollection({ profileId: activeProfileId, name, color })
    },
    [activeProfileId]
  )

  const handleDeleteCollection = useCallback(
    async (id: string) => {
      await deleteCollection(id)
      if (activeCollectionId === id) {
        setActiveCollectionId(null)
      }
    },
    [activeCollectionId]
  )

  // ── Settings Modal Handlers ───────────────────────────────────────────────
  const handleOpenSettings = useCallback((tab: SettingsTab = 'data') => {
    setSettingsTab(tab)
    setIsSettingsOpen(true)
  }, [])

  const handleCloseSettings = useCallback(() => {
    setIsSettingsOpen(false)
  }, [])

  // ── Task Action Handlers ──────────────────────────────────────────────────
  // For actions with no form to show an error in.
  const report = useCallback(async (action: Promise<unknown>) => {
    try {
      await action
      setActionError(null)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Your last change could not be saved.')
    }
  }, [])

  const handleCreateTask = useCallback(
    async (taskData: Omit<NewTask, 'profileId'>) => {
      await createTask({ ...taskData, profileId: activeProfileId })
    },
    [activeProfileId]
  )

  const handleQuickCreateInline = useCallback(
    (quadrant: Quadrant, title: string) =>
      report(
        createTask({
          title,
          quadrant,
          profileId: activeProfileId,
          collectionId: activeCollectionId ?? undefined,
          isCompleted: false,
        })
      ),
    [report, activeProfileId, activeCollectionId]
  )

  const handleToggleComplete = useCallback((id: string) => report(toggleTask(id)), [report])

  const handleDelete = useCallback((id: string) => report(deleteTask(id)), [report])

  const handleMove = useCallback(
    (id: string, toQuadrant: Quadrant, beforeId: string | null = null) =>
      report(moveTask(id, toQuadrant, beforeId)),
    [report]
  )

  const handleToggleCommandPalette = useCallback(
    () => setIsCommandPaletteOpen((v) => !v),
    []
  )

  const handleEscape = useCallback(() => {
    if (isCommandPaletteOpen) { setIsCommandPaletteOpen(false); return }
    if (isTaskModalOpen) { handleCloseTaskModal(); return }
    if (isCollectionModalOpen) { handleCloseCollectionModal(); return }
    if (isSettingsOpen) { handleCloseSettings(); return }
  }, [
    isCommandPaletteOpen,
    isTaskModalOpen,
    isCollectionModalOpen,
    isSettingsOpen,
    handleCloseTaskModal,
    handleCloseCollectionModal,
    handleCloseSettings,
  ])

  // ── Keyboard shortcuts ────────────────────────────────────────────────────
  useKeyboardShortcuts({
    onCommandPalette: handleToggleCommandPalette,
    onQuickCreate: () => handleOpenCreateModal('q1'),
    onToggleRail: () => setIsRailExpanded((v) => !v),
    onEscape: handleEscape,
  })

  return (
    <div className="flex h-screen overflow-hidden bg-[#09090b]">
      {/* Navigation Rail (Desktop sidebar & Mobile slide-out drawer) */}
      <NavigationRail
        isExpanded={isRailExpanded}
        onToggle={() => setIsRailExpanded((v) => !v)}
        collections={collections}
        activeCollectionId={activeCollectionId}
        onSelectCollection={setActiveCollectionId}
        onAddCollection={handleOpenAddCollection}
        onEditCollection={handleOpenEditCollection}
        onOpenSettings={handleOpenSettings}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />

      {/* Main content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden relative grid-bg min-w-0">
        {/* Top bar */}
        <TopBar
          activeCollectionId={activeCollectionId}
          collections={collections}
          timeframe={timeframe}
          onTimeframeChange={setTimeframe}
          onQuickAdd={() => handleOpenCreateModal('q1')}
          onExport={() => handleOpenSettings('data')}
          onCommandPalette={handleToggleCommandPalette}
          onMobileMenuToggle={() => setIsMobileMenuOpen((v) => !v)}
          onEditActiveCollection={handleOpenEditCollection}
          onOpenSettings={() => handleOpenSettings('data')}
        />

        {actionError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-4 px-6 py-2 text-xs text-rose-300 bg-rose-500/10 border-b border-rose-500/30"
          >
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="font-medium underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Eisenhower canvas */}
        <div className="flex-1 overflow-auto p-4 min-h-0">
          <div className="max-w-[1200px] mx-auto h-full min-h-[600px]">
            <EisenhowerCanvas
              tasksByQuadrant={tasksByQuadrant}
              completedTaskVisibility={preferences.completedTaskVisibility}
              onToggleComplete={handleToggleComplete}
              onDelete={handleDelete}
              onMove={handleMove}
              onCreateTask={handleQuickCreateInline}
              onOpenCreateModal={handleOpenCreateModal}
              onTaskClick={handleOpenEditModal}
            />
          </div>
        </div>
      </main>

      {/* ── Modals & Overlays ─────────────────────────────────────────────── */}

      {/* Accessible, Keyboard-First Task Modal (Create & Edit) */}
      <TaskModal
        isOpen={isTaskModalOpen}
        task={modalTask}
        initialQuadrant={modalInitialQuadrant}
        initialCollectionId={activeCollectionId}
        collections={collections}
        onClose={handleCloseTaskModal}
        onCreate={handleCreateTask}
        onUpdate={updateTask}
        onDelete={deleteTask}
      />

      {/* Accessible, Keyboard-First Collection Modal (Add & Edit) */}
      <CollectionModal
        isOpen={isCollectionModalOpen}
        collection={selectedCollectionForEdit}
        onClose={handleCloseCollectionModal}
        onCreate={handleCreateCollection}
        onUpdate={updateCollection}
        onDelete={handleDeleteCollection}
      />

      {/* Workspace Settings Drawer / Modal (Data, Storage, Collections, Preferences) */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={handleCloseSettings}
        initialTab={settingsTab}
        profileId={activeProfileId}
      />

      {/* Command Palette */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        profileId={activeProfileId}
        onClose={() => setIsCommandPaletteOpen(false)}
        onCreateTask={handleQuickCreateInline}
        onExport={() => handleOpenSettings('data')}
        onImport={() => handleOpenSettings('data')}
        collections={collections}
        onSelectCollection={setActiveCollectionId}
        onAddCollection={handleOpenAddCollection}
        onOpenSettings={handleOpenSettings}
      />

      {/* First-Time User Onboarding & Demo Seeder Modal */}
      <OnboardingModal
        isOpen={isOnboardingOpen}
        onComplete={() => setIsOnboardingOpen(false)}
        profileId={activeProfileId}
      />
    </div>
  )
}
