import { X } from 'lucide-react'
import type { ReactNode } from 'react'

export function ActiveClassFilter({ onClear }: { onClear: () => void }) {
  return (
    <div className="module-class-filter">
      <span className="status-badge neutral">
        Đang lọc theo lớp
        <button type="button" className="inline-flex items-center gap-1 underline" onClick={onClear}>
          <X size={13} aria-hidden="true" /> Bỏ lọc lớp
        </button>
      </span>
    </div>
  )
}

export function ListSummary({ label, pending, error, onRetry, children }: {
  label: string
  pending?: boolean
  error?: boolean
  onRetry?: () => void
  children?: ReactNode
}) {
  return (
    <section className="module-summary" aria-label={label} aria-busy={pending}>
      {children}
      {pending && <span>Đang tải thống kê…</span>}
      {error && <>
        <span>Không tải được thống kê.</span>
        <button type="button" className="font-bold underline" onClick={onRetry}>Tải lại thống kê</button>
      </>}
    </section>
  )
}
