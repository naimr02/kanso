// Where a dragged task lands

/**
 * The task that a dragged one should be placed directly before, or null for "last".
 * `visibleIds` are the tasks shown in the target list; when the dragged task is
 * among them it is being reordered, and moving it down puts it after `overId`.
 */
export function findBeforeId(
  visibleIds: readonly string[],
  draggedId: string,
  overId: string
): string | null {
  const from = visibleIds.indexOf(draggedId)
  const over = visibleIds.indexOf(overId)
  if (over === -1) return null
  const movesDown = from !== -1 && from < over
  return movesDown ? (visibleIds[over + 1] ?? null) : overId
}
