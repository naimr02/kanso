// A button that opens a menu, following the ARIA menu button pattern

import {
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface MenuItem {
  id: string
  label: string
  description?: string
  icon?: ReactNode
  /** Set on every item of a group where one is chosen. */
  isChecked?: boolean
  isDanger?: boolean
  onSelect: () => void
}

export interface MenuGroup {
  /** Shown above the items and read out with them. */
  label?: string
  items: MenuItem[]
}

interface MenuProps {
  /** Accessible name of the button and its menu. */
  label: string
  /** What the button shows. */
  children: ReactNode
  groups: MenuGroup[]
  className?: string
}

const GAP = 4
const MARGIN = 8

export function Menu({ label, children, groups, className }: MenuProps) {
  const [opened, setOpened] = useState<'first' | 'last' | null>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const id = useId()
  const isOpen = opened !== null

  const items = () =>
    Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])

  // The popover puts the menu above everything, so no scrolling list can clip it.
  useLayoutEffect(() => {
    const menu = menuRef.current
    const trigger = triggerRef.current
    if (!opened || !menu || !trigger) return
    menu.showPopover()

    const anchor = trigger.getBoundingClientRect()
    const { width, height } = menu.getBoundingClientRect()
    const fitsBelow = anchor.bottom + GAP + height <= window.innerHeight - MARGIN
    const top = fitsBelow ? anchor.bottom + GAP : Math.max(MARGIN, anchor.top - GAP - height)
    // Aligned with whichever edge of the button is nearer to its side of the screen.
    const isOnRight = anchor.left + anchor.width / 2 > window.innerWidth / 2
    const left = isOnRight ? anchor.right - width : anchor.left
    menu.style.top = `${top}px`
    menu.style.left = `${Math.max(MARGIN, Math.min(left, window.innerWidth - width - MARGIN))}px`

    const all = Array.from(menu.querySelectorAll<HTMLElement>('[role^="menuitem"]'))
    const checked = all.find((item) => item.getAttribute('aria-checked') === 'true')
    ;(opened === 'last' ? all.at(-1) : (checked ?? all[0]))?.focus({ preventScroll: true })
    return () => menu.hidePopover()
  }, [opened])

  const closeUnlessInside = useEffectEvent((event: Event) => {
    const target = event.target
    if (target instanceof Node) {
      if (menuRef.current?.contains(target)) return
      // A press on the button is handled by its click.
      if (event.type === 'pointerdown' && triggerRef.current?.contains(target)) return
    }
    setOpened(null)
  })

  useEffect(() => {
    if (!isOpen) return
    const controller = new AbortController()
    const options = { capture: true, signal: controller.signal }
    const listener = (event: Event) => closeUnlessInside(event)
    document.addEventListener('pointerdown', listener, options)
    document.addEventListener('scroll', listener, options)
    window.addEventListener('resize', listener, options)
    return () => controller.abort()
  }, [isOpen])

  const closeAndReturnFocus = () => {
    triggerRef.current?.focus()
    setOpened(null)
  }

  const handleMenuKeyDown = (event: KeyboardEvent) => {
    // Nothing typed in a menu is a shortcut for the app, or closes the dialog around it.
    event.stopPropagation()
    const all = items()
    const current = all.findIndex((item) => item === document.activeElement)
    const focus = (index: number) => {
      event.preventDefault()
      all.at(index % all.length)?.focus()
    }

    if (event.key === 'ArrowDown') focus(current + 1)
    else if (event.key === 'ArrowUp') focus(current <= 0 ? -1 : current - 1)
    else if (event.key === 'Home') focus(0)
    else if (event.key === 'End') focus(-1)
    else if (event.key === 'Escape') {
      event.preventDefault()
      closeAndReturnFocus()
    } else if (event.key === 'Tab') {
      // Continue from the button, as if the menu had not been there.
      closeAndReturnFocus()
    } else if (event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey) {
      const letter = event.key.toLowerCase()
      const matches = [...all.slice(current + 1), ...all.slice(0, current + 1)]
      matches.find((item) => item.dataset.label?.toLowerCase().startsWith(letter))?.focus()
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? id : undefined}
        onClick={() => setOpened(isOpen ? null : 'first')}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
          event.preventDefault()
          setOpened(event.key === 'ArrowDown' ? 'first' : 'last')
        }}
        className={className}
      >
        {children}
      </button>

      {isOpen && (
        <div
          ref={menuRef}
          id={id}
          popover="manual"
          role="menu"
          tabIndex={-1}
          aria-label={label}
          onKeyDown={handleMenuKeyDown}
          className={cn(
            'fixed inset-auto m-0 w-60 max-h-[calc(100dvh-1rem)] overflow-y-auto scrollbar-kanso p-1',
            'bg-panel text-ink border border-line-strong rounded-lg shadow-2xl text-[13px] animate-appear'
          )}
        >
          {groups.map((group, index) => (
            <div
              key={group.label ?? index}
              role="group"
              aria-label={group.label}
              className={cn(index > 0 && 'mt-1 pt-1 border-t border-line')}
            >
              {group.label && (
                <div aria-hidden className="px-2.5 py-1 text-[11px] font-medium text-muted">
                  {group.label}
                </div>
              )}
              {group.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role={item.isChecked === undefined ? 'menuitem' : 'menuitemradio'}
                  aria-checked={item.isChecked}
                  tabIndex={-1}
                  data-label={item.label}
                  onClick={() => {
                    // Focus first: a dialog opened by the item returns focus to this button.
                    closeAndReturnFocus()
                    item.onSelect()
                  }}
                  className={cn(
                    'w-full flex items-center gap-2.5 px-2.5 py-1.5 pointer-coarse:py-2.5 rounded-md text-left -outline-offset-2',
                    item.isDanger
                      ? 'text-danger hover:bg-rose-500/15 focus:bg-rose-500/15'
                      : 'hover:bg-raised focus:bg-raised'
                  )}
                >
                  {item.icon}
                  <span className="flex-1 min-w-0">
                    <span className="block truncate">{item.label}</span>
                    {item.description && (
                      <span className="block text-[11px] text-muted">{item.description}</span>
                    )}
                  </span>
                  {item.isChecked && <Check size={14} aria-hidden className="shrink-0" />}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </>
  )
}
