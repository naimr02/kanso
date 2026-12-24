// Where you are, the timeframe filter, and the main actions

import { CalendarRange, ChevronDown, Download, MenuIcon, Plus, Search } from 'lucide-react'
import { type Collection } from '@/db'
import { useActiveProfile } from '@/hooks/useActiveProfile'
import { type TimeframeFilter } from '@/lib/dates'
import { cn } from '@/lib/utils'
import { ariaKeys, keysLabel } from '@/shortcuts/registry'
import { WorkspaceMenu } from './layout/WorkspaceMenu'
import { Menu } from './ui/Menu'
import { iconButton, primaryButton, secondaryButton } from './ui/styles'

const TIMEFRAMES: { value: TimeframeFilter; label: string; description: string }[] = [
  { value: 'all', label: 'Any time', description: 'With or without a due date' },
  { value: 'today', label: 'Today', description: 'Due today or earlier' },
  { value: 'this_week', label: 'This week', description: 'Due Monday to Sunday' },
  { value: 'overdue', label: 'Overdue', description: 'Past due and not completed' },
]

interface TopBarProps {
  activeCollection: Collection | undefined
  timeframe: TimeframeFilter
  onTimeframeChange: (timeframe: TimeframeFilter) => void
  onQuickAdd: () => void
  onExport: () => void
  onCommandPalette: () => void
  onOpenNavigation: () => void
  onManageWorkspaces: () => void
}

export function TopBar({
  activeCollection,
  timeframe,
  onTimeframeChange,
  onQuickAdd,
  onExport,
  onCommandPalette,
  onOpenNavigation,
  onManageWorkspaces,
}: TopBarProps) {
  const { activeProfile } = useActiveProfile()
  const activeTimeframe = TIMEFRAMES.find((option) => option.value === timeframe) ?? TIMEFRAMES[0]

  return (
    <header className="flex items-center gap-1.5 md:gap-3 shrink-0 px-2 md:px-6 py-2 border-b border-line bg-canvas">
      <button type="button" onClick={onOpenNavigation} aria-label="Open navigation" className={cn(iconButton, 'md:hidden')}>
        <MenuIcon size={19} aria-hidden />
      </button>

      <h1 className="min-w-0 truncate text-[13px] font-medium">
        {activeProfile.name}
        {activeCollection && (
          <>
            <span className="text-muted"> / </span>
            <span
              aria-hidden
              className="inline-block size-2 mr-1.5 rounded-full"
              style={{ backgroundColor: activeCollection.color }}
            />
            {activeCollection.name}
          </>
        )}
      </h1>

      <Menu
        label={`Timeframe: ${activeTimeframe.label}`}
        className={cn(secondaryButton, 'shrink-0 px-2.5 border-line-strong')}
        groups={[
          {
            label: 'Show tasks due',
            items: TIMEFRAMES.map((option) => ({
              id: option.value,
              label: option.label,
              description: option.description,
              isChecked: option.value === timeframe,
              onSelect: () => onTimeframeChange(option.value),
            })),
          },
        ]}
      >
        <CalendarRange size={14} aria-hidden className="text-muted" />
        <span className={cn(timeframe === 'all' && 'max-md:hidden')}>{activeTimeframe.label}</span>
        <ChevronDown size={13} aria-hidden className="text-muted" />
      </Menu>

      <div className="ml-auto flex items-center gap-1.5 md:gap-2 shrink-0">
        <button
          type="button"
          onClick={onQuickAdd}
          aria-keyshortcuts={ariaKeys('new-task')}
          title={`Quick add (${keysLabel('new-task')})`}
          className={cn(primaryButton, 'max-md:px-0 max-md:size-9 max-md:pointer-coarse:size-11')}
        >
          <Plus size={16} aria-hidden />
          <span className="max-md:sr-only">Quick add</span>
        </button>
        <button type="button" onClick={onExport} className={cn(secondaryButton, 'max-md:hidden')}>
          <Download size={14} aria-hidden />
          Export
        </button>
        <button
          type="button"
          onClick={onCommandPalette}
          aria-label="Search and commands"
          aria-keyshortcuts={ariaKeys('palette')}
          title={`Search and commands (${keysLabel('palette')})`}
          className={iconButton}
        >
          <Search size={18} aria-hidden />
        </button>
        <WorkspaceMenu onManage={onManageWorkspaces} />
      </div>
    </header>
  )
}
