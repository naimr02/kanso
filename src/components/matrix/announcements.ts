// What a screen reader hears while a task is moved

import { QUADRANT_META } from '@/db/schema'
import { findPlace, type Order } from '@/lib/reorder'

export const DRAG_INSTRUCTIONS =
  'Press Space or Enter to pick up this task. While it is picked up, use the arrow keys to move it within and between quadrants, press Space or Enter to drop it, or Escape to cancel.'

/** For example "Schedule, position 2 of 4". */
export function describePlace(order: Order, id: string): string {
  const place = findPlace(order, id)
  if (!place) return 'no quadrant'
  const { quadrant, index } = place
  return `${QUADRANT_META[quadrant].label}, position ${index + 1} of ${order[quadrant].length}`
}

export const announce = {
  pickedUp: (title: string, place: string) => `Picked up '${title}' from ${place}.`,
  movedOver: (title: string, place: string) => `'${title}' is now in ${place}. Not dropped yet.`,
  atEdge: (title: string, place: string) => `'${title}' cannot move further. It is in ${place}.`,
  dropped: (title: string, place: string) => `Moved '${title}' to ${place}.`,
  unchanged: (title: string, place: string) => `Dropped '${title}' where it was, in ${place}.`,
  cancelled: (title: string, place: string) => `Move cancelled. '${title}' is back in ${place}.`,
}
