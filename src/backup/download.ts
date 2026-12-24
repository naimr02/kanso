// Saving generated text, backups and checklists as files

import { type Profile } from '@/db/schema'
import { createBackup } from './json'
import { createMarkdown } from './markdown'

/** For example `kanso-side-project-20261224-153000.json`. */
export function exportFilename(label: string, extension: 'json' | 'md', now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return `kanso-${slug || 'workspace'}-${date}-${time}.${extension}`
}

export function downloadText(text: string, filename: string): void {
  const type = filename.endsWith('.json') ? 'application/json' : 'text/markdown;charset=utf-8'
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

/** One workspace, or everything. */
export async function downloadBackup(profile?: Profile): Promise<void> {
  const backup = await createBackup(profile?.id)
  const label = profile ? `${profile.name}-backup` : 'full-backup'
  downloadText(JSON.stringify(backup, null, 2), exportFilename(label, 'json'))
}

/** One workspace, or everything. */
export async function downloadChecklist(profile?: Profile): Promise<void> {
  const markdown = await createMarkdown(profile?.id)
  downloadText(markdown, exportFilename(profile ? `${profile.name}-tasks` : 'all-workspaces', 'md'))
}
