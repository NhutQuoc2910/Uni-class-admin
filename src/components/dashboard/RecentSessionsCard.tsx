import { QrCode } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatAttendanceRate, formatAttendanceRatio } from '../../lib/attendance'
import { semesterSearchParams } from '../../lib/semesterFilter'
import type { RecentSessionSummary } from '../../services/dashboardService'

function formatTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export function RecentSessionsCard({ sessions, semesterId }: { sessions: RecentSessionSummary[]; semesterId?: string }) {
  return (
    <article className="bento-card p-5 flex flex-col justify-between gap-4 overflow-hidden min-w-0">
      <div className="grid gap-4 min-w-0">
        <div className="flex items-start justify-between gap-2 min-w-0">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <span className="bento-icon-box">
              <QrCode size={18} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="truncate">Phiên điểm danh gần đây</h2>
              <p className="text-xs text-[var(--text-secondary)]">5 phiên điểm danh mới nhất toàn hệ thống</p>
            </div>
          </div>
        </div>

        {sessions.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)] py-6 text-center">
            Chưa có phiên điểm danh nào được tạo.
          </p>
        ) : (
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-2.5 min-w-0">
            {sessions.map(session => {
              const isLive = session.status === 'OPEN'
              return (
                <li key={session.sessionId} className="bento-inset px-3.5 py-2.5 flex items-center justify-between gap-3 min-w-0">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <Link to={`/classes/${session.classId}`} className="font-mono-num text-xs font-extrabold hover:underline truncate">
                        {session.classCode}
                      </Link>
                      <span className={isLive ? 'status-badge locked' : 'status-badge active'}>
                        {isLive ? 'LIVE' : 'Đã chốt'}
                      </span>
                    </div>
                    <div className="truncate text-xs text-[var(--text-secondary)] mt-0.5">
                      {session.lecturerName} · {formatTime(session.createdAt)}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono-num text-xs font-extrabold text-[var(--text-primary)]">
                      <span className="sr-only">Tỷ lệ có mặt trong phiên </span>
                      {formatAttendanceRate(session.attendanceRate)}
                    </div>
                    <div className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                      {formatAttendanceRatio(session.presentCount, session.expectedCount)}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <Link to={{ pathname: '/attendance', search: semesterSearchParams('', semesterId).toString() }} className="button secondary small w-full justify-center">
        Xem tất cả phiên điểm danh
      </Link>
    </article>
  )
}
