// Search tasks and run commands. Opened with Ctrl/⌘ K.

import { useRef, useState } from 'react'
import { Command } from 'cmdk'
import {
  Download,
  FileText,
  FolderPlus,
  Keyboard,
  LayoutGrid,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Upload,
} from 'lucide-react'
import { QUADRANT_META, QUADRANTS, type Collection, type Quadrant, type Task } from '@/db'
import { useTasks } from '@/hooks/useTasks'
import { keysLabel, type ShortcutId } from '@/shortcuts/registry'
import { type SettingsTab } from '@/state/overlay'
import { Dialog } from './ui/Dialog'

export type ExportFormat = 'json' | 'markdown'

interface CommandPaletteProps {
  profileId: string
  collections: Collection[]
  onClose: () => void
  /** These replace the palette with another dialog. */
  onOpenTask: (task: Task) => void
  onCreateTask: (quadrant: Quadrant) => void
  onAddCollection: () => void
  onOpenSettings: (tab: SettingsTab) => void
  onShowShortcuts: () => void
  /** Save the workspace as a file. */
  onExport: (format: ExportFormat) => void
  onSelectCollection: (id: string | null) => void
}

const MAX_RESULTS = 8

export function CommandPalette({
  profileId,
  collections,
  onClose,
  onOpenTask,
  onCreateTask,
  onAddCollection,
  onOpenSettings,
  onShowShortcuts,
  onExport,
  onSelectCollection,
}: CommandPaletteProps) {
  const [search, setSearch] = useState('')
  // Otherwise the dialog focuses cmdk's root element, and typing does nothing.
  const inputRef = useRef<HTMLInputElement>(null)
  const { tasks } = useTasks({ profileId })

  const query = search.trim().toLowerCase()
  const results =
    query.length > 1
      ? tasks
          .filter(
            (task) =>
              task.title.toLowerCase().includes(query) ||
              task.tags?.some((tag) => tag.toLowerCase().includes(query))
          )
          .slice(0, MAX_RESULTS)
      : []

  const selectCollection = (id: string | null) => {
    onSelectCollection(id)
    onClose()
  }

  const exportAs = (format: ExportFormat) => {
    onExport(format)
    onClose()
  }

  return (
    <Dialog
      title="Command palette"
      hideHeader
      onClose={onClose}
      initialFocus={inputRef}
      className="mt-[12vh] max-w-[600px]"
    >
      <Command label="Command palette" shouldFilter={false} className="flex flex-col min-h-0">
        <div className="flex items-center gap-3 shrink-0 px-4 border-b border-line-strong">
          <Search size={16} aria-hidden className="shrink-0 text-muted" />
          <Command.Input
            ref={inputRef}
            value={search}
            onValueChange={setSearch}
            placeholder="Search tasks or choose a command"
            className="flex-1 min-w-0 my-1.5 px-1.5 min-h-10 rounded bg-transparent text-[15px] placeholder:text-muted"
          />
          <kbd className="text-[11px] font-mono text-muted">Esc</kbd>
        </div>

        <Command.List className="max-h-[min(380px,60vh)] overflow-y-auto scrollbar-kanso p-2">
          <Command.Empty className="py-8 text-center text-[13px] text-muted">No results found</Command.Empty>

          {results.length > 0 && (
            <Command.Group heading="Tasks">
              {results.map((task) => (
                <Command.Item key={task.id} value={task.id} onSelect={() => onOpenTask(task)}>
                  <Dot color={QUADRANT_META[task.quadrant].accent} />
                  <span className="flex-1 truncate">{task.title}</span>
                  <span className="text-xs text-muted">{QUADRANT_META[task.quadrant].label}</span>
                </Command.Item>
              ))}
            </Command.Group>
          )}

          {!query && (
            <>
              <Command.Group heading="Create task">
                {QUADRANTS.map((quadrant) => (
                  <Command.Item key={quadrant} value={`create-${quadrant}`} onSelect={() => onCreateTask(quadrant)}>
                    <Plus size={14} aria-hidden style={{ color: QUADRANT_META[quadrant].accent }} />
                    New task in {QUADRANT_META[quadrant].label}
                    <Keys of={`new-task-${quadrant}`} />
                  </Command.Item>
                ))}
              </Command.Group>

              <Command.Group heading="Collections">
                <Command.Item value="collection-all" onSelect={() => selectCollection(null)}>
                  <LayoutGrid size={14} aria-hidden />
                  All tasks
                </Command.Item>
                {collections.map((collection) => (
                  <Command.Item
                    key={collection.id}
                    value={`collection-${collection.id}`}
                    onSelect={() => selectCollection(collection.id)}
                  >
                    <Dot color={collection.color} />
                    <span className="truncate">{collection.name}</span>
                  </Command.Item>
                ))}
                <Command.Item value="collection-new" onSelect={onAddCollection}>
                  <FolderPlus size={14} aria-hidden />
                  New collection…
                </Command.Item>
              </Command.Group>

              <Command.Group heading="Settings and data">
                <Command.Item value="settings-workspaces" onSelect={() => onOpenSettings('workspaces')}>
                  <Settings size={14} aria-hidden />
                  Manage workspaces…
                </Command.Item>
                <Command.Item value="settings-preferences" onSelect={() => onOpenSettings('preferences')}>
                  <SlidersHorizontal size={14} aria-hidden />
                  Preferences…
                </Command.Item>
                <Command.Item value="shortcuts" onSelect={onShowShortcuts}>
                  <Keyboard size={14} aria-hidden />
                  Keyboard shortcuts…
                  <Keys of="help" />
                </Command.Item>
                <Command.Item value="export-json" onSelect={() => exportAs('json')}>
                  <Download size={14} aria-hidden />
                  Export this workspace as JSON
                </Command.Item>
                <Command.Item value="export-markdown" onSelect={() => exportAs('markdown')}>
                  <FileText size={14} aria-hidden />
                  Export this workspace as Markdown
                </Command.Item>
                <Command.Item value="import" onSelect={() => onOpenSettings('data')}>
                  <Upload size={14} aria-hidden />
                  Import data…
                </Command.Item>
              </Command.Group>
            </>
          )}
        </Command.List>
      </Command>
    </Dialog>
  )
}

function Keys({ of }: { of: ShortcutId }) {
  return (
    <kbd aria-hidden className="ml-auto text-[11px] font-mono">
      {keysLabel(of)}
    </kbd>
  )
}

function Dot({ color }: { color?: string }) {
  return <span aria-hidden className="size-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
}
