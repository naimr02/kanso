// src/components/TopBar.tsx — Sticky top application bar with workspace profile switcher, breadcrumbs, timeframe dropdown, and actions

import { BarChart2, Search, Plus, Download, Edit3 } from 'lucide-react'
import { type Collection } from '@/db'
import { type TimeframeFilter } from '@/hooks/useMatrixFilter'
import { useActiveProfile } from '@/hooks/useActiveProfile'
import { TimeFilterDropdown } from './layout/TimeFilterDropdown'
import { ProfilePopover } from './layout/ProfilePopover'
import { cn } from '@/lib/utils'

interface TopBarProps {
  activeCollectionId: string | null
  collections: Collection[]
  timeframe: TimeframeFilter
  onTimeframeChange: (timeframe: TimeframeFilter) => void
  onQuickAdd: () => void
  onExport: () => void
  onCommandPalette: () => void
  onMobileMenuToggle: () => void
  onEditActiveCollection?: (collection: Collection) => void
  onOpenSettings?: () => void
  onOpenOverview?: () => void
}

export function TopBar({
  activeCollectionId,
  collections,
  timeframe,
  onTimeframeChange,
  onQuickAdd,
  onExport,
  onCommandPalette,
  onMobileMenuToggle,
  onEditActiveCollection,
  onOpenSettings,
  onOpenOverview,
}: TopBarProps) {
  const { activeProfile } = useActiveProfile()
  const activeCollection = collections.find((c) => c.id === activeCollectionId)

  return (
    <header
      className={cn(
        'w-full sticky top-0 z-40 shrink-0',
        'border-b border-[#27272a]',
        'bg-[#09090b]/80 backdrop-blur-md',
        'flex items-center justify-between px-6 py-2.5'
      )}
      role="banner"
    >
      {/* Left — breadcrumbs */}
      <div className="flex items-center gap-2">
        {/* Mobile menu */}
        <button
          className="md:hidden text-zinc-400 hover:text-on-surface p-1 rounded transition-colors cursor-pointer"
          onClick={onMobileMenuToggle}
          aria-label="Toggle menu"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="4" y1="6" x2="20" y2="6" />
            <line x1="4" y1="12" x2="20" y2="12" />
            <line x1="4" y1="18" x2="20" y2="18" />
          </svg>
        </button>

        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="hidden md:flex items-center gap-2 text-[13px] text-zinc-500"
        >
          <span className="font-medium text-zinc-300 transition-colors flex items-center gap-1.5">
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: activeProfile.color || '#38bdf8' }}
            />
            <span>{activeProfile.name}</span>
          </span>

          {activeCollection && (
            <>
              <span className="text-zinc-700">/</span>
              <button
                type="button"
                onClick={() => onEditActiveCollection?.(activeCollection)}
                className="group/col inline-flex items-center gap-1.5 font-medium transition-colors hover:brightness-110 cursor-pointer"
                style={{ color: activeCollection.color }}
                title={`Click to edit ${activeCollection.name}`}
              >
                <span>{activeCollection.name}</span>
                <Edit3
                  size={11}
                  className="opacity-0 group-hover/col:opacity-80 transition-opacity text-zinc-400"
                />
              </button>
            </>
          )}

          <span className="text-zinc-700">/</span>

          {/* Timeframe Filter Dropdown */}
          <TimeFilterDropdown value={timeframe} onChange={onTimeframeChange} />
        </nav>
      </div>

      {/* Right — action buttons */}
      <div className="flex items-center gap-3">
        {/* Quick Add */}
        <button
          onClick={onQuickAdd}
          className={cn(
            'hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded',
            'bg-white text-[#09090b] text-[13px] font-medium',
            'hover:bg-white/90 transition-colors border border-transparent',
            'active:scale-[0.98] cursor-pointer'
          )}
          aria-label="Quick add task (hotkey C)"
          title="Quick add (C)"
        >
          <Plus size={15} />
          Quick Add
        </button>

        {/* Export / Settings */}
        <button
          onClick={onExport}
          className={cn(
            'hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded',
            'bg-transparent text-on-surface text-[13px] font-medium',
            'border border-[#27272a] hover:border-[#3f3f46] hover:bg-[#18181b]',
            'transition-colors cursor-pointer'
          )}
          aria-label="Export data"
        >
          <Download size={13} />
          Export
        </button>

        {/* Icon buttons */}
        <div className="flex items-center gap-1 text-zinc-400">
          {/* Overview & Velocity Analytics Button */}
          <button
            onClick={() => onOpenOverview?.()}
            className="p-1.5 hover:text-zinc-200 hover:bg-[#18181b] rounded transition-colors cursor-pointer"
            aria-label="View workspace overview and velocity analytics"
            title="Overview & Velocity Analytics"
          >
            <BarChart2 size={18} />
          </button>

          {/* Global Search / Command Palette */}
          <button
            onClick={onCommandPalette}
            className="p-1.5 hover:text-zinc-200 hover:bg-[#18181b] rounded transition-colors cursor-pointer"
            aria-label="Open command palette (Cmd+K)"
            title="Command palette (⌘K)"
          >
            <Search size={18} />
          </button>
        </div>

        {/* Profile & Workspace Switcher Popover */}
        <ProfilePopover onOpenSettings={onOpenSettings} />
      </div>
    </header>
  )
}
