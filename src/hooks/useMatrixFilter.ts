// src/hooks/useMatrixFilter.ts — Filter state management for the Eisenhower matrix

import { useState, useCallback, useMemo } from 'react'
import { type Quadrant } from '@/db/schema'

export type TimeframeFilter = 'all' | 'today' | 'this_week' | 'overdue'

export interface MatrixFilterState {
  collectionId: string | null
  timeframe: TimeframeFilter
  quadrant?: Quadrant
  searchQuery?: string
}

export function useMatrixFilter(initialState?: Partial<MatrixFilterState>) {
  const [collectionId, setCollectionId] = useState<string | null>(initialState?.collectionId ?? null)
  const [timeframe, setTimeframe] = useState<TimeframeFilter>(initialState?.timeframe ?? 'all')
  const [quadrant, setQuadrant] = useState<Quadrant | undefined>(initialState?.quadrant)
  const [searchQuery, setSearchQuery] = useState<string>(initialState?.searchQuery ?? '')

  const resetFilters = useCallback(() => {
    setCollectionId(null)
    setTimeframe('all')
    setQuadrant(undefined)
    setSearchQuery('')
  }, [])

  const filterState = useMemo<MatrixFilterState>(
    () => ({
      collectionId,
      timeframe,
      quadrant,
      searchQuery,
    }),
    [collectionId, timeframe, quadrant, searchQuery]
  )

  return {
    collectionId,
    setCollectionId,
    timeframe,
    setTimeframe,
    quadrant,
    setQuadrant,
    searchQuery,
    setSearchQuery,
    resetFilters,
    filterState,
  }
}
