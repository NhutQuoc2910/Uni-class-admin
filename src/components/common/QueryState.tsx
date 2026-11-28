import type { ReactNode } from 'react'
import { errorMessage } from '../../services/api'

export function QueryState({ loading, error, retry, children }: {
  loading: boolean
  error: unknown
  retry: () => void
  children: ReactNode
}) {
  if (loading) return <p className="notice" role="status">Đang tải dữ liệu…</p>
  if (error) {
    return <div className="notice" role="alert">
      <p>{errorMessage(error)}</p>
      <button type="button" className="button secondary" onClick={retry}>Thử lại</button>
    </div>
  }
  return children
}
