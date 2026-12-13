import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { semesterSearchParams } from '../../lib/semesterFilter'
import type { LowAttendanceClassSummary } from '../../services/dashboardService'

const number = new Intl.NumberFormat('vi-VN')

export function LowAttendanceAlertCard({
  totalCount,
  classes,
  semesterId,
}: {
  totalCount: number
  classes: LowAttendanceClassSummary[]
  semesterId?: string
}) {
  return (
    <article className="bento-card p-5 flex flex-col justify-between gap-4 overflow-hidden min-w-0">
      <div className="grid gap-4 min-w-0">
        <div className="flex items-start justify-between gap-2.5 min-w-0">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <span
              className="bento-icon-box"
              style={
                totalCount > 0
                  ? { backgroundColor: 'var(--danger-soft)', color: 'var(--danger-text)' }
                  : undefined
              }
            >
              {totalCount > 0 ? <AlertTriangle size={18} aria-hidden="true" /> : <CheckCircle2 size={18} aria-hidden="true" />}
            </span>
            <div className="min-w-0">
              <h2 className="truncate">Cảnh báo vắng &gt; 20%</h2>
              <p className="text-xs text-[var(--text-secondary)]">Các lớp đang hoạt động vượt ngưỡng vắng</p>
            </div>
          </div>
          {totalCount > 0 && (
            <span className="status-badge locked font-mono-num shrink-0">{number.format(totalCount)} lớp</span>
          )}
        </div>

        {classes.length === 0 ? (
          <div className="bento-inset p-4 text-center text-sm text-[var(--text-secondary)]">
            Tuyệt vời! Hiện không có lớp hoạt động nào vắng vượt 20%.
          </div>
        ) : (
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-2.5 min-w-0">
            {classes.map(item => {
              const absentCount = Math.max(0, item.expectedCount - item.presentCount)
              return (
                <li key={item.classId} className="bento-inset p-3 flex flex-wrap items-center justify-between gap-2.5 min-w-0">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-num text-xs font-extrabold text-[var(--text-primary)]">
                        {item.classCode}
                      </span>
                      <span className="status-badge locked font-mono-num">
                        Vắng {item.absenceRate === null ? '—' : `${number.format(item.absenceRate)}%`}
                      </span>
                    </div>
                    <div className="truncate text-xs text-[var(--text-secondary)] mt-0.5">
                      {item.className} · Vắng {number.format(absentCount)}/{number.format(item.expectedCount)} lượt
                    </div>
                  </div>
                  <Link to={`/classes/${item.classId}`} className="button secondary small shrink-0">
                    Xem lớp {item.classCode}
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <Link to={{ pathname: '/attendance', search: semesterSearchParams('tab=alerts', semesterId).toString() }} className="button secondary small w-full justify-center">
        Xem danh sách cảnh báo
      </Link>
    </article>
  )
}
