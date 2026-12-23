// src/components/settings/DataBackupTab.tsx — Export, import with a preview, and reset

import { useState, useRef } from 'react'
import { motion } from 'framer-motion'
import {
  Download,
  Upload,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Layers,
  Briefcase,
} from 'lucide-react'
import { downloadText, exportFilename } from '@/backup/download'
import { createBackup } from '@/backup/json'
import { createMarkdown } from '@/backup/markdown'
import { previewJson, previewMarkdown, type PendingImport } from '@/backup/preview'
import { resetToSampleData } from '@/db/seed'
import { useActiveProfile } from '@/hooks/useActiveProfile'
import { cn } from '@/lib/utils'

const IMPORT_BUTTON_CLASS =
  'w-full sm:w-auto min-h-[48px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 active:scale-95 text-zinc-200 transition-all cursor-pointer shadow-sm'

// A ref callback: messages appear at the top and previews at the bottom of a scrolling tab.
const revealOnMount = (element: HTMLElement | null) => element?.scrollIntoView({ block: 'nearest' })

export function DataBackupTab() {
  const { activeProfile, activeProfileId } = useActiveProfile()

  const [isBusy, setIsBusy] = useState(false)
  const [status, setStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)

  const jsonInputRef = useRef<HTMLInputElement>(null)
  const markdownInputRef = useRef<HTMLInputElement>(null)

  /** Run one action at a time and show how it failed, or its success message. */
  const run = async (action: () => Promise<string | void>) => {
    setIsBusy(true)
    setStatus(null)
    try {
      const message = await action()
      if (message) setStatus({ type: 'success', message })
    } catch (err) {
      setStatus({ type: 'error', message: err instanceof Error ? err.message : 'Something went wrong.' })
    } finally {
      setIsBusy(false)
    }
  }

  const exportJson = (label: string, profileId?: string) =>
    run(async () => {
      const backup = await createBackup(profileId)
      downloadText(JSON.stringify(backup, null, 2), exportFilename(label, 'json'))
    })

  const exportMarkdown = (label: string, profileId?: string) =>
    run(async () => {
      downloadText(await createMarkdown(profileId), exportFilename(label, 'md'))
    })

  const handleFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    preview: (file: File) => Promise<PendingImport>
  ) => {
    const input = e.currentTarget
    const file = input.files?.[0]
    if (!file) return
    setPendingImport(null)
    await run(async () => setPendingImport(await preview(file)))
    // Let the same file be chosen again.
    input.value = ''
  }

  const handleConfirmImport = (pending: PendingImport) =>
    run(async () => {
      setPendingImport(null)
      await pending.apply()
      return pending.successMessage
    })

  const handleReset = () =>
    run(async () => {
      setConfirmReset(false)
      await resetToSampleData()
      return 'Kanso was reset to the default workspaces and sample tasks.'
    })

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Status notification */}
      {status && (
        <motion.div
          ref={revealOnMount}
          role={status.type === 'error' ? 'alert' : 'status'}
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className={cn(
            'p-3.5 rounded-xl text-xs flex items-start gap-2.5 border',
            status.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
          )}
        >
          {status.type === 'success' ? (
            <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          )}
          <span className="leading-relaxed whitespace-pre-line break-words min-w-0">{status.message}</span>
        </motion.div>
      )}

      {/* 1. Active Workspace Export Section */}
      <div className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-zinc-200 flex items-center gap-1.5">
            <Briefcase size={15} className="text-sky-400" />
            <span>Export Current Workspace ({activeProfile.name})</span>
          </h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            Download tasks and collections scoped specifically to your &ldquo;{activeProfile.name}&rdquo; workspace.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => void exportJson(`${activeProfile.name}-backup`, activeProfileId)}
            disabled={isBusy}
            className="flex flex-col items-start min-h-[48px] p-4 rounded-xl border border-zinc-800 bg-zinc-950/40 hover:bg-zinc-800/60 hover:border-zinc-700 active:scale-[0.99] transition-all text-left cursor-pointer group shadow-sm"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200 group-hover:text-white mb-1">
              <Download size={15} className="text-sky-400 shrink-0" />
              <span>Workspace JSON</span>
            </div>
            <p className="text-[11px] text-zinc-500 leading-normal">
              JSON backup of {activeProfile.name}, for restoring it later.
            </p>
          </button>

          <button
            type="button"
            onClick={() => void exportMarkdown(`${activeProfile.name}-tasks`, activeProfileId)}
            disabled={isBusy}
            className="flex flex-col items-start min-h-[48px] p-4 rounded-xl border border-zinc-800 bg-zinc-950/40 hover:bg-zinc-800/60 hover:border-zinc-700 active:scale-[0.99] transition-all text-left cursor-pointer group shadow-sm"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200 group-hover:text-white mb-1">
              <FileText size={15} className="text-emerald-400 shrink-0" />
              <span>Workspace Markdown</span>
            </div>
            <p className="text-[11px] text-zinc-500 leading-normal">
              Checklist of {activeProfile.name} tasks organized by Eisenhower quadrants.
            </p>
          </button>
        </div>
      </div>

      {/* 2. Full Multi-Workspace Backup Section */}
      <div className="space-y-3 pt-3 border-t border-zinc-800/80">
        <div>
          <h3 className="text-sm font-semibold text-zinc-200 flex items-center gap-1.5">
            <Layers size={15} className="text-purple-400" />
            <span>Full Workspace Backup (All Profiles)</span>
          </h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            Export a complete snapshot of all workspaces, collections, and matrix tasks.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => void exportJson('full-backup')}
            disabled={isBusy}
            className="flex flex-col items-start min-h-[48px] p-4 rounded-xl border border-zinc-800 bg-zinc-950/40 hover:bg-zinc-800/60 hover:border-zinc-700 active:scale-[0.99] transition-all text-left cursor-pointer group shadow-sm"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200 group-hover:text-white mb-1">
              <Download size={15} className="text-purple-400 shrink-0" />
              <span>Full Backup (JSON)</span>
            </div>
            <p className="text-[11px] text-zinc-500 leading-normal">
              Every workspace in one file, for a full restore.
            </p>
          </button>

          <button
            type="button"
            onClick={() => void exportMarkdown('all-workspaces')}
            disabled={isBusy}
            className="flex flex-col items-start min-h-[48px] p-4 rounded-xl border border-zinc-800 bg-zinc-950/40 hover:bg-zinc-800/60 hover:border-zinc-700 active:scale-[0.99] transition-all text-left cursor-pointer group shadow-sm"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200 group-hover:text-white mb-1">
              <FileText size={15} className="text-emerald-400 shrink-0" />
              <span>All Workspaces (Markdown)</span>
            </div>
            <p className="text-[11px] text-zinc-500 leading-normal">
              Combined markdown document with sections for each workspace.
            </p>
          </button>
        </div>
      </div>

      {/* 3. Import Section */}
      <div className="space-y-3 pt-3 border-t border-zinc-800/80">
        <div>
          <h3 className="text-sm font-semibold text-zinc-200">Import</h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            A JSON backup restores a workspace or all of Kanso. A Markdown file only adds tasks to
            &ldquo;{activeProfile.name}&rdquo;. You see a preview before anything changes.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <button
            type="button"
            onClick={() => jsonInputRef.current?.click()}
            disabled={isBusy}
            className={IMPORT_BUTTON_CLASS}
          >
            <Upload size={15} />
            <span>Restore JSON backup…</span>
          </button>
          <button
            type="button"
            onClick={() => markdownInputRef.current?.click()}
            disabled={isBusy}
            className={IMPORT_BUTTON_CLASS}
          >
            <FileText size={15} />
            <span>Add from Markdown…</span>
          </button>
          <input
            ref={jsonInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleFileChange(e, previewJson)}
            className="hidden"
            aria-label="JSON backup file"
          />
          <input
            ref={markdownInputRef}
            type="file"
            accept=".md,.markdown,text/markdown"
            onChange={(e) => void handleFileChange(e, (file) => previewMarkdown(file, activeProfileId))}
            className="hidden"
            aria-label="Markdown file"
          />
        </div>

        {pendingImport && (
          <div
            ref={revealOnMount}
            role="group"
            aria-label="Import preview"
            className={cn(
              'p-4 rounded-xl border space-y-3 shadow-sm',
              pendingImport.isDestructive
                ? 'bg-rose-500/10 border-rose-500/30'
                : 'bg-zinc-950/40 border-zinc-700'
            )}
          >
            <p className="text-xs font-semibold text-zinc-100">{pendingImport.title}</p>
            {pendingImport.details.map((detail) => (
              <p key={detail} className="text-xs text-zinc-300 leading-relaxed break-words">
                {detail}
              </p>
            ))}
            <div className="flex flex-col sm:flex-row items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleConfirmImport(pendingImport)}
                className={cn(
                  'w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold active:scale-95 transition-all cursor-pointer',
                  pendingImport.isDestructive
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : 'bg-white hover:bg-zinc-200 text-zinc-950'
                )}
              >
                {pendingImport.confirmLabel}
              </button>
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60 transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 4. Reset Database Section */}
      <div className="space-y-3 pt-3 border-t border-zinc-800/80">
        <div>
          <h3 className="text-sm font-semibold text-rose-400">Danger Zone: Reset Database</h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            Delete every workspace, then start again with the default ones and sample tasks.
          </p>
        </div>

        {confirmReset ? (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-3 shadow-sm">
            <p className="text-xs text-rose-300 font-medium leading-relaxed">
              Are you sure? This will delete all custom workspaces, tasks, and collections permanently.
            </p>
            <div className="flex flex-col sm:flex-row items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleReset()}
                disabled={isBusy}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 active:scale-95 text-white transition-all cursor-pointer text-center"
              >
                Confirm Reset All Data
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60 transition-colors cursor-pointer text-center"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="w-full sm:w-auto min-h-[48px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-rose-500/10 border border-rose-500/30 text-rose-300 hover:bg-rose-500/20 active:scale-95 transition-all cursor-pointer"
          >
            <RotateCcw size={15} />
            <span>Reset Workspace to Defaults</span>
          </button>
        )}
      </div>
    </div>
  )
}
