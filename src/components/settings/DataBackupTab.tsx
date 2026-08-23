// src/components/settings/DataBackupTab.tsx — Data & Backup settings tab with multi-profile support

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
import {
  exportCurrentProfileJSON,
  exportFullWorkspaceJSON,
  exportCurrentProfileMarkdown,
  exportFullWorkspaceMarkdown,
  importFromJSONFile,
  resetDatabaseToDefaults,
  type ImportResult,
} from '@/utils/exportImport'
import { useActiveProfile } from '@/hooks/useActiveProfile'
import { cn } from '@/lib/utils'

export function DataBackupTab() {
  const { activeProfile, activeProfileId } = useActiveProfile()

  const [isExporting, setIsExporting] = useState(false)
  const [isImporting, setIsImporting] = useState(false)
  const [importStatus, setImportStatus] = useState<{
    type: 'success' | 'error'
    message: string
  } | null>(null)

  // Reset Confirmation state
  const [confirmReset, setConfirmReset] = useState(false)
  const [isResetting, setIsResetting] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)

  // Export handlers
  const handleExportCurrentJSON = async () => {
    try {
      setIsExporting(true)
      await exportCurrentProfileJSON(activeProfileId)
    } catch {
      setImportStatus({ type: 'error', message: 'Failed to generate workspace JSON backup.' })
    } finally {
      setIsExporting(false)
    }
  }

  const handleExportFullJSON = async () => {
    try {
      setIsExporting(true)
      await exportFullWorkspaceJSON()
    } catch {
      setImportStatus({ type: 'error', message: 'Failed to generate full workspace backup.' })
    } finally {
      setIsExporting(false)
    }
  }

  const handleExportCurrentMarkdown = async () => {
    try {
      setIsExporting(true)
      await exportCurrentProfileMarkdown(activeProfileId)
    } catch {
      setImportStatus({ type: 'error', message: 'Failed to generate Markdown export.' })
    } finally {
      setIsExporting(false)
    }
  }

  const handleExportFullMarkdown = async () => {
    try {
      setIsExporting(true)
      await exportFullWorkspaceMarkdown()
    } catch {
      setImportStatus({ type: 'error', message: 'Failed to generate combined Markdown export.' })
    } finally {
      setIsExporting(false)
    }
  }

  // Import handler
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setIsImporting(true)
    setImportStatus(null)

    const result: ImportResult = await importFromJSONFile(file)
    if (result.success) {
      if (result.type === 'single_profile') {
        setImportStatus({
          type: 'success',
          message: `Successfully imported workspace "${result.profileName || 'Workspace'}" with ${result.taskCount ?? 0} tasks and ${result.collectionCount ?? 0} collections.`,
        })
      } else {
        setImportStatus({
          type: 'success',
          message: `Successfully restored full backup: ${result.profileCount ?? 1} workspaces, ${result.taskCount ?? 0} tasks, and ${result.collectionCount ?? 0} collections.`,
        })
      }
    } else {
      setImportStatus({
        type: 'error',
        message: result.error || 'Failed to import backup file.',
      })
    }

    setIsImporting(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  // Reset database handler
  const handleResetDatabase = async () => {
    if (!confirmReset) {
      setConfirmReset(true)
      return
    }

    setIsResetting(true)
    try {
      await resetDatabaseToDefaults()
      setConfirmReset(false)
      setImportStatus({
        type: 'success',
        message: 'Database reset to default template workspaces, tasks, and collections.',
      })
    } catch (err) {
      setImportStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to reset database.',
      })
    } finally {
      setIsResetting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Status notification */}
      {importStatus && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className={cn(
            'p-3 rounded-lg text-xs flex items-start gap-2.5 border',
            importStatus.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
          )}
        >
          {importStatus.type === 'success' ? (
            <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle size={15} className="shrink-0 mt-0.5" />
          )}
          <span className="leading-relaxed">{importStatus.message}</span>
        </motion.div>
      )}

      {/* 1. Active Workspace Export Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-medium text-zinc-200 flex items-center gap-1.5">
              <Briefcase size={14} className="text-sky-400" />
              <span>Export Current Workspace ({activeProfile.name})</span>
            </h3>
            <p className="text-xs text-zinc-500">
              Download tasks and collections scoped specifically to your &ldquo;{activeProfile.name}&rdquo; workspace.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => void handleExportCurrentJSON()}
            disabled={isExporting}
            className="flex flex-col items-start p-3.5 rounded-xl border border-zinc-800 bg-zinc-950/40 hover:bg-zinc-800/60 hover:border-zinc-700 transition-all text-left cursor-pointer group"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200 group-hover:text-white mb-1">
              <Download size={14} className="text-sky-400" />
              <span>Workspace JSON</span>
            </div>
            <p className="text-[11px] text-zinc-500">
              Single-profile JSON backup (Schema v2) for {activeProfile.name}.
            </p>
          </button>

          <button
            type="button"
            onClick={() => void handleExportCurrentMarkdown()}
            disabled={isExporting}
            className="flex flex-col items-start p-3.5 rounded-xl border border-zinc-800 bg-zinc-950/40 hover:bg-zinc-800/60 hover:border-zinc-700 transition-all text-left cursor-pointer group"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200 group-hover:text-white mb-1">
              <FileText size={14} className="text-emerald-400" />
              <span>Workspace Markdown</span>
            </div>
            <p className="text-[11px] text-zinc-500">
              Checklist of {activeProfile.name} tasks organized by Eisenhower quadrants.
            </p>
          </button>
        </div>
      </div>

      {/* 2. Full Multi-Workspace Backup Section */}
      <div className="space-y-3 pt-4 border-t border-zinc-800/80">
        <div>
          <h3 className="text-sm font-medium text-zinc-200 flex items-center gap-1.5">
            <Layers size={14} className="text-purple-400" />
            <span>Full Workspace Backup (All Profiles)</span>
          </h3>
          <p className="text-xs text-zinc-500">
            Export a complete snapshot of all workspaces, collections, and matrix tasks.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => void handleExportFullJSON()}
            disabled={isExporting}
            className="flex flex-col items-start p-3.5 rounded-xl border border-zinc-800 bg-zinc-950/40 hover:bg-zinc-800/60 hover:border-zinc-700 transition-all text-left cursor-pointer group"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200 group-hover:text-white mb-1">
              <Download size={14} className="text-purple-400" />
              <span>Full Backup (JSON)</span>
            </div>
            <p className="text-[11px] text-zinc-500">
              Complete multi-profile backup with schema v2 for full instance restore.
            </p>
          </button>

          <button
            type="button"
            onClick={() => void handleExportFullMarkdown()}
            disabled={isExporting}
            className="flex flex-col items-start p-3.5 rounded-xl border border-zinc-800 bg-zinc-950/40 hover:bg-zinc-800/60 hover:border-zinc-700 transition-all text-left cursor-pointer group"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200 group-hover:text-white mb-1">
              <FileText size={14} className="text-emerald-400" />
              <span>All Workspaces (Markdown)</span>
            </div>
            <p className="text-[11px] text-zinc-500">
              Combined markdown document with sections for each workspace.
            </p>
          </button>
        </div>
      </div>

      {/* 3. Import Section */}
      <div className="space-y-3 pt-4 border-t border-zinc-800/80">
        <div>
          <h3 className="text-sm font-medium text-zinc-200">Import Backup File</h3>
          <p className="text-xs text-zinc-500">
            Restore from a Single Profile backup or Full Workspace JSON file with Zod validation.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isImporting}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 text-zinc-200 transition-colors cursor-pointer"
          >
            <Upload size={13} />
            <span>{isImporting ? 'Validating & Importing…' : 'Select Backup (.json)'}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
          <span className="text-[11px] text-zinc-500">
            Supports Schema v1 & v2 (Auto-detected)
          </span>
        </div>
      </div>

      {/* 4. Reset Database Section */}
      <div className="space-y-3 pt-4 border-t border-zinc-800/80">
        <div>
          <h3 className="text-sm font-medium text-rose-400">Danger Zone: Reset Database</h3>
          <p className="text-xs text-zinc-500">
            Clear all IndexedDB storage and reseed default template workspaces and tasks.
          </p>
        </div>

        {confirmReset ? (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-2">
            <p className="text-xs text-rose-300 font-medium">
              Are you sure? This will delete all custom workspaces, tasks, and collections permanently.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleResetDatabase()}
                disabled={isResetting}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white transition-colors cursor-pointer"
              >
                {isResetting ? 'Resetting…' : 'Confirm Reset All Data'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-200 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium bg-rose-500/10 border border-rose-500/30 text-rose-300 hover:bg-rose-500/20 transition-colors cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>Reset Workspace to Defaults</span>
          </button>
        )}
      </div>
    </div>
  )
}
