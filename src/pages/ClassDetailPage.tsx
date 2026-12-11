import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive, ArrowLeft, BookOpen, CalendarClock, ClipboardList, RotateCcw, UsersRound } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ConfirmAction } from '../components/common/ConfirmAction'
import { QueryState } from '../components/common/QueryState'
import { ClassDetailSkeleton } from '../components/common/Skeleton'
import { StatusBadge } from '../components/common/StatusBadge'
import { Tabs } from '../components/common/Tabs'
import { errorMessage, isUncertainWrite, responseStatus } from '../services/api'
import { archiveClass, getClassDetail, restoreClass } from '../services/classService'
import { getSession, type AdminSession } from '../services/session'

const number = new Intl.NumberFormat('vi-VN')
const DAY_NAMES: Record<number, string> = {
  1: 'Thứ 2',
  2: 'Thứ 3',
  3: 'Thứ 4',
  4: 'Thứ 5',
  5: 'Thứ 6',
  6: 'Thứ 7',
  7: 'Chủ nhật',
}

type DetailTab = 'overview' | 'members' | 'schedules'
type LifecycleAction = 'archive' | 'restore'
interface LifecycleMutationInput {
  action: LifecycleAction
  sentSession: AdminSession | null
}

function formatTimeShort(raw: string): string {
  return raw.length >= 5 ? raw.slice(0, 5) : raw
}

function formatDate(iso?: string | null): string {
  if (!iso) return '—'
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export function ClassDetailPage() {
  const { id = '' } = useParams()
  const [activeTab, setActiveTab] = useState<DetailTab>('overview')
  const [confirmMode, setConfirmMode] = useState<LifecycleAction | null>(null)
  const [message, setMessage] = useState('')
  const client = useQueryClient()

  const detail = useQuery({
    queryKey: ['class', id],
    queryFn: ({ signal }) => getClassDetail(id, signal),
  })

  const lifecycle = useMutation({
    mutationFn: ({ action }: LifecycleMutationInput) => (action === 'archive' ? archiveClass(id) : restoreClass(id)),
    onError: error => {
      if (isUncertainWrite(error)) {
        void client.invalidateQueries({ queryKey: ['class', id], refetchType: 'none' })
        void client.invalidateQueries({ queryKey: ['classes'], refetchType: 'none' })
        void client.invalidateQueries({ queryKey: ['overview'], refetchType: 'none' })
        void client.invalidateQueries({ queryKey: ['attendance'], refetchType: 'none' })
      }
    },
    onSuccess: async (_result, variables) => {
      if (!variables.sentSession || getSession() !== variables.sentSession) {
        return
      }
      setConfirmMode(null)
      setMessage(variables.action === 'archive' ? 'Đã lưu trữ lớp học.' : 'Đã khôi phục lớp học.')
      await Promise.all(['class', 'classes', 'overview', 'attendance'].map(key =>
        client.invalidateQueries({ queryKey: [key] }),
      ))
    },
  })

  const course = detail.data
  const uncertain = lifecycle.isError && isUncertainWrite(lifecycle.error)
  const lifecycleError = responseStatus(lifecycle.error) === 409
    ? 'Vui lòng nhờ giảng viên chốt phiên điểm danh đang mở trước khi lưu trữ lớp.'
    : lifecycle.isError
      ? errorMessage(lifecycle.error)
      : ''

  async function refreshStatus() {
    const result = await detail.refetch()
    if (result.isSuccess) {
      lifecycle.reset()
      setConfirmMode(null)
      setMessage('Đã tải lại trạng thái lớp.')
    }
  }

  const members = course?.members ?? []
  const schedules = course?.schedules ?? []

  return (
    <div className="page-stack">
      <Link className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] w-fit" to="/classes">
        <ArrowLeft size={16} aria-hidden="true" />
        Danh sách lớp học
      </Link>

      {uncertain && !confirmMode && (
        <div className="bento-card notice" role="alert">
          <p>Hãy tải lại trạng thái trước khi thao tác vòng đời lớp học.</p>
          <button
            type="button"
            className="button secondary"
            disabled={detail.isFetching}
            onClick={() => void refreshStatus()}
          >
            Tải lại trạng thái
          </button>
        </div>
      )}

      <QueryState
        loading={detail.isPending}
        error={detail.error}
        retry={() => void detail.refetch()}
        skeleton={<ClassDetailSkeleton />}
      >
        {course && (
          <>
            <header className="bento-card p-6 flex flex-wrap items-center justify-between gap-4">
              <div className="grid gap-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono-num rounded-lg bg-[var(--accent-pill-bg)] px-2.5 py-1 text-xs font-extrabold text-[var(--accent-pill-fg)]">
                    {course.code}
                  </span>
                  <StatusBadge status={course.status} />
                </div>
                <h2 className="text-xl font-extrabold tracking-tight mt-1">{course.name}</h2>
                <p className="text-sm text-[var(--text-secondary)]">
                  Giảng viên: <b className="text-[var(--text-primary)]">{course.lecturerName}</b> · Học kỳ{' '}
                  <b className="font-mono-num text-[var(--text-primary)]">{course.semester}</b>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link className="button secondary" to={`/attendance?classId=${course.id}`}>
                  Điểm danh của lớp
                </Link>
                {course.status === 'ACTIVE' ? (
                  <button
                    type="button"
                    className="button secondary"
                    disabled={uncertain || lifecycle.isPending || detail.isFetching}
                    onClick={() => {
                      lifecycle.reset()
                      setMessage('')
                      setConfirmMode('archive')
                    }}
                  >
                    <Archive size={16} aria-hidden="true" /> Lưu trữ lớp
                  </button>
                ) : (
                  <button
                    type="button"
                    className="button primary"
                    disabled={uncertain || lifecycle.isPending || detail.isFetching}
                    onClick={() => {
                      lifecycle.reset()
                      setMessage('')
                      setConfirmMode('restore')
                    }}
                  >
                    <RotateCcw size={16} aria-hidden="true" /> Khôi phục lớp
                  </button>
                )}
              </div>
            </header>

            {message && <p className="success-notice" role="status">{message}</p>}

            <Tabs
              ariaLabel="Chi tiết lớp học"
              active={activeTab}
              onChange={setActiveTab}
              tabs={[
                { id: 'overview', label: 'Tổng quan & Chuyên cần' },
                { id: 'members', label: 'Thành viên', badge: members.length },
                { id: 'schedules', label: 'Lịch học & Học vụ', badge: schedules.length },
              ]}
            >
              {activeTab === 'overview' && (
                <div className="grid gap-4">
                  <section className="bento-card p-5" aria-label="Thông tin lớp">
                    <h3 className="mb-3">Thông tin lớp</h3>
                    <dl className="grid grid-cols-2 md:grid-cols-5 gap-3">
                      <div className="bento-inset p-3">
                        <dt className="text-xs text-[var(--text-secondary)]">Mã mời lớp</dt>
                        <dd className="font-mono-num mt-1 font-extrabold text-[var(--text-primary)]">
                          {course.inviteCode || '—'}
                        </dd>
                      </div>
                      <div className="bento-inset p-3">
                        <dt className="text-xs text-[var(--text-secondary)]">Phòng học</dt>
                        <dd className="font-mono-num mt-1 font-bold text-[var(--text-primary)]">
                          {course.room || '—'}
                        </dd>
                      </div>
                      <div className="bento-inset p-3">
                        <dt className="text-xs text-[var(--text-secondary)]">Thành viên</dt>
                        <dd className="font-mono-num mt-1 font-bold text-[var(--text-primary)]">
                          {number.format(course.memberCount)}
                        </dd>
                      </div>
                      <div className="bento-inset p-3">
                        <dt className="text-xs text-[var(--text-secondary)]">Học kỳ</dt>
                        <dd className="font-mono-num mt-1 font-bold text-[var(--text-primary)]">
                          {course.semester}
                        </dd>
                      </div>
                      <div className="bento-inset p-3">
                        <dt className="text-xs text-[var(--text-secondary)]">Ngày tạo</dt>
                        <dd className="font-mono-num mt-1 font-bold text-[var(--text-primary)]">
                          {formatDate(course.createdAt)}
                        </dd>
                      </div>
                    </dl>
                  </section>

                  <section className="bento-card p-5" aria-label="Chuyên cần">
                    <h3 className="mb-3">Chuyên cần lớp học</h3>
                    <dl className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div className="bento-inset p-3">
                        <dt className="text-xs text-[var(--text-secondary)]">Tỷ lệ có mặt</dt>
                        <dd className="font-mono-num mt-1 text-lg font-extrabold text-[var(--text-primary)]">
                          {course.attendance.attendanceRate === null
                            ? 'Chưa có dữ liệu'
                            : `${number.format(course.attendance.attendanceRate)}%`}
                        </dd>
                      </div>
                      <div className="bento-inset p-3">
                        <dt className="text-xs text-[var(--text-secondary)]">Phiên đã chốt</dt>
                        <dd className="font-mono-num mt-1 text-lg font-extrabold text-[var(--text-primary)]">
                          {number.format(course.attendance.closedSessionCount)}
                        </dd>
                      </div>
                      <div className="bento-inset p-3">
                        <dt className="text-xs text-[var(--text-secondary)]">Lượt có mặt</dt>
                        <dd className="font-mono-num mt-1 text-lg font-extrabold text-[var(--text-primary)]">
                          {number.format(course.attendance.presentCount)}
                        </dd>
                      </div>
                      <div className="bento-inset p-3">
                        <dt className="text-xs text-[var(--text-secondary)]">Lượt dự kiến</dt>
                        <dd className="font-mono-num mt-1 text-lg font-extrabold text-[var(--text-primary)]">
                          {number.format(course.attendance.expectedCount)}
                        </dd>
                      </div>
                    </dl>
                  </section>
                </div>
              )}

              {activeTab === 'members' && (
                <section className="bento-card overflow-hidden" aria-label="Danh sách thành viên">
                  {members.length === 0 ? (
                    <p className="notice">Lớp học chưa có sinh viên tham gia.</p>
                  ) : (
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th scope="col">Sinh viên</th>
                            <th scope="col">MSSV</th>
                            <th scope="col">Ngày tham gia</th>
                            <th scope="col">Có mặt</th>
                            <th scope="col">Tỷ lệ vắng</th>
                          </tr>
                        </thead>
                        <tbody>
                          {members.map(member => {
                            const absentCount = Math.max(0, member.eligibleSessionCount - member.presentCount)
                            return (
                              <tr key={member.studentId}>
                                <th scope="row">
                                  <b>{member.fullName}</b>
                                  <small className="font-mono-num">{member.email}</small>
                                </th>
                                <td className="font-mono-num cell-nowrap">{member.studentCode || '—'}</td>
                                <td className="font-mono-num cell-nowrap">{formatDate(member.joinedAt)}</td>
                                <td className="font-mono-num cell-nowrap">
                                  {number.format(member.presentCount)}/{number.format(member.eligibleSessionCount)}
                                </td>
                                <td className="cell-nowrap">
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono-num font-bold">
                                      {member.absenceRate === null ? '—' : `${number.format(member.absenceRate)}%`}
                                    </span>
                                    {member.absenceWarning && (
                                      <span className="status-badge locked font-mono-num">
                                        Vắng &gt; 20% ({number.format(absentCount)}/{number.format(member.eligibleSessionCount)})
                                      </span>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}

              {activeTab === 'schedules' && (
                <div className="grid gap-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <article className="bento-card p-4 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="bento-icon-box"><ClipboardList size={18} aria-hidden="true" /></span>
                        <div>
                          <div className="text-xs text-[var(--text-secondary)]">Bài tập đã giao</div>
                          <div className="font-mono-num text-xl font-extrabold">{number.format(course.assignmentCount ?? 0)}</div>
                        </div>
                      </div>
                      <Link className="button secondary small" to={`/academics?tab=assignments&classId=${course.id}`}>
                        Bài tập của lớp
                      </Link>
                    </article>
                    <article className="bento-card p-4 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="bento-icon-box"><BookOpen size={18} aria-hidden="true" /></span>
                        <div>
                          <div className="text-xs text-[var(--text-secondary)]">Học liệu & Thông báo</div>
                          <div className="font-mono-num text-xl font-extrabold">{number.format(course.materialCount ?? 0)}</div>
                        </div>
                      </div>
                      <Link className="button secondary small" to={`/academics?tab=materials&classId=${course.id}`}>
                        Học liệu của lớp
                      </Link>
                    </article>
                    <article className="bento-card p-4 flex items-center gap-3">
                      <span className="bento-icon-box"><UsersRound size={18} aria-hidden="true" /></span>
                      <div>
                        <div className="text-xs text-[var(--text-secondary)]">Phiên điểm danh đang mở</div>
                        <div className="font-mono-num text-xl font-extrabold">{number.format(course.openSessionCount ?? 0)}</div>
                      </div>
                    </article>
                  </div>

                  <section className="bento-card overflow-hidden" aria-label="Lịch học cố định">
                    <div className="section-heading">
                      <div className="flex items-center gap-2">
                        <CalendarClock size={18} aria-hidden="true" />
                        <h3>Lịch học hàng tuần</h3>
                      </div>
                    </div>
                    {schedules.length === 0 ? (
                      <p className="notice">Lớp chưa thiết lập lịch học định kỳ.</p>
                    ) : (
                      <div className="table-scroll">
                        <table>
                          <thead>
                            <tr>
                              <th scope="col">Thứ</th>
                              <th scope="col">Khung giờ</th>
                              <th scope="col">Phòng</th>
                              <th scope="col">Thời gian áp dụng</th>
                            </tr>
                          </thead>
                          <tbody>
                            {schedules.map(item => (
                              <tr key={item.id}>
                                <td className="font-bold cell-nowrap">{DAY_NAMES[item.dayOfWeek] || `Thứ ${item.dayOfWeek}`}</td>
                                <td className="font-mono-num cell-nowrap">
                                  {formatTimeShort(item.startTime)} – {formatTimeShort(item.endTime)}
                                </td>
                                <td className="font-mono-num cell-nowrap">{item.room || course.room || '—'}</td>
                                <td className="font-mono-num cell-nowrap">
                                  {formatDate(item.startDate)} → {formatDate(item.endDate)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                </div>
              )}
            </Tabs>

            {confirmMode && (
              <ConfirmAction
                title={confirmMode === 'archive' ? 'Lưu trữ lớp' : 'Khôi phục lớp'}
                confirmLabel={confirmMode === 'archive' ? 'Xác nhận lưu trữ' : 'Xác nhận khôi phục'}
                error={lifecycleError}
                uncertain={uncertain}
                pending={lifecycle.isPending || (uncertain && detail.isFetching)}
                onConfirm={() => lifecycle.mutate({ action: confirmMode, sentSession: getSession() })}
                onDismiss={() => setConfirmMode(null)}
                onRefresh={() => void refreshStatus()}
              >
                {confirmMode === 'archive' ? (
                  <>Lưu trữ lớp <strong>{course.code}</strong> và giữ lịch sử lớp học?</>
                ) : (
                  <>Khôi phục lớp <strong>{course.code}</strong> về trạng thái đang hoạt động?</>
                )}
              </ConfirmAction>
            )}
          </>
        )}
      </QueryState>
    </div>
  )
}
