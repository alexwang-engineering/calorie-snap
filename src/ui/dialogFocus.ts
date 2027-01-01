import { useEffect, useRef, type RefObject } from 'react'

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'

/** Elements inside `root` that Tab can reach, in document order. */
function tabbable(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el =>
    !el.hasAttribute('disabled') && el.tabIndex >= 0 && el.getClientRects().length > 0)
}

/**
 * Keeps Tab and Shift+Tab inside a modal dialog and, when the dialog closes,
 * gives focus back to whatever opened it (WAI-ARIA dialog pattern).
 */
export function useDialogFocus(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const onKey = (e: KeyboardEvent) => {
      const root = ref.current
      if (e.key !== 'Tab' || !root) return
      const items = tabbable(root)
      if (items.length === 0) { e.preventDefault(); return }
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (!root.contains(active)) {
        e.preventDefault()
        ;(e.shiftKey ? last : first).focus()
      } else if (e.shiftKey && active === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && active === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      // Let React finish removing the dialog before moving focus back.
      if (opener) requestAnimationFrame(() => { if (opener.isConnected) opener.focus() })
    }
  }, [ref])
}

/** Index reached from `current` by an arrow, Home or End key in a radio group, or null. */
export function radioKeyTarget(key: string, current: number, count: number): number | null {
  switch (key) {
    case 'ArrowRight': case 'ArrowDown': return (current + 1) % count
    case 'ArrowLeft': case 'ArrowUp': return (current - 1 + count) % count
    case 'Home': return 0
    case 'End': return count - 1
    default: return null
  }
}

type Watcher = { onclose: (() => void) | null; destroy: () => void }

/** Android's Back button or gesture closes the dialog instead of leaving the app (browsers with CloseWatcher). */
export function useBackCloses(onClose: (() => void) | undefined) {
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose }, [onClose])
  const canClose = onClose !== undefined
  useEffect(() => {
    const CloseWatcher = (window as { CloseWatcher?: new () => Watcher }).CloseWatcher
    if (!canClose || !CloseWatcher) return
    const watcher = new CloseWatcher()
    watcher.onclose = () => close.current?.()
    return () => watcher.destroy()
  }, [canClose])
}
