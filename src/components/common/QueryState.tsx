import type { ReactNode } from 'react'
import { errorMessage } from '../../services/api'
import { DefaultSkeleton } from './Skeleton'

export function QueryState({
  loading,
  error,
  retry,
  skeleton,
  children,
}: {
  loading: boolean
  error: unknown
  retry: () => void
  skeleton?: ReactNode
  children: ReactNode
}) {
  if (loading) {
    return (
      <div role="status" aria-busy="true" aria-label="Đang tải dữ liệu">
        {skeleton ?? <DefaultSkeleton />}
      </div>
    )
  }
  if (error) {
    return (
      <div className="bento-card notice" role="alert">
        <p>{errorMessage(error)}</p>
        <button type="button" className="button secondary" onClick={retry}>
          Thử lại
        </button>
      </div>
    )
  }
  return children
}
