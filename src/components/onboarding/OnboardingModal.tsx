// The first visit: start with sample tasks, or with an empty matrix

import { useState } from 'react'
import { Dialog } from '@/components/ui/Dialog'
import { errorText, primaryButton, secondaryButton } from '@/components/ui/styles'
import { addSampleTasks } from '@/db/seed'

const ONBOARDING_STORAGE_KEY = 'kanso_onboarding_completed'

export function isOnboardingCompleted(): boolean {
  try {
    return window.localStorage.getItem(ONBOARDING_STORAGE_KEY) === 'true'
  } catch {
    // Storage is blocked
    return false
  }
}

function markOnboardingCompleted(): void {
  try {
    window.localStorage.setItem(ONBOARDING_STORAGE_KEY, 'true')
  } catch {
    // Storage is blocked
  }
}

interface OnboardingModalProps {
  profileId: string
  onClose: () => void
}

export function OnboardingModal({ profileId, onClose }: OnboardingModalProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // An empty start needs nothing: the workspaces exist since the database was created.
  const finish = () => {
    markOnboardingCompleted()
    onClose()
  }

  const loadDemo = async () => {
    setIsLoading(true)
    setError(null)
    try {
      await addSampleTasks(profileId)
      finish()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Your browser refused to store the sample tasks.')
      setIsLoading(false)
    }
  }

  return (
    <Dialog title="Welcome to Kanso" hideHeader closeOnOutsideClick={false} onClose={finish} className="max-w-[480px]">
      <div className="p-6 sm:p-8 overflow-y-auto">
        <img src="/kanso-logo.svg" alt="" className="size-9 mb-4" />
        <h2 className="text-xl font-bold">
          Welcome to Kanso{' '}
          <span lang="ja" className="font-normal text-muted">
            簡素
          </span>
        </h2>
        <p className="mt-2 text-sm text-muted">
          Sort your tasks by urgency and importance, into four quadrants: Do First, Schedule, Delegate and Backlog.
        </p>
        <p className="mt-2 text-sm text-muted">
          Everything stays in this browser. There is no account, so export a backup now and then from Settings.
        </p>

        <div className="flex flex-col sm:flex-row gap-2 mt-6">
          <button type="button" disabled={isLoading} onClick={() => void loadDemo()} className={primaryButton}>
            Load Demo Workspace
          </button>
          <button type="button" disabled={isLoading} onClick={finish} className={secondaryButton}>
            Start Empty Matrix
          </button>
        </div>
        {error && (
          <p role="alert" className={`mt-3 ${errorText}`}>
            {error}
          </p>
        )}
      </div>
    </Dialog>
  )
}
