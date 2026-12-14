import { FileText, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { AdminAssignmentDetail, SubmissionState } from '../../services/academicsService'
import { QueryState } from '../common/QueryState'
import { Skeleton } from '../common/Skeleton'
import { AcademicFileAction } from './AcademicFileAction'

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

function extractHost(rawUrl?: string | null): string | null {
  if (!rawUrl) return null
  try {
    return new URL(rawUrl).hostname || null
  } catch {
    return null
  }
}

function stateLabel(state: SubmissionState): { text: string; badgeClass: string } {
  switch (state) {
    case 'ON_TIME':
      return { text: 'Đúng hạn', badgeClass: 'active' }
    case 'LATE':
      return { text: 'Trễ hạn', badgeClass: 'locked' }
    case 'DIRECT_GRADED':
      return { text: 'Chấm trực tiếp', badgeClass: 'neutral' }
    case 'NOT_SUBMITTED':
      return { text: 'Chưa nộp', badgeClass: 'neutral' }
  }
}

export function AssignmentDetailDrawer({
  assignmentId,
  detail,
  loading,
  error,
  onRetry,
  onClose,
  onDelete,
}: {
  assignmentId: string
  detail?: AdminAssignmentDetail
  loading: boolean
  error: unknown
  onRetry: () => void
  onClose: () => void
  onDelete: () => void
}) {
  const [filter, setFilter] = useState<'ALL' | SubmissionState>('ALL')
  const asideRef = useRef<HTMLElement>(null)
  const closeBtnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    setFilter('ALL')
  }, [assignmentId])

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
  }, [onClose])

  const filteredSubmissions = useMemo(() => {
    const items = detail?.submissions ?? []
    if (filter === 'ALL') return items
    return items.filter(item => item.submissionState === filter)
  }, [detail?.submissions, filter])

  const attachmentHost = extractHost(detail?.attachmentUrl)

  return (
    <div className="drawer-backdrop" role="presentation" onClick={onClose}>
      <aside
        ref={asideRef}
        className="drawer-panel drawer-panel-wide"
        role="dialog"
        aria-modal="true"
        aria-label="Chi tiết bài tập"
        onClick={event => event.stopPropagation()}
      >
        <div className="drawer-head">
          <div>
            <h2>{detail?.title || 'Chi tiết bài tập'}</h2>
            {detail && (
              <p className="text-sm text-[var(--text-secondary)] mt-0.5">
                <Link className="underline font-bold" to={`/classes/${detail.classId}`}>
                  <span className="font-mono-num">{detail.classCode}</span> — {detail.className}
                </Link>{' '}
                · {detail.lecturerName || '—'}
              </p>
            )}
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="button secondary small"
            aria-label="Đóng chi tiết bài tập"
            onClick={onClose}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {detail && <button type="button" className="button danger small mb-3" onClick={onDelete}>Xóa bài tập</button>}
        <QueryState
          loading={loading}
          error={error}
          retry={onRetry}
          skeleton={
            <div className="grid gap-3">
              <Skeleton className="h-24 rounded-2xl" />
              <Skeleton className="h-44 rounded-2xl" />
            </div>
          }
        >
          {detail && (
            <div className="grid gap-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="bento-inset p-3">
                  <div className="text-xs text-[var(--text-secondary)]">Hạn nộp</div>
                  <div className="font-mono-num font-bold text-sm mt-1">{formatDateTime(detail.deadline)}</div>
                </div>
                <div className="bento-inset p-3">
                  <div className="text-xs text-[var(--text-secondary)]">SV nộp tệp</div>
                  <div className="font-mono-num font-extrabold mt-1">
                    {number.format(detail.enrolledSubmittedCount)}/{number.format(detail.expectedCount)}
                    {detail.submissionRate !== null ? ` (${number.format(detail.submissionRate)}%)` : ''}
                  </div>
                </div>
                <div className="bento-inset p-3">
                  <div className="text-xs text-[var(--text-secondary)]">Chờ chấm / Trực tiếp</div>
                  <div className="font-mono-num font-bold mt-1">
                    {number.format(detail.ungradedSubmissionCount)} chờ · {number.format(detail.directGradedCount)} trực tiếp
                  </div>
                </div>
                <div className="bento-inset p-3">
                  <div className="text-xs text-[var(--text-secondary)]">Điểm trung bình</div>
                  <div className="font-mono-num font-extrabold mt-1">
                    {detail.averageScore === null ? '—' : number.format(detail.averageScore)}
                  </div>
                </div>
              </div>

              {detail.description && (
                <section className="bento-inset p-4 grid gap-1.5" aria-label="Mô tả bài tập">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)]">
                    Mô tả bài tập
                  </h3>
                  <p className="text-sm whitespace-pre-wrap break-words text-[var(--text-primary)]">{detail.description}</p>
                </section>
              )}

              {detail.attachmentUrl && (
                <div className="bento-inset p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <FileText size={16} aria-hidden="true" />
                    <span>Tệp đính kèm đề bài</span>
                    {detail.attachmentExternalLink && (
                      <span className="status-badge neutral">
                        Liên kết ngoài{attachmentHost ? ` (${attachmentHost})` : ''}
                      </span>
                    )}
                  </div>
                  <AcademicFileAction
                    key={detail.attachmentUrl}
                    path={detail.attachmentUrl}
                    label="tệp đính kèm"
                    className="button secondary small inline-flex items-center gap-1.5"
                    showIcon
                  />
                </div>
              )}

              <section className="grid gap-3" aria-label="Danh sách bài nộp sinh viên">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold">
                    Danh sách bài nộp ({number.format(detail.submissions.length)})
                  </h3>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lọc trạng thái nộp bài">
                    {(
                      [
                        ['ALL', 'Tất cả'],
                        ['ON_TIME', 'Đúng hạn'],
                        ['LATE', 'Trễ hạn'],
                        ['DIRECT_GRADED', 'Chấm trực tiếp'],
                        ['NOT_SUBMITTED', 'Chưa nộp'],
                      ] as const
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        className={`button small ${filter === value ? 'primary' : 'secondary'}`}
                        aria-pressed={filter === value}
                        onClick={() => setFilter(value)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredSubmissions.length === 0 ? (
                  <p className="notice">Không có sinh viên nào khớp bộ lọc trạng thái nộp.</p>
                ) : (
                  <div className="table-scroll max-h-72 overflow-y-auto rounded-xl border border-[var(--border-subtle)]">
                    <table>
                      <thead>
                        <tr>
                          <th scope="col">Sinh viên</th>
                          <th scope="col">MSSV</th>
                          <th scope="col">Trạng thái</th>
                          <th scope="col">Thời gian nộp</th>
                          <th scope="col">Tệp nộp</th>
                          <th scope="col">Điểm &amp; Nhận xét</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredSubmissions.map(item => {
                          const badge = stateLabel(item.submissionState)
                          const subHost = extractHost(item.fileUrl)
                          return (
                            <tr key={item.studentId}>
                              <th scope="row">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <b>{item.fullName}</b>
                                  {!item.enrolled && <span className="status-badge neutral">Đã rời lớp</span>}
                                </div>
                                <small className="font-mono-num">{item.email}</small>
                              </th>
                              <td className="font-mono-num">{item.studentCode || '—'}</td>
                              <td>
                                <span className={`status-badge ${badge.badgeClass}`}>{badge.text}</span>
                              </td>
                              <td className="font-mono-num">{formatDateTime(item.submittedAt)}</td>
                              <td>
                                {item.fileUrl ? (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <AcademicFileAction
                                      key={item.fileUrl}
                                      path={item.fileUrl}
                                      label="bài nộp"
                                      className="underline font-bold text-sm"
                                    />
                                    {item.fileExternalLink && (
                                      <span className="status-badge neutral">
                                        Liên kết ngoài{subHost ? ` (${subHost})` : ''}
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  '—'
                                )}
                              </td>
                              <td>
                                <div className="font-mono-num font-bold">
                                  {item.score === null ? 'Chưa chấm' : number.format(item.score)}
                                </div>
                                {item.feedback && (
                                  <div className="text-xs text-[var(--text-secondary)] max-w-xs truncate" title={item.feedback}>
                                    {item.feedback}
                                  </div>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}
        </QueryState>
      </aside>
    </div>
  )
}
