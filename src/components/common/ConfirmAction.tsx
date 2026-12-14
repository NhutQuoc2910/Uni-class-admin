import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'

export function ConfirmAction({ title, children, confirmLabel, error, recoveryMessage, pending, uncertain, controls, confirmDisabled, onConfirm, onDismiss, onRefresh, onCancelRequest }: {
  title: string
  children: ReactNode
  confirmLabel: string
  error?: string
  recoveryMessage?: string
  pending?: boolean
  uncertain?: boolean
  controls?: ReactNode
  confirmDisabled?: boolean
  onConfirm: () => void
  onDismiss: () => void
  onRefresh?: () => void
  onCancelRequest?: () => void
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.setAttribute('open', '')
    return () => {
      if (typeof dialog.close === 'function') dialog.close()
      else dialog.removeAttribute('open')
    }
  }, [])

  return (
    <dialog ref={dialogRef} className="confirm-dialog" aria-labelledby={titleId} aria-describedby={descriptionId} closedby={pending ? 'none' : undefined} onCancel={event => {
      event.preventDefault()
      if (!pending) onDismiss()
    }}>
      <h2 id={titleId}>{title}</h2>
      <p id={descriptionId} className="dialog-description">{children}</p>
      {error && <p className="error-text" role="alert">
        {uncertain ? 'Chưa xác nhận được kết quả. Hãy tải lại trạng thái trước khi thực hiện tiếp.' : error}
      </p>}
      {recoveryMessage && <p className="error-text" role="status">{recoveryMessage}</p>}
      {controls}
      <div className="dialog-actions">
        <button type="button" className="button secondary" disabled={pending} onClick={onDismiss}>Hủy</button>
        {uncertain ? (
          <>
            <button type="button" className={onCancelRequest ? 'button secondary' : 'button primary'}
              disabled={pending} onClick={onRefresh}>Tải lại trạng thái</button>
            {onCancelRequest && (
              <button type="button" className="button primary" disabled={pending} onClick={onCancelRequest}>
                Hủy yêu cầu chưa xác nhận
              </button>
            )}
          </>
        ) : (
          <button type="button" className="button primary" disabled={pending || confirmDisabled} onClick={onConfirm}>
            {pending ? 'Đang xử lý…' : confirmLabel}
          </button>
        )}
      </div>
    </dialog>
  )
}
