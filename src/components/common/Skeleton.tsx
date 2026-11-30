import type { CSSProperties } from 'react'

export function Skeleton({
  className = '',
  style,
}: {
  className?: string
  style?: CSSProperties
}) {
  return <div className={`skeleton-shimmer ${className}`.trim()} style={style} aria-hidden="true" />
}

export function DefaultSkeleton() {
  return (
    <div className="bento-card p-5 grid gap-3">
      <Skeleton className="h-5 w-44 rounded-md" />
      <Skeleton className="h-4 w-full rounded-md" />
      <Skeleton className="h-4 w-3/4 rounded-md" />
    </div>
  )
}

export function DashboardSkeleton() {
  return (
    <div className="page-stack">
      <div className="bento-top-grid">
        {[0, 1].map(card => (
          <div key={card} className="bento-card p-5 grid gap-4">
            <div className="flex items-center justify-between">
              <Skeleton className="h-9 w-9 rounded-xl" />
              <Skeleton className="h-4 w-28 rounded-md" />
            </div>
            <div className="flex items-end justify-between gap-4">
              <div className="grid gap-2">
                <Skeleton className="h-8 w-24 rounded-lg" />
                <Skeleton className="h-4 w-36 rounded-md" />
              </div>
              <div className="flex items-end gap-1.5 h-12">
                {[42, 65, 50, 88, 72, 95].map((height, i) => (
                  <Skeleton key={i} className="w-2.5 rounded-full" style={{ height: `${height}%` }} />
                ))}
              </div>
            </div>
          </div>
        ))}
        <div className="bento-card p-5 grid gap-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-9 rounded-xl" />
            <Skeleton className="h-4 w-36 rounded-md" />
          </div>
          <div className="flex items-center justify-between gap-4">
            <div className="grid grid-cols-2 gap-2 flex-1">
              <Skeleton className="h-14 rounded-xl" />
              <Skeleton className="h-14 rounded-xl" />
            </div>
            <Skeleton className="h-20 w-36 rounded-t-full" />
          </div>
        </div>
      </div>

      <div className="bento-mid-grid">
        <div className="bento-card p-5 grid gap-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-5 w-48 rounded-md" />
            <div className="flex gap-2">
              <Skeleton className="h-9 w-28 rounded-lg" />
              <Skeleton className="h-9 w-32 rounded-lg" />
            </div>
          </div>
          <Skeleton className="h-60 w-full rounded-xl" />
        </div>
        <div className="bento-card p-5 grid gap-4">
          <Skeleton className="h-5 w-40 rounded-md" />
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: 35 }).map((_, i) => (
              <Skeleton key={i} className="h-8 rounded-md" />
            ))}
          </div>
        </div>
      </div>

      <div className="bento-bottom-grid">
        {[0, 1, 2].map(card => (
          <div key={card} className="bento-card p-5 grid gap-3">
            <Skeleton className="h-5 w-40 rounded-md" />
            <Skeleton className="h-11 w-full rounded-xl" />
            <Skeleton className="h-11 w-full rounded-xl" />
            <Skeleton className="h-9 w-3/4 rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function TableSkeleton({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="p-5 grid gap-4">
      <div className="grid gap-3">
        {Array.from({ length: rows }).map((_, r) => (
          <div
            key={r}
            className="grid gap-3 items-center py-2"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: cols }).map((__, c) => (
              <Skeleton
                key={c}
                className={c === 0 ? 'h-9 rounded-lg' : 'h-6 rounded-md'}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

export function ClassDetailSkeleton() {
  return (
    <div className="page-stack">
      <div className="bento-card p-6 grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="grid gap-2">
            <Skeleton className="h-4 w-24 rounded-md" />
            <Skeleton className="h-7 w-72 rounded-lg" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-8 w-28 rounded-full" />
            <Skeleton className="h-10 w-36 rounded-xl" />
          </div>
        </div>
        <div className="flex gap-2">
          {[0, 1, 2].map(t => (
            <Skeleton key={t} className="h-9 w-36 rounded-lg" />
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map(i => (
          <div key={i} className="bento-card p-5 grid gap-2">
            <Skeleton className="h-4 w-24 rounded-md" />
            <Skeleton className="h-7 w-20 rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function AttendancePageSkeleton() {
  return (
    <div className="page-stack">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[0, 1, 2].map(i => (
          <div key={i} className="bento-card p-5 grid gap-3">
            <Skeleton className="h-4 w-32 rounded-md" />
            <Skeleton className="h-8 w-24 rounded-lg" />
            <Skeleton className="h-4 w-44 rounded-md" />
          </div>
        ))}
      </div>
      <div className="bento-card p-5 grid gap-4">
        <Skeleton className="h-5 w-48 rounded-md" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[0, 1].map(i => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      </div>
      <div className="bento-card overflow-hidden">
        <div className="p-4 flex gap-2 border-b border-[var(--border-subtle)]">
          <Skeleton className="h-9 w-36 rounded-xl" />
          <Skeleton className="h-9 w-40 rounded-xl" />
        </div>
        <TableSkeleton rows={6} cols={5} />
      </div>
    </div>
  )
}

export function AcademicsPageSkeleton() {
  return (
    <div className="page-stack" aria-busy="true" aria-label="Đang tải dữ liệu học liệu và bài tập">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[0, 1, 2].map(i => (
          <div key={i} className="bento-card p-5 grid gap-3">
            <Skeleton className="h-4 w-36 rounded-md" />
            <Skeleton className="h-8 w-24 rounded-lg" />
            <Skeleton className="h-4 w-48 rounded-md" />
          </div>
        ))}
      </div>
      <div className="bento-card overflow-hidden">
        <div className="p-4 flex gap-2 border-b border-[var(--border-subtle)]">
          <Skeleton className="h-9 w-32 rounded-xl" />
          <Skeleton className="h-9 w-44 rounded-xl" />
        </div>
        <TableSkeleton rows={6} cols={6} />
      </div>
    </div>
  )
}
