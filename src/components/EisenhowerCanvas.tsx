// The 2×2 matrix, and everything that happens while a task is dragged

import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react'
import { Accessibility, PointerActivationConstraints } from '@dnd-kit/dom'
import { DOMRectangle } from '@dnd-kit/dom/utilities'
import {
  DragDropProvider,
  DragOverlay,
  PointerSensor,
  type DragDropManager,
  type DragEndEvent,
  type DragMoveEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/react'
import { QUADRANTS, type Quadrant, type Task } from '@/db'
import { type CompletedTaskVisibility } from '@/hooks/usePreferences'
import {
  findBeforeId,
  findPlace,
  insertionIndex,
  placeTask,
  reconcileOrder,
  stepTask,
  type Direction,
  type Order,
} from '@/lib/reorder'
import { announce, describePlace, DRAG_INSTRUCTIONS } from './matrix/announcements'
import { QuadrantPanel } from './QuadrantPanel'
import { TaskCard } from './TaskCard'

type TasksByQuadrant = Record<Quadrant, Task[]>

export interface CanvasHandle {
  /** Focus a task once it is shown in `quadrant`. */
  focusTask: (id: string, quadrant: Quadrant) => void
  /** Focus what is next to a task that is about to disappear. */
  focusNeighbour: (id: string) => void
}

interface EisenhowerCanvasProps {
  ref?: Ref<CanvasHandle>
  /** Must keep its identity until the stored tasks change. */
  tasksByQuadrant: TasksByQuadrant
  completedTaskVisibility: CompletedTaskVisibility
  onToggleComplete: (task: Task) => void
  onOpen: (task: Task) => void
  onDelete: (task: Task) => void
  onAddTask: (quadrant: Quadrant) => void
  /** Before another task, or last. Resolves to false if it could not be saved. */
  onMove: (id: string, quadrant: Quadrant, beforeId: string | null) => Promise<boolean>
  onDraggingChange: (isDragging: boolean) => void
}

interface Drag {
  taskId: string
  title: string
  /** In 'bottom' mode, open and completed tasks are separate lists. A task stays in its own. */
  isCompletedList: boolean
  order: Order
  /** Once dropped: the stored tasks that do not include the move yet. */
  droppedOver: TasksByQuadrant | null
}

// The library's own announcements name tasks by ID, and are worked out before the task
// has moved. They are turned off here in favour of the live region below.
const accessibility = Accessibility.configure({
  announcements: { dragstart: () => undefined, dragend: () => undefined },
  screenReaderInstructions: { draggable: DRAG_INSTRUCTIONS },
})

const pointerSensor = PointerSensor.configure({
  activationConstraints: (event) =>
    event.pointerType === 'touch'
      ? // A shorter press, or one that moves, scrolls the page.
        [new PointerActivationConstraints.Delay({ value: 250, tolerance: 5 })]
      : [new PointerActivationConstraints.Distance({ value: 5 })],
})

const focusGracePeriodMs = 2000

const byId = (id: string) => `[data-task-id="${CSS.escape(id)}"]`

function getDirection({ x, y }: { x: number; y: number }): Direction {
  if (x !== 0) return x > 0 ? 'right' : 'left'
  return y > 0 ? 'down' : 'up'
}

const toOrder = (lists: TasksByQuadrant): Order => {
  const ids = (quadrant: Quadrant) => lists[quadrant].map((task) => task.id)
  return { q1: ids('q1'), q2: ids('q2'), q3: ids('q3'), q4: ids('q4') }
}

const filterLists = (lists: TasksByQuadrant, keep: (task: Task) => boolean): TasksByQuadrant => ({
  q1: lists.q1.filter(keep),
  q2: lists.q2.filter(keep),
  q3: lists.q3.filter(keep),
  q4: lists.q4.filter(keep),
})

export function EisenhowerCanvas({
  ref,
  tasksByQuadrant,
  completedTaskVisibility,
  onToggleComplete,
  onOpen,
  onDelete,
  onAddTask,
  onMove,
  onDraggingChange,
}: EisenhowerCanvasProps) {
  const gridRef = useRef<HTMLDivElement>(null)
  const [announcement, setAnnouncement] = useState('')

  // ── What is shown ─────────────────────────────────────────────────────────
  const stored = useMemo(() => {
    const splits = completedTaskVisibility === 'bottom'
    return {
      main: splits ? filterLists(tasksByQuadrant, (task) => !task.isCompleted) : tasksByQuadrant,
      completed: filterLists(tasksByQuadrant, (task) => splits && task.isCompleted),
    }
  }, [tasksByQuadrant, completedTaskVisibility])

  // The ref is what event handlers build on: several can run before React renders.
  const [drag, setDragState] = useState<Drag | null>(null)
  const latestDrag = useRef<Drag | null>(null)
  const setDrag = (next: Drag | null) => {
    latestDrag.current = next
    setDragState(next)
  }

  // Cancelling needs no undo: without a drag, the stored order is shown again. After a
  // drop, the dragged order stays until the stored tasks change, which includes the move.
  const shown = useMemo(() => {
    if (!drag || (drag.droppedOver && drag.droppedOver !== tasksByQuadrant)) return stored
    const list = drag.isCompletedList ? 'completed' : 'main'
    const order = reconcileOrder(drag.order, toOrder(stored[list]))
    const tasks = new Map(QUADRANTS.flatMap((q) => stored[list][q]).map((task) => [task.id, task]))
    const arrange = (quadrant: Quadrant) => order[quadrant].flatMap((id) => tasks.get(id) ?? [])
    const arranged = { q1: arrange('q1'), q2: arrange('q2'), q3: arrange('q3'), q4: arrange('q4') }
    return { ...stored, [list]: arranged }
  }, [drag, stored, tasksByQuadrant])

  // ── Focus after a change removed or moved the focused card ────────────────
  const pendingFocus = useRef<{ selector: string; until: number } | null>(null)
  const requestFocus = (selector: string) => {
    pendingFocus.current = { selector, until: Date.now() + focusGracePeriodMs }
  }

  // Runs after every render, because the card appears with whichever render has it.
  useEffect(() => {
    const pending = pendingFocus.current
    if (!pending) return
    const element = gridRef.current?.querySelector<HTMLElement>(pending.selector)
    if (element || Date.now() > pending.until) pendingFocus.current = null
    element?.focus()
  })

  const focusTask = (id: string, quadrant: Quadrant) =>
    requestFocus(`[data-quadrant="${quadrant}"] ${byId(id)} [data-task-title]`)

  const focusNeighbour = (id: string) => {
    for (const list of [shown.main, shown.completed]) {
      const order = toOrder(list)
      const place = findPlace(order, id)
      if (!place) continue
      const { quadrant, index } = place
      const neighbour = order[quadrant][index + 1] ?? order[quadrant][index - 1]
      if (neighbour) focusTask(neighbour, quadrant)
      else requestFocus(`[data-quadrant="${quadrant}"] [data-add-task]`)
    }
  }

  useImperativeHandle(ref, () => ({ focusTask, focusNeighbour }))

  // ── Dragging ──────────────────────────────────────────────────────────────
  const handleDragStart = ({ operation }: DragStartEvent) => {
    const task = QUADRANTS.flatMap((q) => tasksByQuadrant[q]).find((t) => t.id === operation.source?.id)
    if (!task) return
    const isCompletedList = completedTaskVisibility === 'bottom' && task.isCompleted
    const order = toOrder(isCompletedList ? stored.completed : stored.main)
    setDrag({ taskId: task.id, title: task.title, isCompletedList, order, droppedOver: null })
    setAnnouncement(announce.pickedUp(task.title, describePlace(order, task.id)))
    onDraggingChange(true)
  }

  /** Show the task in its new place, and say so. */
  const updateOrder = (current: Drag, order: Order) => {
    if (order === current.order) return
    setDrag({ ...current, order })
    setAnnouncement(announce.movedOver(current.title, describePlace(order, current.taskId)))
  }

  const followPointer = (operation: DragOverEvent['operation'], y: number) => {
    const current = latestDrag.current
    const quadrant = QUADRANTS.find((q) => q === operation.target?.id)
    if (!current || !quadrant) return

    const list = current.isCompletedList ? 'completed' : 'main'
    const cards = gridRef.current?.querySelectorAll<HTMLElement>(
      `[data-quadrant="${quadrant}"] [data-task-list="${list}"] > [data-task-id]`
    )
    const index = insertionIndex(
      Array.from(cards ?? [], (card) => {
        // Unlike getBoundingClientRect, this looks past an animation in progress.
        const { top, height } = new DOMRectangle(card).boundingRectangle
        return { id: card.dataset.taskId ?? '', top, height }
      }),
      current.taskId,
      y
    )
    updateOrder(current, placeTask(current.order, current.taskId, { quadrant, index }))
  }

  const handleArrowKey = (direction: Direction, manager: DragDropManager) => {
    const current = latestDrag.current
    const grid = gridRef.current
    if (!current || !grid) return

    const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length
    const order = stepTask(current.order, current.taskId, direction, columns)
    if (order === current.order) {
      setAnnouncement(announce.atEdge(current.title, describePlace(order, current.taskId)))
      return
    }
    updateOrder(current, order)

    // Once React has rendered the card in its new place, bring the dragged copy there.
    void manager.renderer.rendering.then(() => {
      const card = grid.querySelector<HTMLElement>(byId(current.taskId))
      const shape = manager.dragOperation.shape?.current
      if (!card || !shape) return
      // A card that changes quadrant is a new element, so its handle has lost focus.
      card.querySelector('button')?.focus({ preventScroll: true })
      card.scrollIntoView({ block: 'nearest' })
      const to = new DOMRectangle(card).boundingRectangle
      const from = shape.boundingRectangle
      manager.actions.move({
        by: { x: to.left - from.left, y: to.top - from.top },
        propagate: false,
      })
    })
  }

  const handleDragMove = (event: DragMoveEvent, manager: DragDropManager) => {
    if (event.nativeEvent instanceof KeyboardEvent) {
      // By default an arrow key moves the card a few pixels, or to the nearest card in
      // that direction, which skips empty quadrants.
      event.preventDefault()
      if (event.by) handleArrowKey(getDirection(event.by), manager)
      return
    }
    followPointer(event.operation, event.to?.y ?? event.operation.position.current.y)
  }

  const handleDragOver = ({ operation }: DragOverEvent) => {
    if (operation.activatorEvent instanceof KeyboardEvent) return
    followPointer(operation, operation.position.current.y)
  }

  const handleDragEnd = async ({ canceled, operation }: DragEndEvent) => {
    onDraggingChange(false)
    const current = latestDrag.current
    if (!current) return
    const { taskId, title, order, isCompletedList } = current
    // The library also does this, but before the card is back in its quadrant.
    if (operation.activatorEvent instanceof KeyboardEvent) requestFocus(`${byId(taskId)} button`)

    const from = toOrder(isCompletedList ? stored.completed : stored.main)
    const place = findPlace(order, taskId)
    const origin = findPlace(from, taskId)
    const isUnchanged =
      place?.quadrant === origin?.quadrant && findBeforeId(order, taskId) === findBeforeId(from, taskId)
    if (canceled || !place || isUnchanged) {
      setDrag(null)
      const say = canceled ? announce.cancelled : announce.unchanged
      setAnnouncement(say(title, describePlace(from, taskId)))
      return
    }

    const dropped: Drag = { ...current, droppedOver: tasksByQuadrant }
    setDrag(dropped)
    const isSaved = await onMove(taskId, place.quadrant, findBeforeId(order, taskId))
    if (isSaved) setAnnouncement(announce.dropped(title, describePlace(order, taskId)))
    else if (latestDrag.current === dropped) setDrag(null)
  }

  // ── The menu, a way to move a task without dragging ───────────────────────
  const handleMoveTo = async (task: Task, quadrant: Quadrant) => {
    focusTask(task.id, quadrant)
    if (!(await onMove(task.id, quadrant, null))) return
    const isCompletedList = completedTaskVisibility === 'bottom' && task.isCompleted
    const from = toOrder(isCompletedList ? stored.completed : stored.main)
    const order = placeTask(from, task.id, { quadrant, index: from[quadrant].length })
    setAnnouncement(announce.dropped(task.title, describePlace(order, task.id)))
  }

  return (
    <DragDropProvider
      plugins={(defaults) => [...defaults.filter((plugin) => plugin !== Accessibility), accessibility]}
      sensors={(defaults) => [...defaults.filter((sensor) => sensor !== PointerSensor), pointerSensor]}
      onDragStart={handleDragStart}
      onDragMove={handleDragMove}
      onDragOver={handleDragOver}
      onDragEnd={(event) => void handleDragEnd(event)}
    >
      <div
        ref={gridRef}
        className="grid grid-cols-1 lg:grid-cols-2 lg:grid-rows-[minmax(0,1fr)_minmax(0,1fr)] gap-4 lg:h-full"
      >
        {QUADRANTS.map((quadrant) => (
          <QuadrantPanel
            key={quadrant}
            quadrant={quadrant}
            tasks={shown.main[quadrant]}
            completedTasks={shown.completed[quadrant]}
            onAddTask={onAddTask}
            onToggleComplete={onToggleComplete}
            onOpen={onOpen}
            onDelete={onDelete}
            onMoveTo={(task, target) => void handleMoveTo(task, target)}
          />
        ))}
      </div>

      {/* No drop animation: until it ended, the library would ignore the next drag. */}
      <DragOverlay dropAnimation={null}>
        {(source) => {
          const task = QUADRANTS.flatMap((q) => tasksByQuadrant[q]).find((t) => t.id === source.id)
          return (
            task && (
              <div aria-hidden>
                <TaskCard task={task} className="pl-15 py-2.5 border-control shadow-2xl cursor-grabbing" />
              </div>
            )
          )
        }}
      </DragOverlay>

      <div role="status" aria-live="assertive" aria-atomic className="sr-only">
        {announcement}
      </div>
    </DragDropProvider>
  )
}
