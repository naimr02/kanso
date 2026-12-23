// Offers a new version of the app once the service worker has downloaded it. Nothing
// reloads by itself, because an open form would lose its input.

import { X } from 'lucide-react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { iconButton, messageAction, messageCard } from './ui/styles'

export function UpdatePrompt() {
  const {
    needRefresh: [isReady, setIsReady],
    updateServiceWorker,
  } = useRegisterSW({
    // By default, accepting the update in one tab reloads every other tab as well.
    onNeedReload: () => undefined,
  })

  const reload = async () => {
    const registration = await navigator.serviceWorker.getRegistration()
    const waiting = registration?.waiting
    if (!waiting) {
      // Already accepted in another tab.
      window.location.reload()
      return
    }
    waiting.addEventListener('statechange', () => {
      if (waiting.state === 'activated') window.location.reload()
    })
    await updateServiceWorker()
  }

  // The region is always in the page: one added together with its text is often not announced.
  return (
    <div role="status">
      {isReady && (
        <div className={messageCard}>
          <span>Update available</span>
          <button type="button" onClick={() => void reload()} className={messageAction}>
            Reload
          </button>
          <button type="button" onClick={() => setIsReady(false)} className={iconButton} aria-label="Update later">
            <X size={15} aria-hidden />
          </button>
        </div>
      )}
    </div>
  )
}
