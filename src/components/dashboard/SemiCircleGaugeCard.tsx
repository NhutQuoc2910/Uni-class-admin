import { Activity } from 'lucide-react'
import { formatAttendanceCount, formatAttendanceRate, type AttendanceSummary } from '../../lib/attendance'

const number = new Intl.NumberFormat('vi-VN')

export function SemiCircleGaugeCard({
  summary,
  closedSessionCount,
  openSessionCount,
}: {
  summary?: AttendanceSummary | null
  closedSessionCount: number
  openSessionCount: number
}) {
  const rate = summary?.rate ?? null
  const clamped = rate === null ? 0 : Math.max(0, Math.min(100, rate))
  const arcLength = Math.PI * 56
  const dashOffset = arcLength * (1 - clamped / 100)

  return (
    <article className="bento-card p-5 grid gap-3 overflow-hidden min-w-0">
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="bento-icon-box">
            <Activity size={18} aria-hidden="true" />
          </span>
          <h2 className="truncate">Chuyên cần toàn trường</h2>
        </div>
        {openSessionCount > 0 && (
          <span className="status-badge active font-mono-num shrink-0">
            {number.format(openSessionCount)} phiên LIVE
          </span>
        )}
      </div>

      <div className="flex items-center justify-between gap-4 min-w-0">
        <div className="grid grid-cols-2 gap-2 flex-1 min-w-0">
          <div className="bento-inset p-2.5">
            <div className="text-[11px] font-semibold text-[var(--text-secondary)]">Lượt ở buổi đã học</div>
            <div className="font-mono-num mt-0.5 text-sm font-extrabold text-[var(--text-primary)]">
              {formatAttendanceCount(summary?.expectedCount)}
            </div>
          </div>
          <div className="bento-inset p-2.5">
            <div className="text-[11px] font-semibold text-[var(--text-secondary)]">Lượt có mặt</div>
            <div className="font-mono-num mt-0.5 text-sm font-extrabold text-[var(--text-primary)]">
              {formatAttendanceCount(summary?.presentCount)}
            </div>
          </div>
          <div className="col-span-2 text-xs text-[var(--text-secondary)]">
            <b className="font-mono-num text-[var(--text-primary)]">{number.format(closedSessionCount)}</b> phiên đã chốt
          </div>
        </div>

        <div className="relative w-36 h-20 shrink-0 flex items-end justify-center">
          <svg viewBox="0 0 140 80" className="w-full h-full overflow-visible" aria-hidden="true">
            <path
              d="M 14 70 A 56 56 0 0 1 126 70"
              fill="none"
              stroke="var(--bg-elevated)"
              strokeWidth="12"
              strokeLinecap="round"
            />
            {rate !== null && (
              <path
                d="M 14 70 A 56 56 0 0 1 126 70"
                fill="none"
                stroke="var(--accent-primary)"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={arcLength}
                strokeDashoffset={dashOffset}
                style={{ transition: 'stroke-dashoffset 600ms var(--ease-out-expo)' }}
              />
            )}
          </svg>
          <span className="font-mono-num absolute bottom-1 text-xl font-extrabold text-[var(--text-primary)]">
            {formatAttendanceRate(rate)}
          </span>
        </div>
      </div>
    </article>
  )
}
