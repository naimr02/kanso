// Where a dragged task lands. Pure, so every rule here is unit tested.

import { QUADRANTS, type Quadrant } from '@/db/schema'

/** The task IDs shown in each quadrant, top to bottom. */
export type Order = Record<Quadrant, string[]>

/** `index` counts the other tasks of the quadrant that come first. */
export interface Place {
  quadrant: Quadrant
  index: number
}

export type Direction = 'up' | 'down' | 'left' | 'right'

export function findPlace(order: Order, id: string): Place | null {
  for (const quadrant of QUADRANTS) {
    const index = order[quadrant].indexOf(id)
    if (index !== -1) return { quadrant, index }
  }
  return null
}

/** Move a task to a place. Returns `order` itself when the task is already there. */
export function placeTask(order: Order, id: string, place: Place): Order {
  const from = findPlace(order, id)
  const others = order[place.quadrant].filter((other) => other !== id)
  const index = Math.max(0, Math.min(place.index, others.length))
  if (from?.quadrant === place.quadrant && from.index === index) return order

  const next = { ...order }
  if (from) next[from.quadrant] = order[from.quadrant].filter((other) => other !== id)
  next[place.quadrant] = others.toSpliced(index, 0, id)
  return next
}

/** The task that `id` sits directly before, or null when it is last. */
export function findBeforeId(order: Order, id: string): string | null {
  const place = findPlace(order, id)
  return place && (order[place.quadrant][place.index + 1] ?? null)
}

/**
 * One arrow-key press. Up and down step through a quadrant and continue into the one
 * above or below; left and right cross to the quadrant beside it. Quadrants are laid
 * out in `columns` columns, and an empty one is a stop like any other.
 */
export function stepTask(order: Order, id: string, direction: Direction, columns: number): Order {
  const from = findPlace(order, id)
  if (!from) return order
  const { quadrant, index } = from
  const position = QUADRANTS.indexOf(quadrant)
  const column = position % columns

  switch (direction) {
    case 'up': {
      if (index > 0) return placeTask(order, id, { quadrant, index: index - 1 })
      const above = QUADRANTS[position - columns]
      return above ? placeTask(order, id, { quadrant: above, index: order[above].length }) : order
    }
    case 'down': {
      if (index < order[quadrant].length - 1) return placeTask(order, id, { quadrant, index: index + 1 })
      const below = QUADRANTS[position + columns]
      return below ? placeTask(order, id, { quadrant: below, index: 0 }) : order
    }
    case 'left':
      return column > 0 ? placeTask(order, id, { quadrant: QUADRANTS[position - 1], index }) : order
    case 'right':
      return column < columns - 1
        ? placeTask(order, id, { quadrant: QUADRANTS[position + 1], index })
        : order
  }
}

/**
 * The index a pointer at height `y` points to, among the cards of one quadrant in
 * display order. A card gives way once the pointer is 40% into it from the side the
 * dragged task is on. Below 50%, so dropping on the middle of a card always takes its
 * place; not much below, or two cards of different heights would keep swapping.
 */
export function insertionIndex(
  cards: readonly { id: string; top: number; height: number }[],
  draggedId: string,
  y: number
): number {
  const dragged = cards.findIndex((card) => card.id === draggedId)
  return cards.filter((card, index) => {
    if (index === dragged) return false
    const threshold = dragged === -1 ? 0.5 : index > dragged ? 0.4 : 0.6
    return y > card.top + card.height * threshold
  }).length
}

/** Apply a change made elsewhere during a drag: drop deleted tasks, add new ones last. */
export function reconcileOrder(order: Order, current: Order): Order {
  const existing = new Set(QUADRANTS.flatMap((quadrant) => current[quadrant]))
  const known = new Set(QUADRANTS.flatMap((quadrant) => order[quadrant]))
  const merge = (quadrant: Quadrant) => [
    ...order[quadrant].filter((id) => existing.has(id)),
    ...current[quadrant].filter((id) => !known.has(id)),
  ]
  return { q1: merge('q1'), q2: merge('q2'), q3: merge('q3'), q4: merge('q4') }
}
