// Every keyboard shortcut and what it does

import { keysLabel, LOCAL_KEYS, SHORTCUTS } from '@/shortcuts/registry'

export function ShortcutList() {
  const rows = [
    ...SHORTCUTS.map(({ id, description }) => ({ keys: keysLabel(id), description })),
    ...LOCAL_KEYS,
  ]
  return (
    <dl className="rounded-lg border border-line-strong divide-y divide-line-strong">
      {rows.map(({ keys, description }) => (
        <div key={keys} className="flex items-center justify-between gap-4 px-3 py-2 text-[13px]">
          <dt className="shrink-0 font-mono text-xs">{keys}</dt>
          <dd className="text-right text-muted">{description}</dd>
        </div>
      ))}
    </dl>
  )
}
