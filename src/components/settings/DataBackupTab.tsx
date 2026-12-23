// Export, import with a preview, storage protection, and reset

import { useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { Download, FileText, RotateCcw, ShieldCheck, Upload } from 'lucide-react'
import { downloadText, exportFilename } from '@/backup/download'
import { createBackup } from '@/backup/json'
import { createMarkdown } from '@/backup/markdown'
import { previewJson, previewMarkdown, type PendingImport } from '@/backup/preview'
import { dangerButton, ghostButton, primaryButton, secondaryButton } from '@/components/ui/styles'
import { resetToSampleData } from '@/db/seed'
import { useActiveProfile } from '@/hooks/useActiveProfile'
import { usePersistentStorage } from '@/hooks/usePersistentStorage'
import { cn } from '@/lib/utils'

// A ref callback: messages appear at the top and previews at the bottom of a scrolling tab.
const revealOnMount = (element: HTMLElement | null) => element?.scrollIntoView({ block: 'nearest' })

export function DataBackupTab() {
  const { activeProfile, activeProfileId } = useActiveProfile()

  const { persistence, request } = usePersistentStorage()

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
    e: ChangeEvent<HTMLInputElement>,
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

  const handleProtect = () =>
    run(async () => {
      if ((await request()) !== 'persistent') {
        throw new Error('Your browser declined. Installing Kanso or bookmarking it often helps.')
      }
      return 'Your browser will keep this data until you delete it.'
    })

  const handleReset = () =>
    run(async () => {
      setConfirmReset(false)
      await resetToSampleData()
      return 'Kanso was reset to the default workspaces and sample tasks.'
    })

  return (
    <div className="space-y-6">
      {status && (
        <p
          ref={revealOnMount}
          role={status.type === 'error' ? 'alert' : 'status'}
          className={cn(
            'p-3 rounded-lg border text-[13px] whitespace-pre-line break-words',
            status.type === 'success' ? 'border-emerald-500/50 text-emerald-300' : 'border-rose-500/50 text-danger'
          )}
        >
          {status.message}
        </p>
      )}

      <Section title="Export this workspace" description={`The tasks and collections of ${activeProfile.name}.`}>
        <button
          type="button"
          onClick={() => void exportJson(`${activeProfile.name}-backup`, activeProfileId)}
          disabled={isBusy}
          className={secondaryButton}
        >
          <Download size={14} aria-hidden />
          Workspace backup (JSON)
        </button>
        <button
          type="button"
          onClick={() => void exportMarkdown(`${activeProfile.name}-tasks`, activeProfileId)}
          disabled={isBusy}
          className={secondaryButton}
        >
          <FileText size={14} aria-hidden />
          Workspace checklist (Markdown)
        </button>
      </Section>

      <Section title="Export everything" description="All workspaces with their tasks and collections.">
        <button
          type="button"
          onClick={() => void exportJson('full-backup')}
          disabled={isBusy}
          className={secondaryButton}
        >
          <Download size={14} aria-hidden />
          Full backup (JSON)
        </button>
        <button
          type="button"
          onClick={() => void exportMarkdown('all-workspaces')}
          disabled={isBusy}
          className={secondaryButton}
        >
          <FileText size={14} aria-hidden />
          Full checklist (Markdown)
        </button>
      </Section>

      <Section
        title="Import"
        description={`A JSON backup restores a workspace or all of Kanso. A Markdown file only adds tasks to “${activeProfile.name}”. You see a preview before anything changes.`}
      >
        <button
          type="button"
          onClick={() => jsonInputRef.current?.click()}
          disabled={isBusy}
          className={secondaryButton}
        >
          <Upload size={14} aria-hidden />
          Restore JSON backup…
        </button>
        <button
          type="button"
          onClick={() => markdownInputRef.current?.click()}
          disabled={isBusy}
          className={secondaryButton}
        >
          <FileText size={14} aria-hidden />
          Add from Markdown…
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

        {pendingImport && (
          <div
            ref={revealOnMount}
            role="group"
            aria-label="Import preview"
            className={cn(
              'w-full p-4 rounded-lg border space-y-2 text-[13px]',
              pendingImport.isDestructive ? 'border-rose-500/50 bg-rose-500/10' : 'border-control bg-raised'
            )}
          >
            <p className="font-semibold">{pendingImport.title}</p>
            {pendingImport.details.map((detail) => (
              <p key={detail} className="break-words">
                {detail}
              </p>
            ))}
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleConfirmImport(pendingImport)}
                className={pendingImport.isDestructive ? dangerButton : primaryButton}
              >
                {pendingImport.confirmLabel}
              </button>
              <button type="button" onClick={() => setPendingImport(null)} className={ghostButton}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </Section>

      {persistence !== 'unknown' && (
        <Section
          title="Protect stored data"
          description={
            persistence === 'persistent'
              ? 'Your browser keeps this data until you delete it.'
              : 'Your browser may delete this data when the disk is nearly full. You can ask it not to.'
          }
        >
          {persistence === 'best-effort' && (
            <button type="button" onClick={() => void handleProtect()} disabled={isBusy} className={secondaryButton}>
              <ShieldCheck size={14} aria-hidden />
              Keep my data
            </button>
          )}
        </Section>
      )}

      <Section
        title="Reset"
        description="Delete every workspace, then start again with the default ones and sample tasks."
      >
        {confirmReset ? (
          <div className="w-full p-4 rounded-lg border border-rose-500/50 bg-rose-500/10 text-[13px]">
            <p role="status">All your workspaces, tasks and collections will be deleted. This cannot be undone.</p>
            <div className="flex flex-wrap gap-2 pt-3">
              <button type="button" onClick={() => void handleReset()} disabled={isBusy} className={dangerButton}>
                Delete everything and reset
              </button>
              <button type="button" onClick={() => setConfirmReset(false)} className={ghostButton}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmReset(true)} className={cn(secondaryButton, 'text-danger')}>
            <RotateCcw size={14} aria-hidden />
            Reset Kanso…
          </button>
        )}
      </Section>
    </div>
  )
}

interface SectionProps {
  title: string
  description: string
  children: ReactNode
}

function Section({ title, description, children }: SectionProps) {
  return (
    <section className="not-first:pt-6 not-first:border-t border-line">
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="mt-1 mb-3 text-[13px] text-muted">{description}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </section>
  )
}
