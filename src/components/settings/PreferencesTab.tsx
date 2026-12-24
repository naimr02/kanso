// How completed tasks are shown, and the list of keyboard shortcuts

import { useId } from 'react'
import { ShortcutList } from '@/components/ShortcutList'
import { usePreferences, type CompletedTaskVisibility } from '@/hooks/usePreferences'

const VISIBILITY_OPTIONS: { id: CompletedTaskVisibility; label: string; description: string }[] = [
  { id: 'keep', label: 'Keep in place', description: 'Struck through, in their original order' },
  { id: 'bottom', label: 'Move to bottom', description: 'Listed below the open tasks' },
  { id: 'hide', label: 'Hide', description: 'Not shown in the matrix' },
]

export function PreferencesTab() {
  const name = useId()
  const { preferences, setCompletedTaskVisibility } = usePreferences()

  return (
    <div className="space-y-8">
      <fieldset>
        <legend className="mb-3 text-sm font-semibold">Completed tasks</legend>
        <div className="grid sm:grid-cols-3 gap-2">
          {VISIBILITY_OPTIONS.map((option) => (
            <label
              key={option.id}
              className="flex items-start gap-2.5 p-3 rounded-lg border border-line-strong hover:bg-raised has-checked:border-white has-checked:bg-raised"
            >
              <input
                type="radio"
                name={name}
                checked={preferences.completedTaskVisibility === option.id}
                onChange={() => setCompletedTaskVisibility(option.id)}
                aria-describedby={`${name}-${option.id}`}
                aria-label={option.label}
                className="mt-0.5 accent-white"
              />
              <span>
                <span className="block text-[13px] font-medium">{option.label}</span>
                <span id={`${name}-${option.id}`} className="block mt-0.5 text-xs text-muted">
                  {option.description}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <section aria-labelledby={`${name}-shortcuts`}>
        <h3 id={`${name}-shortcuts`} className="mb-3 text-sm font-semibold">
          Keyboard shortcuts
        </h3>
        <ShortcutList />
      </section>
    </div>
  )
}
