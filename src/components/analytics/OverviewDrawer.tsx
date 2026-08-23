// src/components/analytics/OverviewDrawer.tsx — Minimalist, non-gamified Workspace Overview & Velocity Drawer

import { useEffect, useCallback, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X,
  BarChart2,
  CheckCircle2,
  Calendar,
  Flame,
  PieChart,
  RotateCcw,
  Sparkles,
  Layers,
  Inbox,
  Check,
} from 'lucide-react'
import { useActiveProfile } from '@/hooks/useActiveProfile'
import { useWorkspaceAnalytics } from '@/hooks/useWorkspaceAnalytics'
import { cn } from '@/lib/utils'

export interface OverviewDrawerProps {
  isOpen: boolean
  onClose: () => void
}

export function OverviewDrawer({ isOpen, onClose }: OverviewDrawerProps) {
  const { activeProfile, activeProfileId } = useActiveProfile()
  const analytics = useWorkspaceAnalytics(activeProfileId)

  // Hover state for 7-day velocity chart
  const [hoveredDayIndex, setHoveredDayIndex] = useState<number | null>(null)

  // Escape key handler
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      }
    },
    [onClose]
  )

  useEffect(() => {
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown)
      return () => document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, handleKeyDown])

  if (typeof document === 'undefined' || !isOpen) return null

  const maxVelocity = Math.max(1, ...analytics.dailyVelocity.map((d) => d.completedCount))

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 overflow-hidden flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="overview-drawer-title"
        >
          {/* Backdrop */}
          <motion.div
            key="overview-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />

          {/* Sliding Drawer Container */}
          <motion.aside
            key="overview-drawer-panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className={cn(
              'relative z-10 w-full max-w-md',
              'bg-zinc-900 border-l border-zinc-800 shadow-2xl',
              'flex flex-col text-zinc-100 h-full overflow-hidden'
            )}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 shrink-0 bg-zinc-950/40">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 border border-white/10"
                  style={{
                    backgroundColor: `${activeProfile.color || '#38bdf8'}20`,
                    color: activeProfile.color || '#38bdf8',
                  }}
                >
                  <BarChart2 size={16} />
                </div>
                <div className="min-w-0">
                  <h2 id="overview-drawer-title" className="text-sm font-semibold text-zinc-100 flex items-center gap-2">
                    <span>Overview & Velocity</span>
                  </h2>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: activeProfile.color || '#38bdf8' }}
                    />
                    <span className="text-[11px] text-zinc-400 font-medium truncate">
                      {activeProfile.name} Workspace
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="text-zinc-400 hover:text-white p-1.5 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
                aria-label="Close overview drawer"
              >
                <X size={17} />
              </button>
            </div>

            {/* Drawer Scrollable Content */}
            <div className="flex-1 overflow-y-auto scrollbar-kanso p-6 space-y-6">
              {/* ── Section A: Core Velocity Metrics (Card Strip) ────────────────── */}
              <div className="grid grid-cols-3 gap-2.5">
                {/* 1. Completed This Week */}
                <div className="p-3 rounded-xl bg-zinc-950/40 border border-zinc-800 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-zinc-500 mb-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider">This Week</span>
                    <CheckCircle2 size={13} className="text-emerald-400" />
                  </div>
                  <div>
                    <div className="text-xl font-bold font-mono text-zinc-100">
                      {analytics.completedThisWeek}
                    </div>
                    <span className="text-[10px] text-zinc-400">Resolved tasks</span>
                  </div>
                </div>

                {/* 2. Focus Load (Active Q1 + Q2) */}
                <div className="p-3 rounded-xl bg-zinc-950/40 border border-zinc-800 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-zinc-500 mb-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider">Focus Load</span>
                    <Flame size={13} className="text-rose-400" />
                  </div>
                  <div>
                    <div className="text-xl font-bold font-mono text-zinc-100">
                      {analytics.focusLoad}
                    </div>
                    <span className="text-[10px] text-zinc-400">Q1 & Q2 active</span>
                  </div>
                </div>

                {/* 3. Completion Ratio */}
                <div className="p-3 rounded-xl bg-zinc-950/40 border border-zinc-800 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-zinc-500 mb-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider">Resolved</span>
                    <PieChart size={13} className="text-sky-400" />
                  </div>
                  <div>
                    <div className="text-xl font-bold font-mono text-zinc-100">
                      {analytics.completionRatio}%
                    </div>
                    <span className="text-[10px] text-zinc-400">
                      {analytics.completedTasksCount}/{analytics.totalTasks} total
                    </span>
                  </div>
                </div>
              </div>

              {/* ── Section B: Quadrant Distribution Breakdown (Energy Allocation) ── */}
              <div className="p-4 rounded-xl bg-zinc-950/40 border border-zinc-800 space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Layers size={14} className="text-zinc-400" />
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                      Energy Allocation
                    </h3>
                  </div>
                  <span className="text-[10px] font-mono text-zinc-500">
                    {analytics.activeTasksCount} active tasks
                  </span>
                </div>

                {/* Stacked Horizontal Bar */}
                {analytics.activeTasksCount === 0 && analytics.totalTasks === 0 ? (
                  <div className="h-3 rounded-full bg-zinc-800 flex items-center justify-center text-[10px] text-zinc-500">
                    Empty Workspace
                  </div>
                ) : (
                  <div className="w-full h-3 rounded-full bg-zinc-800 overflow-hidden flex shadow-inner">
                    {analytics.quadrantDistribution.map((q) => {
                      if (q.percentage === 0) return null
                      return (
                        <div
                          key={q.quadrant}
                          className="h-full transition-all duration-500 first:rounded-l-full last:rounded-r-full hover:opacity-90"
                          style={{
                            width: `${q.percentage}%`,
                            backgroundColor: q.accent,
                          }}
                          title={`${q.label}: ${q.count} tasks (${q.percentage}%)`}
                        />
                      )
                    })}
                  </div>
                )}

                {/* Quadrant Legend Items */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  {analytics.quadrantDistribution.map((q) => (
                    <div
                      key={q.quadrant}
                      className="flex items-center justify-between p-2 rounded-lg bg-zinc-900/80 border border-zinc-800/80 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: q.accent }}
                        />
                        <span className="text-zinc-300 text-[11px] truncate">{q.label}</span>
                      </div>
                      <span className="font-mono text-zinc-400 text-[11px] shrink-0 font-medium">
                        {q.count} <span className="text-zinc-600">({q.percentage}%)</span>
                      </span>
                    </div>
                  ))}
                </div>

                {/* Insight Tag */}
                <div className="p-2.5 rounded-lg bg-zinc-900/60 border border-zinc-800/80 text-xs text-zinc-400 flex items-start gap-2">
                  <Sparkles size={13} className="text-amber-400 shrink-0 mt-0.5" />
                  <p className="text-[11px] leading-relaxed text-zinc-300">
                    {analytics.dominantQuadrantInsight}
                  </p>
                </div>
              </div>

              {/* ── Section C: Weekly Velocity Trend (Last 7 Days) ───────────────── */}
              <div className="p-4 rounded-xl bg-zinc-950/40 border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Calendar size={14} className="text-zinc-400" />
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                      Weekly Velocity Trend
                    </h3>
                  </div>
                  <span className="text-[10px] text-zinc-500">Last 7 days</span>
                </div>

                {/* Bar Chart Visualization */}
                <div className="h-28 flex items-end justify-between gap-2 pt-4 px-1 pb-1">
                  {analytics.dailyVelocity.map((day, idx) => {
                    const heightPercent =
                      day.completedCount === 0
                        ? 6
                        : Math.max(16, Math.round((day.completedCount / maxVelocity) * 100))
                    const isHovered = hoveredDayIndex === idx

                    return (
                      <div
                        key={day.date}
                        className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group cursor-pointer relative"
                        onMouseEnter={() => setHoveredDayIndex(idx)}
                        onMouseLeave={() => setHoveredDayIndex(null)}
                      >
                        {/* Tooltip on hover */}
                        {isHovered && (
                          <div className="absolute -top-7 px-1.5 py-0.5 rounded bg-zinc-800 text-white font-mono text-[10px] border border-zinc-700 shadow-md whitespace-nowrap z-20">
                            {day.completedCount} {day.completedCount === 1 ? 'task' : 'tasks'}
                          </div>
                        )}

                        {/* Visual Bar */}
                        <div className="w-full max-w-[28px] h-full flex items-end">
                          <div
                            className={cn(
                              'w-full rounded-md transition-all duration-300',
                              day.completedCount > 0
                                ? day.isToday
                                  ? 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.3)]'
                                  : 'bg-zinc-400 group-hover:bg-zinc-200'
                                : 'bg-zinc-800/80 group-hover:bg-zinc-700/80'
                            )}
                            style={{ height: `${heightPercent}%` }}
                          />
                        </div>

                        {/* Day Label */}
                        <span
                          className={cn(
                            'text-[10px] font-medium transition-colors',
                            day.isToday ? 'text-sky-400 font-semibold' : 'text-zinc-500 group-hover:text-zinc-300'
                          )}
                        >
                          {day.dayLabel}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* ── Section D: Recently Completed Archive ────────────────────────── */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 size={14} className="text-zinc-400" />
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                      Recently Completed Archive
                    </h3>
                  </div>
                  <span className="text-[10px] text-zinc-500 font-mono">
                    {analytics.recentlyCompleted.length} {analytics.recentlyCompleted.length === 1 ? 'task' : 'tasks'}
                  </span>
                </div>

                {analytics.recentlyCompleted.length === 0 ? (
                  <div className="p-6 rounded-xl bg-zinc-950/30 border border-zinc-800/80 text-center flex flex-col items-center justify-center text-zinc-500 gap-1.5">
                    <Inbox size={20} className="text-zinc-600 mb-1" />
                    <span className="text-xs font-medium">No completed tasks yet</span>
                    <span className="text-[11px] text-zinc-600">
                      Completed matrix items will be cataloged here.
                    </span>
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-64 overflow-y-auto scrollbar-kanso">
                    {analytics.recentlyCompleted.map((task) => {
                      const collection = task.collectionId
                        ? analytics.collectionsMap.get(task.collectionId)
                        : null
                      const completedDate = new Date(task.updatedAt || task.createdAt)
                      const timeStr = completedDate.toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                      })

                      return (
                        <div
                          key={task.id}
                          className="group flex items-center justify-between p-2.5 rounded-xl bg-zinc-950/40 border border-zinc-800/80 hover:border-zinc-700 text-xs transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {/* Checkmark indicator */}
                            <div className="w-4 h-4 rounded bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
                              <Check size={10} strokeWidth={3} />
                            </div>

                            <div className="min-w-0">
                              <span className="text-zinc-300 line-through text-xs font-normal truncate block group-hover:text-zinc-100">
                                {task.title}
                              </span>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                {collection && (
                                  <span
                                    className="text-[10px] font-medium truncate"
                                    style={{ color: collection.color }}
                                  >
                                    {collection.name}
                                  </span>
                                )}
                                <span className="text-[10px] text-zinc-500">
                                  {timeStr}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* 1-Click Restore / Uncomplete Button */}
                          <button
                            type="button"
                            onClick={() => void analytics.toggleComplete(task.id)}
                            className="p-1.5 text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800 rounded-lg transition-colors cursor-pointer shrink-0 opacity-0 group-hover:opacity-100"
                            title="Restore / Uncomplete Task"
                            aria-label={`Restore ${task.title}`}
                          >
                            <RotateCcw size={12} />
                          </button>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="px-6 py-3 border-t border-zinc-800 bg-zinc-950/60 text-xs text-zinc-500 flex items-center justify-between shrink-0">
              <span className="text-[11px] text-zinc-500">
                Data updated in real time via IndexedDB
              </span>
              <kbd className="font-mono text-[10px] bg-zinc-800 border border-zinc-700/60 px-1.5 py-0.5 rounded text-zinc-400">
                Esc
              </kbd>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body
  )
}
