// The application shell: which workspace, filter and dialog are active, and what happens
// to tasks

import { useEffect, useReducer, useRef, useState } from 'react'
import { type Quadrant, type Task } from '@/db'
import {
  createTask,
  deleteTask,
  moveTask,
  restoreTask,
  toggleTask,
  updateTask,
} from '@/db/repositories/tasks'
import { downloadBackup, downloadChecklist } from '@/backup/download'
import { CommandPalette } from '@/components/CommandPalette'
import { EisenhowerCanvas, type CanvasHandle } from '@/components/EisenhowerCanvas'
import { NavigationDrawer, NavigationRail } from '@/components/layout/NavigationRail'
import { CollectionModal } from '@/components/matrix/CollectionModal'
import { type TaskFields } from '@/components/matrix/TaskForm'
import { TaskModal } from '@/components/matrix/TaskModal'
import { isOnboardingCompleted, OnboardingModal } from '@/components/onboarding/OnboardingModal'
import { SettingsModal } from '@/components/settings/SettingsModal'
import { ShortcutList } from '@/components/ShortcutList'
import { TopBar } from '@/components/TopBar'
import { Dialog } from '@/components/ui/Dialog'
import { Toast, type ToastMessage } from '@/components/ui/Toast'
import { UpdatePrompt } from '@/components/UpdatePrompt'
import { useActiveProfile } from '@/hooks/useActiveProfile'
import { useCollections } from '@/hooks/useCollections'
import { usePreferences } from '@/hooks/usePreferences'
import { useTasks } from '@/hooks/useTasks'
import { type TimeframeFilter } from '@/lib/dates'
import { useShortcuts } from '@/shortcuts/useShortcuts'
import { NO_OVERLAY, reduceOverlay, type Overlay, type SettingsTab } from '@/state/overlay'

const WIDE_SCREEN = '(min-width: 1280px)'

const initialOverlay = (): Overlay => (isOnboardingCompleted() ? NO_OVERLAY : { kind: 'onboarding' })

export default function App() {
  const { activeProfile, activeProfileId } = useActiveProfile()
  const { preferences } = usePreferences()
  const { collections, isLoading: areCollectionsLoading } = useCollections(activeProfileId)

  const [overlay, dispatch] = useReducer(reduceOverlay, undefined, initialOverlay)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const [timeframe, setTimeframe] = useState<TimeframeFilter>('all')
  const [isDragging, setIsDragging] = useState(false)
  const canvasRef = useRef<CanvasHandle>(null)
  const nextToastId = useRef(0)

  // ── Collection filter ─────────────────────────────────────────────────────
  // It belongs to one workspace, and shows everything once its collection is gone.
  const [filter, setFilter] = useState({ profileId: activeProfileId, collectionId: null as string | null })
  const filteredId = filter.profileId === activeProfileId ? filter.collectionId : null
  const activeCollection = collections.find((collection) => collection.id === filteredId)
  const activeCollectionId = areCollectionsLoading ? filteredId : (activeCollection?.id ?? null)
  const selectCollection = (collectionId: string | null) =>
    setFilter({ profileId: activeProfileId, collectionId })

  const { tasksByQuadrant } = useTasks({
    profileId: activeProfileId,
    collectionId: activeCollectionId,
    timeframe,
    completedTaskVisibility: preferences.completedTaskVisibility,
  })

  // ── Sidebar: follows the window width until toggled ───────────────────────
  const [isRailExpanded, setIsRailExpanded] = useState(() => window.matchMedia(WIDE_SCREEN).matches)
  useEffect(() => {
    const query = window.matchMedia(WIDE_SCREEN)
    const handleChange = (event: MediaQueryListEvent) => setIsRailExpanded(event.matches)
    query.addEventListener('change', handleChange)
    return () => query.removeEventListener('change', handleChange)
  }, [])
  const toggleRail = () => setIsRailExpanded((isExpanded) => !isExpanded)

  // ── Dialogs ───────────────────────────────────────────────────────────────
  const open = (next: Overlay) => dispatch({ type: 'open', overlay: next })
  const close = (kind: Overlay['kind']) => () => dispatch({ type: 'close', kind })
  const openSettings = (tab: SettingsTab) => open({ kind: 'settings', tab })
  const openCreateTask = (quadrant: Quadrant) => open({ kind: 'create-task', quadrant })

  const shortcut = (next: Overlay) => {
    if (!isDragging) dispatch({ type: 'shortcut', overlay: next })
  }
  useShortcuts(
    {
      'new-task': () => shortcut({ kind: 'create-task', quadrant: 'q1' }),
      'new-task-q1': () => shortcut({ kind: 'create-task', quadrant: 'q1' }),
      'new-task-q2': () => shortcut({ kind: 'create-task', quadrant: 'q2' }),
      'new-task-q3': () => shortcut({ kind: 'create-task', quadrant: 'q3' }),
      'new-task-q4': () => shortcut({ kind: 'create-task', quadrant: 'q4' }),
      palette: () => shortcut({ kind: 'palette' }),
      'toggle-sidebar': toggleRail,
      help: () => shortcut({ kind: 'shortcuts' }),
    },
    isDragging || overlay.kind !== 'none'
  )

  // ── Tasks ─────────────────────────────────────────────────────────────────
  const showToast = (message: Omit<ToastMessage, 'id'>) => {
    nextToastId.current += 1
    setToast({ ...message, id: nextToastId.current })
  }

  /** For actions with no form to show an error in. Resolves to whether it worked. */
  const attempt = async (action: () => Promise<unknown>): Promise<boolean> => {
    try {
      await action()
      return true
    } catch (err) {
      const text = err instanceof Error ? err.message : 'Your last change could not be saved.'
      showToast({ text, isError: true })
      return false
    }
  }

  const handleCreate = async (fields: TaskFields) => {
    await createTask({ ...fields, profileId: activeProfileId, isCompleted: false })
    dispatch({ type: 'close', kind: 'create-task' })
  }

  const handleSave = async (task: Task, fields: TaskFields) => {
    await updateTask(task.id, fields)
    dispatch({ type: 'close', kind: 'edit-task' })
    // The card that opened the dialog, and would get focus back, is replaced by another.
    if (fields.quadrant !== task.quadrant) canvasRef.current?.focusTask(task.id, fields.quadrant)
  }

  const handleToggle = (task: Task) => {
    if (preferences.completedTaskVisibility === 'hide' && !task.isCompleted) {
      canvasRef.current?.focusNeighbour(task.id)
    }
    void attempt(() => toggleTask(task.id))
  }

  const handleDelete = (task: Task) =>
    attempt(async () => {
      dispatch({ type: 'close', kind: 'edit-task' })
      canvasRef.current?.focusNeighbour(task.id)
      const deleted = await deleteTask(task.id)
      if (!deleted) return
      const undo = () =>
        attempt(async () => {
          await restoreTask(deleted)
          canvasRef.current?.focusTask(deleted.id, deleted.quadrant)
        })
      showToast({
        text: `Deleted “${deleted.title}”`,
        action: { label: 'Undo', onSelect: () => void undo() },
      })
    })

  const navigation = {
    collections,
    activeCollectionId,
    onSelect: selectCollection,
    onAdd: () => open({ kind: 'collection' }),
    onEdit: (collection: (typeof collections)[number]) => open({ kind: 'collection', collection }),
    onOpenSettings: () => openSettings('data'),
  }

  return (
    <div className="flex h-dvh overflow-hidden">
      <NavigationRail {...navigation} isExpanded={isRailExpanded} onToggle={toggleRail} />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeCollection={activeCollection}
          timeframe={timeframe}
          onTimeframeChange={setTimeframe}
          onQuickAdd={() => openCreateTask('q1')}
          onExport={() => openSettings('data')}
          onCommandPalette={() => open({ kind: 'palette' })}
          onOpenNavigation={() => open({ kind: 'navigation' })}
          onManageWorkspaces={() => openSettings('workspaces')}
        />
        <main className="flex-1 min-h-0 overflow-auto scrollbar-kanso grid-bg p-3 md:p-4">
          <div className="max-w-[1200px] mx-auto lg:h-full lg:min-h-[600px]">
            <EisenhowerCanvas
              // A drag or pending focus never carries over to another workspace.
              key={activeProfileId}
              ref={canvasRef}
              tasksByQuadrant={tasksByQuadrant}
              completedTaskVisibility={preferences.completedTaskVisibility}
              onToggleComplete={handleToggle}
              onOpen={(task) => open({ kind: 'edit-task', task })}
              onDelete={(task) => void handleDelete(task)}
              onAddTask={openCreateTask}
              onMove={(id, quadrant, beforeId) => attempt(() => moveTask(id, quadrant, beforeId))}
              onDraggingChange={setIsDragging}
            />
          </div>
        </main>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 flex flex-col items-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pointer-events-none">
        <UpdatePrompt />
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </div>

      {overlay.kind === 'onboarding' && (
        <OnboardingModal profileId={activeProfileId} onClose={close('onboarding')} />
      )}
      {overlay.kind === 'navigation' && <NavigationDrawer {...navigation} onClose={close('navigation')} />}
      {overlay.kind === 'palette' && (
        <CommandPalette
          profileId={activeProfileId}
          collections={collections}
          onClose={close('palette')}
          onOpenTask={(task) => open({ kind: 'edit-task', task })}
          onCreateTask={openCreateTask}
          onAddCollection={() => open({ kind: 'collection' })}
          onOpenSettings={openSettings}
          onShowShortcuts={() => open({ kind: 'shortcuts' })}
          onExport={(format) =>
            void attempt(() => (format === 'json' ? downloadBackup : downloadChecklist)(activeProfile))
          }
          onSelectCollection={selectCollection}
        />
      )}
      {overlay.kind === 'create-task' && (
        <TaskModal
          key={`new-${overlay.quadrant}`}
          initialQuadrant={overlay.quadrant}
          initialCollectionId={activeCollectionId}
          collections={collections}
          onClose={close('create-task')}
          onSave={handleCreate}
        />
      )}
      {overlay.kind === 'edit-task' && (
        <TaskModal
          key={overlay.task.id}
          task={overlay.task}
          initialQuadrant={overlay.task.quadrant}
          initialCollectionId={null}
          collections={collections}
          onClose={close('edit-task')}
          onSave={(fields) => handleSave(overlay.task, fields)}
          onDelete={() => void handleDelete(overlay.task)}
        />
      )}
      {overlay.kind === 'collection' && (
        <CollectionModal
          key={overlay.collection?.id ?? 'new'}
          profileId={activeProfileId}
          collection={overlay.collection}
          onClose={close('collection')}
        />
      )}
      {overlay.kind === 'settings' && (
        <SettingsModal
          key={overlay.tab}
          initialTab={overlay.tab}
          profileId={activeProfileId}
          onClose={close('settings')}
        />
      )}
      {overlay.kind === 'shortcuts' && (
        <Dialog title="Keyboard shortcuts" onClose={close('shortcuts')} className="max-w-[520px]">
          <div className="p-5 overflow-y-auto scrollbar-kanso">
            <ShortcutList />
          </div>
        </Dialog>
      )}
    </div>
  )
}
