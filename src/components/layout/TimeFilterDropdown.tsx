// src/components/layout/TimeFilterDropdown.tsx — Timeframe filter dropdown in breadcrumbs

import { useState, useRef, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, Check, Calendar, AlertCircle, Clock, ListFilter } from 'lucide-react'
import { type TimeframeFilter } from '@/hooks/useMatrixFilter'
import { cn } from '@/lib/utils'

interface TimeFilterDropdownProps {
  value: TimeframeFilter
  onChange: (timeframe: TimeframeFilter) => void
  className?: string
}

interface TimeframeOption {
  value: TimeframeFilter
  label: string
  description: string
  icon: typeof Calendar
  badgeColor?: string
}

const TIMEFRAME_OPTIONS: TimeframeOption[] = [
  {
    value: 'all',
    label: 'All Tasks',
    description: 'No timeframe restriction',
    icon: ListFilter,
  },
  {
    value: 'today',
    label: 'Today',
    description: 'Due today or earlier',
    icon: Clock,
  },
  {
    value: 'this_week',
    label: 'This Week',
    description: 'Due within current week',
    icon: Calendar,
  },
  {
    value: 'overdue',
    label: 'Overdue',
    description: 'Past due date & uncompleted',
    icon: AlertCircle,
    badgeColor: '#f43f5e',
  },
]

export function TimeFilterDropdown({ value, onChange, className }: TimeFilterDropdownProps) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const activeOption = TIMEFRAME_OPTIONS.find((opt) => opt.value === value) ?? TIMEFRAME_OPTIONS[0]

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [isOpen])

  const handleSelect = useCallback(
    (optionValue: TimeframeFilter) => {
      onChange(optionValue)
      setIsOpen(false)
    },
    [onChange]
  )

  return (
    <div ref={containerRef} className={cn('relative inline-block text-left', className)}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={cn(
          'text-zinc-400 hover:text-zinc-200 text-sm font-medium flex items-center gap-1.5 px-2.5 py-1 rounded-md',
          'bg-zinc-900/60 border border-zinc-800/80 hover:border-zinc-700 transition-colors cursor-pointer select-none',
          isOpen && 'border-zinc-700 text-zinc-200 bg-zinc-800/80'
        )}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label="Filter tasks by timeframe"
      >
        <span>{activeOption.label}</span>
        <ChevronDown
          size={14}
          className={cn(
            'text-zinc-500 transition-transform duration-200 ease-out shrink-0',
            isOpen && 'rotate-180 text-zinc-300'
          )}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.96 }}
            transition={{ duration: 0.14, ease: [0.4, 0, 0.2, 1] }}
            className={cn(
              'absolute left-0 top-full mt-1.5 z-50 w-52',
              'bg-zinc-900 border border-zinc-800 rounded-lg shadow-xl py-1',
              'overflow-hidden focus:outline-none'
            )}
            role="listbox"
            aria-label="Timeframe filter options"
          >
            <div className="px-3 py-1.5 text-[10px] font-medium tracking-wider uppercase text-zinc-500 border-b border-zinc-800/80">
              Filter by timeframe
            </div>
            {TIMEFRAME_OPTIONS.map((option) => {
              const isSelected = option.value === value
              const Icon = option.icon

              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => handleSelect(option.value)}
                  className={cn(
                    'w-full flex items-center justify-between px-3 py-2 text-left text-xs transition-colors cursor-pointer',
                    isSelected
                      ? 'bg-zinc-800/90 text-white font-medium'
                      : 'text-zinc-300 hover:bg-zinc-800/50 hover:text-white'
                  )}
                  role="option"
                  aria-selected={isSelected}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon
                      size={14}
                      className={cn(
                        'shrink-0',
                        isSelected ? 'text-white' : 'text-zinc-500',
                        option.badgeColor && !isSelected && 'text-rose-400'
                      )}
                    />
                    <div className="flex flex-col truncate">
                      <span className="truncate">{option.label}</span>
                      <span className="text-[10px] text-zinc-500 font-normal truncate">
                        {option.description}
                      </span>
                    </div>
                  </div>

                  {isSelected && (
                    <Check size={14} className="text-white shrink-0 ml-2" />
                  )}
                </button>
              )
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
