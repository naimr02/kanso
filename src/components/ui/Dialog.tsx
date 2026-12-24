// A modal dialog. The browser contains focus, makes the page behind inert, handles
// Escape and returns focus to the control that opened it.

import { useId, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { iconButton } from './styles'

interface DialogProps {
  title: string
  /** For a dialog that shows its own heading, or none. The title still names it. */
  hideHeader?: boolean
  /** Rendered means open: to close the dialog, stop rendering it. */
  onClose: () => void
  /** Focused on opening instead of the first control. */
  initialFocus?: RefObject<HTMLElement | null>
  /** Whether clicking outside closes it. */
  closeOnOutsideClick?: boolean
  className?: string
  children: ReactNode
}

export function Dialog({
  title,
  hideHeader = false,
  onClose,
  initialFocus,
  closeOnOutsideClick = true,
  className,
  children,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  // A layout effect, because its cleanup runs while the element is still in the page.
  // Closing a dialog that was already removed does not return focus.
  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    dialog.showModal()
    initialFocus?.current?.focus()
    return () => dialog.close()
  }, [initialFocus])

  return (
    <dialog
      ref={ref}
      aria-labelledby={hideHeader ? undefined : titleId}
      aria-label={hideHeader ? title : undefined}
      closedby={closeOnOutsideClick ? 'any' : 'closerequest'}
      onCancel={(event) => {
        // Escape or a click outside. The close event would follow a moment after the
        // dialog has disappeared, and a key pressed in between would be ignored.
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        onClose()
      }}
      onClose={(event) => {
        // React lets this event bubble, so it may come from a dialog inside this one. An
        // open dialog means a late event from Strict Mode closing and reopening it.
        if (event.target === event.currentTarget && !event.currentTarget.open) onClose()
      }}
      className={cn(
        'm-auto w-[calc(100%-1.5rem)] max-h-[calc(100dvh-1.5rem)] flex-col overflow-hidden open:flex',
        'bg-panel text-ink border border-line-strong rounded-xl shadow-2xl backdrop:bg-black/70 animate-appear',
        className
      )}
    >
      {!hideHeader && (
        // Not a <header>, which would be a second banner landmark on the page.
        <div className="flex items-center justify-between gap-3 shrink-0 pl-5 pr-3 py-2.5 border-b border-line">
          <h2 id={titleId} className="text-sm font-semibold">
            {title}
          </h2>
          <button type="button" onClick={onClose} className={iconButton} aria-label="Close">
            <X size={18} aria-hidden />
          </button>
        </div>
      )}
      {children}
    </dialog>
  )
}
