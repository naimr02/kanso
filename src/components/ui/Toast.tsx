// One short message, optionally with an action. App.tsx puts it at the bottom of the screen.

import { useEffect, useEffectEvent, useState } from 'react'
import { X } from 'lucide-react'
import { iconButton, messageAction, messageCard } from './styles'

export interface ToastMessage {
  /** A new ID restarts the timer, even when the text is the same. */
  id: number
  text: string
  /** Errors are read out at once and stay until dismissed. */
  isError?: boolean
  action?: { label: string; onSelect: () => void }
}

const DURATION_MS = 10_000

interface ToastProps {
  toast: ToastMessage | null
  onDismiss: () => void
}

export function Toast({ toast, onDismiss }: ToastProps) {
  const card = toast && <ToastCard key={toast.id} toast={toast} onDismiss={onDismiss} />
  // Both regions are always in the page: one that is added together with its text is
  // often not announced.
  return (
    <>
      <div role="status">{toast?.isError ? null : card}</div>
      <div role="alert">{toast?.isError ? card : null}</div>
    </>
  )
}

function ToastCard({ toast, onDismiss }: { toast: ToastMessage; onDismiss: () => void }) {
  // Nobody should lose the action while reading it or reaching for it.
  const [isHovered, setIsHovered] = useState(false)
  const [isFocused, setIsFocused] = useState(false)
  const isPaused = Boolean(toast.isError) || isHovered || isFocused
  const dismiss = useEffectEvent(onDismiss)

  useEffect(() => {
    if (isPaused) return
    const timer = setTimeout(() => dismiss(), DURATION_MS)
    return () => clearTimeout(timer)
  }, [isPaused])

  return (
    <div
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
      className={messageCard}
    >
      <span className={toast.isError ? 'text-danger' : undefined}>{toast.text}</span>
      {toast.action && (
        <button
          type="button"
          onClick={() => {
            toast.action?.onSelect()
            onDismiss()
          }}
          className={messageAction}
        >
          {toast.action.label}
        </button>
      )}
      <button type="button" onClick={onDismiss} className={iconButton} aria-label="Dismiss message">
        <X size={15} aria-hidden />
      </button>
    </div>
  )
}
