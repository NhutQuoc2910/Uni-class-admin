import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'

export function FormDialog({ title, pending, onDismiss, children }: {
  title: string
  pending?: boolean
  onDismiss: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.setAttribute('open', '')
    return () => {
      if (typeof dialog.close === 'function') dialog.close()
      else dialog.removeAttribute('open')
    }
  }, [])

  return (
    <dialog ref={ref} className="confirm-dialog form-dialog" aria-labelledby={titleId} closedby={pending ? 'none' : undefined} onCancel={event => {
      event.preventDefault()
      if (!pending) onDismiss()
    }}>
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  )
}
