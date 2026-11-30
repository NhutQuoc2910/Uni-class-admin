import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { LowAttendanceClassSummary } from '../../services/dashboardService'

const number = new Intl.NumberFormat('vi-VN')

export function LowAttendanceAlertCard({
  totalCount,
  classes,
}: {
  totalCount: number
  classes: LowAttendanceClassSummary[]
}) {
  return (
    <article className="bento-card p-5 grid gap-4 content-between">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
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
          <div>
            <h2>Cảnh báo vắng &gt; 20%</h2>
            <p className="text-xs text-[var(--text-secondary)]">Các lớp đang hoạt động vượt ngưỡng vắng</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {totalCount > 0 && (
            <span className="status-badge locked font-mono-num">{number.format(totalCount)} lớp</span>
          )}
          <Link to="/attendance?tab=alerts" className="button secondary small shrink-0">
            Xem danh sách cảnh báo
          </Link>
        </div>
      </div>

      {classes.length === 0 ? (
        <div className="bento-inset p-4 text-center text-sm text-[var(--text-secondary)]">
          Tuyệt vời! Hiện không có lớp hoạt động nào vắng vượt 20%.
        </div>
      ) : (
        <ul className="grid gap-2.5">
          {classes.map(item => {
            const absentCount = Math.max(0, item.expectedCount - item.presentCount)
            return (
              <li key={item.classId} className="bento-inset p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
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
    </article>
  )
}
