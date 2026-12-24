// The sidebar on wide screens, and the same navigation as a drawer on narrow ones

import { ChevronLeft, ChevronRight, Settings } from 'lucide-react'
import { Dialog } from '@/components/ui/Dialog'
import { iconButton } from '@/components/ui/styles'
import { cn } from '@/lib/utils'
import { ariaKeys, keysLabel } from '@/shortcuts/registry'
import { CollectionList, type CollectionListProps } from './CollectionList'

interface NavigationRailProps extends Omit<CollectionListProps, 'isCollapsed'> {
  isExpanded: boolean
  onToggle: () => void
  onOpenSettings: () => void
}

const settingsButton =
  'flex items-center gap-2.5 min-h-9 pointer-coarse:min-h-11 w-full rounded-lg text-[13px] text-muted hover:text-ink hover:bg-panel'

export function NavigationRail({ isExpanded, onToggle, onOpenSettings, ...list }: NavigationRailProps) {
  return (
    <nav
      aria-label="Collections and settings"
      className={cn(
        'hidden md:flex flex-col h-dvh shrink-0 p-2 border-r border-line bg-canvas transition-[width] duration-200',
        isExpanded ? 'w-60' : 'w-14'
      )}
    >
      <div className={cn('flex items-center mb-6 mt-2', isExpanded ? 'justify-between pl-3' : 'flex-col gap-2')}>
        <span className="flex items-center gap-2.5">
          <img src="/kanso-logo.svg" alt="" className="size-5 rounded shrink-0" />
          <span className={cn('font-bold text-sm tracking-widest', !isExpanded && 'sr-only')}>KANSO</span>
        </span>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={isExpanded}
          aria-label="Sidebar"
          aria-keyshortcuts={ariaKeys('toggle-sidebar')}
          title={`${isExpanded ? 'Collapse' : 'Expand'} sidebar (${keysLabel('toggle-sidebar')})`}
          className={iconButton}
        >
          {isExpanded ? <ChevronLeft size={16} aria-hidden /> : <ChevronRight size={16} aria-hidden />}
        </button>
      </div>

      <CollectionList {...list} isCollapsed={!isExpanded} />

      <button
        type="button"
        onClick={onOpenSettings}
        title={isExpanded ? undefined : 'Settings'}
        className={cn(settingsButton, 'mt-auto', isExpanded ? 'px-3' : 'justify-center')}
      >
        <Settings size={17} aria-hidden className="shrink-0" />
        <span className={isExpanded ? undefined : 'sr-only'}>Settings</span>
      </button>
    </nav>
  )
}

interface NavigationDrawerProps extends Omit<CollectionListProps, 'isCollapsed'> {
  onClose: () => void
  onOpenSettings: () => void
}

export function NavigationDrawer({ onClose, onOpenSettings, onSelect, ...list }: NavigationDrawerProps) {
  return (
    <Dialog
      title="Navigation"
      onClose={onClose}
      className="m-0 w-[85vw] max-w-80 h-dvh max-h-dvh rounded-none border-y-0 border-l-0 animate-slide-in-left"
    >
      <nav aria-label="Collections and settings" className="flex-1 flex flex-col min-h-0 p-3 bg-canvas">
        <CollectionList
          {...list}
          onSelect={(id) => {
            onSelect(id)
            onClose()
          }}
        />
        <button type="button" onClick={onOpenSettings} className={cn(settingsButton, 'mt-auto px-3')}>
          <Settings size={17} aria-hidden />
          Settings
        </button>
      </nav>
    </Dialog>
  )
}
