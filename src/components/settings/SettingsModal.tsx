// The settings dialog and its tabs

import { useId, useState, type KeyboardEvent } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { type SettingsTab } from '@/state/overlay'
import { CollectionManager } from './CollectionManager'
import { DataBackupTab } from './DataBackupTab'
import { PreferencesTab } from './PreferencesTab'
import { WorkspaceManager } from './WorkspaceManager'

const TABS: { id: SettingsTab; label: string }[] = [
  { id: 'data', label: 'Data & Backup' },
  { id: 'workspaces', label: 'Workspaces' },
  { id: 'collections', label: 'Collections' },
  { id: 'preferences', label: 'Preferences' },
]

interface SettingsModalProps {
  initialTab: SettingsTab
  profileId: string
  onClose: () => void
}

export function SettingsModal({ initialTab, profileId, onClose }: SettingsModalProps) {
  const id = useId()
  const [activeTab, setActiveTab] = useState(initialTab)

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const target = {
      ArrowRight: (index + 1) % TABS.length,
      ArrowLeft: (index - 1 + TABS.length) % TABS.length,
      Home: 0,
      End: TABS.length - 1,
    }[event.key]
    if (target === undefined) return
    event.preventDefault()
    setActiveTab(TABS[target].id)
    event.currentTarget.parentElement?.querySelectorAll('button')[target]?.focus()
  }

  return (
    <Dialog title="Settings" onClose={onClose} className="max-w-[680px] h-[720px]">
      <div
        role="tablist"
        aria-label="Settings"
        className="flex shrink-0 gap-1 px-3 py-2 border-b border-line overflow-x-auto"
      >
        {TABS.map((tab, index) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`${id}-${tab.id}`}
            aria-selected={tab.id === activeTab}
            aria-controls={`${id}-panel`}
            tabIndex={tab.id === activeTab ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className="shrink-0 min-h-9 pointer-coarse:min-h-11 px-3 rounded-lg text-[13px] text-muted hover:text-ink aria-selected:bg-raised aria-selected:text-ink aria-selected:font-medium"
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-${activeTab}`}
        className="flex-1 min-h-0 overflow-y-auto scrollbar-kanso p-5"
      >
        {activeTab === 'data' && <DataBackupTab />}
        {activeTab === 'workspaces' && <WorkspaceManager />}
        {activeTab === 'collections' && <CollectionManager key={profileId} profileId={profileId} />}
        {activeTab === 'preferences' && <PreferencesTab />}
      </div>
    </Dialog>
  )
}
