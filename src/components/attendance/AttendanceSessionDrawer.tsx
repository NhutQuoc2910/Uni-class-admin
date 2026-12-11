import { Clock, MapPin, ShieldCheck, Wifi, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { AdminAttendanceSessionDetail, AdminAttendanceSessionItem } from '../../services/attendanceService'
import { QueryState } from '../common/QueryState'
import { Skeleton } from '../common/Skeleton'

const number = new Intl.NumberFormat('vi-VN')

function formatDateTime(iso?: string | null): string {
  if (!iso) return '—'
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

function formatTimeOnly(iso?: string | null): string {
  if (!iso) return '—'
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export function AttendanceSessionDrawer({
  sessionId,
  detail,
  loading,
  error,
  onRetry,
  onClose,
  onRequestCloseSession,
  actionDisabled,
  disableDismiss = false,
  uncertain = false,
  refreshing = false,
  onRefreshStatus,
}: {
  sessionId: string
  detail?: AdminAttendanceSessionDetail
  loading: boolean
  error: unknown
  onRetry: () => void
  onClose: () => void
  onRequestCloseSession: (session: AdminAttendanceSessionItem) => void
  actionDisabled: boolean
  disableDismiss?: boolean
  uncertain?: boolean
  refreshing?: boolean
  onRefreshStatus?: () => void
}) {
  const [filter, setFilter] = useState<'ALL' | 'PRESENT' | 'ABSENT'>('ALL')
  const asideRef = useRef<HTMLElement>(null)
  const closeBtnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    setFilter('ALL')
  }, [sessionId])

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    closeBtnRef.current?.focus()
    return () => {
      if (previous && previous.isConnected) {
        previous.focus()
      }
    }
  }, [])

  useEffect(() => {
    if (disableDismiss) return
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
        return
      }
      if (event.key !== 'Tab' || !asideRef.current) return
      const focusables = Array.from(
        asideRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      )
      if (focusables.length === 0) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [disableDismiss, onClose])

  const filteredAttendees = useMemo(() => {
    const items = detail?.attendees ?? []
    if (filter === 'ALL') return items
    return items.filter(item => item.status === filter)
  }, [detail?.attendees, filter])

  return (
    <div
      className="drawer-backdrop"
      onClick={event => {
        if (!disableDismiss && event.target === event.currentTarget) onClose()
      }}
    >
      <aside
        ref={asideRef}
        role="dialog"
        aria-modal="true"
        aria-label="Chi tiết phiên điểm danh"
        className="drawer-panel"
        data-session-id={sessionId}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2>Chi tiết phiên điểm danh</h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Xác minh 3 lớp &amp; danh sách sinh viên trong phiên
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="button secondary small"
            onClick={onClose}
            aria-label="Đóng chi tiết phiên"
          >
            <X size={16} aria-hidden="true" />
            Đóng
          </button>
        </div>

        {uncertain && !disableDismiss && onRefreshStatus && (
          <div
            role="alert"
            className="bento-inset border border-[color-mix(in_srgb,var(--danger)_35%,transparent)] p-3 flex flex-col gap-2"
          >
            <p className="text-xs font-semibold text-[var(--danger-text)]">
              Chưa xác nhận được kết quả đóng phiên. Hãy tải lại trạng thái trước khi thao tác tiếp.
            </p>
            <button
              type="button"
              className="button secondary small w-fit"
              disabled={refreshing}
              onClick={onRefreshStatus}
            >
              Tải lại trạng thái
            </button>
          </div>
        )}

        <QueryState
          loading={loading}
          error={error}
          retry={onRetry}
          skeleton={
            <div className="grid gap-4">
              <Skeleton className="h-32 w-full rounded-[20px]" />
              <div className="grid grid-cols-3 gap-2.5">
                {[0, 1, 2].map(i => <Skeleton key={i} className="h-16 rounded-xl" />)}
              </div>
              {[0, 1, 2, 3, 4].map(i => <Skeleton key={i} className="h-12 rounded-xl" />)}
            </div>
          }
        >
          {detail && (
            <div className="grid gap-5">
              <div className="bento-inset p-4 grid gap-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/classes/${detail.classId}`}
                        className="font-mono-num rounded-lg bg-[var(--accent-pill-bg)] px-2.5 py-0.5 text-xs font-extrabold text-[var(--accent-pill-fg)] hover:underline"
                      >
                        {detail.classCode}
                      </Link>
                      <span className={detail.status === 'OPEN' ? 'status-badge locked' : 'status-badge active'}>
                        {detail.status === 'OPEN' ? 'LIVE' : 'Đã chốt'}
                      </span>
                      {detail.stale && (
                        <span className="status-badge locked">Mở &gt; 2 giờ</span>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-base font-extrabold text-[var(--text-primary)]">{detail.className}</h3>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {detail.lecturerName} · Học kỳ {detail.semester}
                      {detail.room ? ` · Phòng ${detail.room}` : ''}
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="font-mono-num text-xl font-extrabold text-[var(--text-primary)]">
                      {detail.attendanceRate === null ? '—' : `${number.format(detail.attendanceRate)}%`}
                    </div>
                    <div className="font-mono-num text-xs text-[var(--text-secondary)]">
                      {number.format(detail.presentCount)}/{number.format(detail.expectedCount)} có mặt
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs">
                  <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                    <Clock size={13} aria-hidden="true" />
                    <span>Mở: <b className="font-mono-num text-[var(--text-primary)]">{formatDateTime(detail.createdAt)}</b></span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                    <Clock size={13} aria-hidden="true" />
                    <span>Đóng: <b className="font-mono-num text-[var(--text-primary)]">{formatDateTime(detail.closedAt)}</b></span>
                  </div>
                </div>
              </div>

              <div className={`grid grid-cols-1 ${detail.wifiBssid ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-2.5 text-xs`}>
                {detail.wifiBssid && (
                  <div className="bento-inset p-3">
                    <div className="flex items-center gap-1.5 font-bold text-[var(--text-secondary)]">
                      <Wifi size={13} aria-hidden="true" /> WiFi BSSID
                    </div>
                    <div className="font-mono-num mt-1 font-bold text-[var(--text-primary)] truncate">
                      {detail.wifiBssid}
                    </div>
                  </div>
                )}
                <div className="bento-inset p-3">
                  <div className="flex items-center gap-1.5 font-bold text-[var(--text-secondary)]">
                    <MapPin size={13} aria-hidden="true" /> Tọa độ GPS
                  </div>
                  <div className="font-mono-num mt-1 font-bold text-[var(--text-primary)] truncate">
                    {detail.latitude !== null && detail.longitude !== null
                      ? `${detail.latitude.toFixed(4)}, ${detail.longitude.toFixed(4)}`
                      : '—'}
                  </div>
                </div>
                <div className="bento-inset p-3">
                  <div className="font-bold text-[var(--text-secondary)]">Bán kính cho phép</div>
                  <div className="font-mono-num mt-1 font-bold text-[var(--text-primary)]">
                    {detail.radiusMeters !== null ? `${number.format(detail.radiusMeters)} m` : '—'}
                  </div>
                </div>
              </div>

              <div className="grid gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold">Danh sách sinh viên</h3>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      className={`button small ${filter === 'ALL' ? 'primary' : 'secondary'}`}
                      aria-pressed={filter === 'ALL'}
                      onClick={() => setFilter('ALL')}
                    >
                      Tất cả ({number.format(detail.expectedCount)})
                    </button>
                    <button
                      type="button"
                      className={`button small ${filter === 'PRESENT' ? 'primary' : 'secondary'}`}
                      aria-pressed={filter === 'PRESENT'}
                      onClick={() => setFilter('PRESENT')}
                    >
                      Có mặt ({number.format(detail.presentCount)})
                    </button>
                    <button
                      type="button"
                      className={`button small ${filter === 'ABSENT' ? 'primary' : 'secondary'}`}
                      aria-pressed={filter === 'ABSENT'}
                      onClick={() => setFilter('ABSENT')}
                    >
                      Vắng ({number.format(detail.absentCount)})
                    </button>
                  </div>
                </div>

                {filteredAttendees.length === 0 ? (
                  <p className="notice">Không có sinh viên nào trong bộ lọc này.</p>
                ) : (
                  <div className="table-scroll max-h-72 overflow-y-auto rounded-xl border border-[var(--border-subtle)]">
                    <table>
                      <thead>
                        <tr>
                          <th>Sinh viên</th>
                          <th>MSSV</th>
                          <th>Trạng thái</th>
                          <th>Quét / GPS / Thiết bị</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredAttendees.map(student => (
                          <tr key={student.studentId}>
                            <td>
                              <div className="font-bold text-xs">{student.fullName}</div>
                              <div className="font-mono-num text-[11px] text-[var(--text-secondary)]">{student.email}</div>
                            </td>
                            <td className="font-mono-num text-xs">{student.studentCode || '—'}</td>
                            <td>
                              <span className={student.status === 'PRESENT' ? 'status-badge active' : 'status-badge locked'}>
                                {student.status === 'PRESENT' ? 'Có mặt' : 'Vắng'}
                              </span>
                            </td>
                            <td className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                              {student.status === 'PRESENT' ? (
                                <div>
                                  <div>{formatTimeOnly(student.scannedAt)}</div>
                                  <div>
                                    {student.distanceMeters !== null ? `${number.format(student.distanceMeters)}m` : '—'}
                                    {student.deviceId ? ` · ${student.deviceId}` : ''}
                                  </div>
                                </div>
                              ) : (
                                'Chưa điểm danh'
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {detail.status === 'OPEN' && (
                <button
                  type="button"
                  className="button danger w-full"
                  disabled={actionDisabled}
                  onClick={() => onRequestCloseSession(detail)}
                >
                  <ShieldCheck size={16} aria-hidden="true" />
                  Đóng phiên điểm danh
                </button>
              )}
            </div>
          )}
        </QueryState>
      </aside>
    </div>
  )
}
