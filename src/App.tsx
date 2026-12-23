// src/App.tsx — Root application shell orchestrating all state, profiles, overview analytics, and modals

import { useState, useCallback, useEffect } from 'react'
import { type Task, type Quadrant, type Collection } from '@/db'
import { useTasks } from '@/hooks/useTasks'
import { useCollections } from '@/hooks/useCollections'
import { usePreferences } from '@/hooks/usePreferences'
import { useActiveProfile } from '@/hooks/useActiveProfile'
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts'
import { type TimeframeFilter } from '@/hooks/useMatrixFilter'
import { seedDatabaseIfEmpty } from '@/db/database'
import { NavigationRail } from '@/components/layout/NavigationRail'
import { TopBar } from '@/components/TopBar'
import { EisenhowerCanvas } from '@/components/EisenhowerCanvas'
import { CommandPalette } from '@/components/CommandPalette'
import { TaskModal } from '@/components/matrix/TaskModal'
import { CollectionModal } from '@/components/matrix/CollectionModal'
import { SettingsModal, type SettingsTab } from '@/components/settings/SettingsModal'
import { OverviewDrawer } from '@/components/analytics/OverviewDrawer'
import { OnboardingModal, isOnboardingCompleted } from '@/components/onboarding/OnboardingModal'

export default function App() {
  // ── Active Workspace Profile ──────────────────────────────────────────────
  const { activeProfileId } = useActiveProfile()

  // ── UI State ─────────────────────────────────────────────────────────────
  const [isRailExpanded, setIsRailExpanded] = useState(true)
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false)
  const [isOverviewOpen, setIsOverviewOpen] = useState(false)
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(() => !isOnboardingCompleted())
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null)
  const [timeframe, setTimeframe] = useState<TimeframeFilter>('all')
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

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
  const {
    tasksByQuadrant,
    createTask,
    updateTask,
    deleteTask,
    toggleComplete,
    moveTask,
    reorderTasks,
  } = useTasks({
    profileId: activeProfileId,
    collectionId: activeCollectionId === null ? undefined : activeCollectionId,
    timeframe,
    completedTaskVisibility: preferences.completedTaskVisibility,
  })

  const {
    collections,
    createCollection,
    updateCollection,
    deleteCollection,
  } = useCollections(activeProfileId)

  // Reset active collection if it does not exist in the newly selected workspace
  useEffect(() => {
    if (activeCollectionId && collections.length > 0 && !collections.some((c) => c.id === activeCollectionId)) {
      setActiveCollectionId(null)
    }
  }, [activeProfileId, collections, activeCollectionId])

  // ── Seed on first launch ──────────────────────────────────────────────────
  useEffect(() => {
    void seedDatabaseIfEmpty()
  }, [])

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
      await createCollection(name, color)
    },
    [createCollection]
  )

  const handleUpdateCollection = useCallback(
    async (id: string, updates: { name?: string; color?: string }) => {
      await updateCollection(id, updates)
    },
    [updateCollection]
  )

  const handleDeleteCollection = useCallback(
    async (id: string) => {
      await deleteCollection(id)
      if (activeCollectionId === id) {
        setActiveCollectionId(null)
      }
    },
    [deleteCollection, activeCollectionId]
  )

  // ── Settings Modal Handlers ───────────────────────────────────────────────
  const handleOpenSettings = useCallback((tab: SettingsTab = 'data') => {
    setSettingsTab(tab)
    setIsSettingsOpen(true)
  }, [])

  const handleCloseSettings = useCallback(() => {
    setIsSettingsOpen(false)
  }, [])

  // ── Overview Drawer Handlers ──────────────────────────────────────────────
  const handleOpenOverview = useCallback(() => {
    setIsOverviewOpen(true)
  }, [])

  const handleCloseOverview = useCallback(() => {
    setIsOverviewOpen(false)
  }, [])

  // ── Task Action Handlers ──────────────────────────────────────────────────
  const handleCreateTask = useCallback(
    async (taskData: Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'order'>) => {
      await createTask({
        ...taskData,
        profileId: activeProfileId,
      })
    },
    [createTask, activeProfileId]
  )

  const handleQuickCreateInline = useCallback(
    async (quadrant: Quadrant, title: string) => {
      await createTask({
        title,
        quadrant,
        profileId: activeProfileId,
        collectionId: activeCollectionId ?? undefined,
        isCompleted: false,
      })
    },
    [createTask, activeProfileId, activeCollectionId]
  )

  const handleToggleComplete = useCallback(
    async (id: string) => toggleComplete(id),
    [toggleComplete]
  )

  const handleDelete = useCallback(
    async (id: string) => {
      await deleteTask(id)
      if (modalTask?.id === id) {
        setIsTaskModalOpen(false)
        setModalTask(null)
      }
    },
    [deleteTask, modalTask]
  )

  const handleMove = useCallback(
    async (id: string, toQuadrant: Quadrant, toOrder?: number) =>
      moveTask(id, toQuadrant, toOrder),
    [moveTask]
  )

  const handleReorder = useCallback(
    async (quadrant: Quadrant, orderedIds: string[]) =>
      reorderTasks(quadrant, orderedIds),
    [reorderTasks]
  )

  const handleToggleCommandPalette = useCallback(
    () => setIsCommandPaletteOpen((v) => !v),
    []
  )

  const handleEscape = useCallback(() => {
    if (isOverviewOpen) { handleCloseOverview(); return }
    if (isCommandPaletteOpen) { setIsCommandPaletteOpen(false); return }
    if (isTaskModalOpen) { handleCloseTaskModal(); return }
    if (isCollectionModalOpen) { handleCloseCollectionModal(); return }
    if (isSettingsOpen) { handleCloseSettings(); return }
  }, [
    isOverviewOpen,
    isCommandPaletteOpen,
    isTaskModalOpen,
    isCollectionModalOpen,
    isSettingsOpen,
    handleCloseOverview,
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
          onOpenOverview={handleOpenOverview}
        />

        {/* Eisenhower canvas */}
        <div className="flex-1 overflow-auto p-4 min-h-0">
          <div className="max-w-[1200px] mx-auto h-full min-h-[600px]">
            <EisenhowerCanvas
              tasksByQuadrant={tasksByQuadrant}
              completedTaskVisibility={preferences.completedTaskVisibility}
              onToggleComplete={handleToggleComplete}
              onDelete={handleDelete}
              onMove={handleMove}
              onReorder={handleReorder}
              onCreateTask={handleQuickCreateInline}
              onOpenCreateModal={handleOpenCreateModal}
              onTaskClick={handleOpenEditModal}
            />
          </div>
        </div>
      </main>

      {/* ── Modals & Overlays ─────────────────────────────────────────────── */}

      {/* Overview / Analytics Sliding Drawer */}
      <OverviewDrawer
        isOpen={isOverviewOpen}
        onClose={handleCloseOverview}
      />

      {/* Accessible, Keyboard-First Task Modal (Create & Edit) */}
      <TaskModal
        isOpen={isTaskModalOpen}
        task={modalTask}
        initialQuadrant={modalInitialQuadrant}
        initialCollectionId={activeCollectionId}
        onClose={handleCloseTaskModal}
        onCreate={handleCreateTask}
        onUpdate={updateTask}
        onDelete={handleDelete}
        onMove={handleMove}
      />

      {/* Accessible, Keyboard-First Collection Modal (Add & Edit) */}
      <CollectionModal
        isOpen={isCollectionModalOpen}
        collection={selectedCollectionForEdit}
        onClose={handleCloseCollectionModal}
        onCreate={handleCreateCollection}
        onUpdate={handleUpdateCollection}
        onDelete={handleDeleteCollection}
      />

      {/* Workspace Settings Drawer / Modal (Data, Storage, Collections, Preferences) */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={handleCloseSettings}
        initialTab={settingsTab}
      />

      {/* Command Palette */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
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
