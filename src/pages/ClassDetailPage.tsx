import { useMutationState, useQuery } from '@tanstack/react-query'
import { Archive, ArrowLeft, BookOpen, CalendarClock, ClipboardList, Pencil, RotateCcw, Trash2, UserPlus, UsersRound } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { formatAttendanceCount, formatAttendanceRate, formatAttendanceRatio, formatRecordedAbsence } from '../lib/attendance'
import { semesterSearchParams } from '../lib/semesterFilter'
import { ClassAccountPicker, type AccountChoice } from '../components/classes/ClassAccountPicker'
import { ClassEnrollmentBadge } from '../components/classes/ClassEnrollmentBadge'
import { ClassForm } from '../components/classes/ClassForm'
import { ClassLearningReadView } from '../components/classes/ClassLearningReadView'
import { ClassMemberDialog } from '../components/classes/ClassMemberDialog'
import { classFormWrite, isUnresolvedClassWrite, useClassWrite } from '../components/classes/useClassWrite'
import { ConfirmAction } from '../components/common/ConfirmAction'
import { QueryState } from '../components/common/QueryState'
import { ClassDetailSkeleton } from '../components/common/Skeleton'
import { StatusBadge } from '../components/common/StatusBadge'
import { Tabs } from '../components/common/Tabs'
import { errorMessage, responseCode, responseStatus } from '../services/api'
import { archiveClass, deleteClass, getClassDetail, removeClassMember, restoreClass, type AdminClassMember } from '../services/classService'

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
type ClassDetailForm = typeof classFormWrite[keyof typeof classFormWrite]
type Confirmation =
  | { action: 'archive' | 'delete' }
  | { action: 'restore'; lecturerId?: string }
  | { action: 'remove'; member: AdminClassMember }

const confirmationCopy = {
  archive: { title: 'Lưu trữ lớp', label: 'Xác nhận lưu trữ', done: 'Đã lưu trữ lớp học.' },
  restore: { title: 'Khôi phục lớp', label: 'Xác nhận khôi phục', done: 'Đã khôi phục lớp học.' },
  delete: { title: 'Xóa lớp', label: 'Xác nhận xóa lớp', done: '' },
  remove: { title: 'Xóa khỏi lớp', label: 'Xác nhận gỡ sinh viên', done: 'Đã gỡ sinh viên khỏi lớp.' },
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
  return <ClassDetail key={id} id={id} />
}

function ClassDetail({ id }: { id: string }) {
  const [activeTab, setActiveTab] = useState<DetailTab>('overview')
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const [replacementRequired, setReplacementRequired] = useState(false)
  const [replacement, setReplacement] = useState<AccountChoice | null>(null)
  const [form, setForm] = useState<ClassDetailForm | null>(null)
  const [message, setMessage] = useState('')
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const semesterId = params.get('semesterId') ?? undefined
  const classesLink = { pathname: '/classes', search: semesterSearchParams('', semesterId).toString() }

  const detail = useQuery({
    queryKey: ['class', id],
    queryFn: ({ signal }) => getClassDetail(id, signal),
  })

  const unresolvedForm = useMutationState({
    filters: {
      predicate: entry => {
        const [kind, classId] = entry.options.mutationKey ?? []
        return classId === id && (kind === classFormWrite.edit || kind === classFormWrite.addMember)
          && isUnresolvedClassWrite(entry)
      },
    },
    select: entry => entry.options.mutationKey?.[0],
  }).at(-1)

  const change = useClassWrite<Confirmation>({
    mutationKey: ['class-lifecycle', id],
    classId: id,
    onVerified: (input, notice) => finishChange(input.action, notice),
    send: (input, requestId) => {
      switch (input.action) {
        case 'archive': return archiveClass(id, requestId)
        case 'restore': return input.lecturerId ? restoreClass(id, requestId, input.lecturerId) : restoreClass(id, requestId)
        case 'delete': return deleteClass(id, requestId)
        case 'remove': return removeClassMember(id, input.member.studentId, requestId)
      }
    },
    verify: async (input, signal) => {
      try {
        const fresh = await getClassDetail(id, signal)
        if (fresh.id !== id) throw new Error('Phản hồi không khớp lớp đã thao tác.')
        switch (input.action) {
          case 'archive':
            return { notice: fresh.status === 'ARCHIVED'
              ? 'Lớp hiện ở trạng thái lưu trữ. Chưa xác nhận được kết quả lưu trữ.'
              : 'Lớp vẫn đang hoạt động. Chưa xác nhận được kết quả lưu trữ.' }
          case 'restore':
            return { notice: fresh.status === 'ACTIVE'
              ? 'Lớp đang hoạt động. Chưa xác nhận được kết quả khôi phục.'
              : 'Lớp vẫn đang lưu trữ. Chưa xác nhận được kết quả khôi phục.' }
          case 'delete':
            return { notice: 'Lớp vẫn xuất hiện. Chưa xác nhận được kết quả xóa.' }
          case 'remove': {
            const absent = Array.isArray(fresh.members) && !fresh.members.some(member => member.studentId === input.member.studentId)
            return { notice: absent ? confirmationCopy.remove.done : 'Chưa xác nhận được sinh viên đã được gỡ khỏi lớp.' }
          }
        }
      } catch (error) {
        if (input.action === 'delete' && responseStatus(error) === 404) {
          return { notice: 'Đã xóa lớp học.', confirmed: true }
        }
        throw error
      }
    },
  })

  const course = detail.data
  const visibleForm = unresolvedForm ?? (course?.status === 'ACTIVE' && !detail.isError ? form : null)
  const reportSemesterId = semesterId ? course?.semesterId ?? semesterId : undefined
  const { uncertain, recoveryPending } = change
  const choosingReplacement = confirmation?.action === 'restore' && replacementRequired
  const confirmationError = confirmation?.action === 'archive' && responseStatus(change.error) === 409
    ? 'Vui lòng nhờ giảng viên chốt phiên điểm danh đang mở trước khi lưu trữ lớp.'
    : choosingReplacement && responseCode(change.error) === 40918
      ? 'Giảng viên đang phụ trách đã lưu trữ. Hãy chọn giảng viên đang hoạt động để khôi phục lớp.'
      : change.error
      ? errorMessage(change.error)
      : ''
  const recoveryMessage = change.recoveryError ? errorMessage(change.recoveryError) : change.recoveryNotice
  const disabled = uncertain || change.pending || recoveryPending || detail.isFetching || Boolean(unresolvedForm)

  function finishChange(action: Confirmation['action'], notice: string) {
    setConfirmation(null)
    if (action === 'delete') void navigate(classesLink, { replace: true })
    else setMessage(notice)
  }

  function refreshStatus() {
    if (uncertain) change.recover()
    else void detail.refetch()
  }

  function cancelChange() {
    const action = change.unresolvedInput?.action
    if (!action) return
    change.cancel(status => {
      if (status === 'APPLIED') finishChange(action, confirmationCopy[action].done)
      else {
        setConfirmation(null)
        setMessage('Đã hủy yêu cầu trước đó.')
      }
    })
  }

  function openConfirmation(next: Confirmation) {
    change.reset()
    setReplacementRequired(next.action === 'restore' && course?.lecturerId === null)
    setReplacement(null)
    setMessage('')
    setConfirmation(next)
  }

  function showForm(next: ClassDetailForm) {
    setMessage('')
    setForm(next)
  }

  function handleFormResult(notice: string) {
    setForm(null)
    setMessage(notice)
  }

  const members = course?.members ?? []
  const attendance = course?.attendance.attendanceSummary
  const schedules = course?.schedules ?? []

  return (
    <div className="page-stack">
      <Link className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] w-fit" to={classesLink}>
        <ArrowLeft size={16} aria-hidden="true" />
        Danh sách lớp học
      </Link>

      {uncertain && (!confirmation || detail.isError) && (
        <div className="bento-card notice" role="alert">
          <p>{recoveryMessage ?? 'Hãy tải lại trạng thái trước khi thực hiện thao tác khác với lớp học.'}</p>
          <button
            type="button"
            className="button secondary"
            disabled={recoveryPending}
            onClick={refreshStatus}
          >
            Tải lại trạng thái
          </button>
          <button type="button" className="button primary" disabled={recoveryPending} onClick={cancelChange}>
            Hủy yêu cầu chưa xác nhận
          </button>
        </div>
      )}

      <QueryState
        loading={detail.isPending}
        error={detail.error}
        retry={refreshStatus}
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
                  <ClassEnrollmentBadge visibility={course.effectiveVisibility} />
                </div>
                <h2 className="text-xl font-extrabold tracking-tight mt-1">{course.name}</h2>
                <p className="text-sm text-[var(--text-secondary)]">
                  Giảng viên: <b className="text-[var(--text-primary)]">{course.lecturerName}</b> · Học kỳ{' '}
                  <b className="font-mono-num text-[var(--text-primary)]">{course.semester}</b>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link className="button secondary" to={{ pathname: '/attendance', search: semesterSearchParams(`classId=${course.id}`, reportSemesterId).toString() }}>
                  Điểm danh của lớp
                </Link>
                {course.status === 'ACTIVE' ? (
                  <>
                    <button type="button" className="button primary" disabled={disabled} onClick={() => showForm(classFormWrite.edit)}>
                      <Pencil size={16} aria-hidden="true" /> Chỉnh sửa lớp
                    </button>
                    <button type="button" className="button secondary" disabled={disabled}
                      onClick={() => openConfirmation({ action: 'archive' })}>
                      <Archive size={16} aria-hidden="true" /> Lưu trữ lớp
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="button primary"
                    disabled={disabled}
                    onClick={() => openConfirmation({ action: 'restore' })}
                  >
                    <RotateCcw size={16} aria-hidden="true" /> Khôi phục lớp
                  </button>
                )}
                <button type="button" className="button danger" disabled={disabled}
                  onClick={() => openConfirmation({ action: 'delete' })}>
                  <Trash2 size={16} aria-hidden="true" /> Xóa lớp
                </button>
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
                        <dt className="text-xs text-[var(--text-secondary)]">Sĩ số</dt>
                        <dd className="font-mono-num mt-1 font-bold text-[var(--text-primary)]">
                          {number.format(course.memberCount)}/{course.maxStudents ? number.format(course.maxStudents) : '—'}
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
                        <dt className="text-xs text-[var(--text-secondary)]">Tỷ lệ chuyên cần</dt>
                        <dd className="font-mono-num mt-1 text-lg font-extrabold text-[var(--text-primary)]">
                          {formatAttendanceRate(attendance?.rate ?? null)}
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
                          {formatAttendanceCount(attendance?.presentCount)}
                        </dd>
                      </div>
                      <div className="bento-inset p-3">
                        <dt className="text-xs text-[var(--text-secondary)]">Lượt ở buổi đã học</dt>
                        <dd className="font-mono-num mt-1 text-lg font-extrabold text-[var(--text-primary)]">
                          {formatAttendanceCount(attendance?.expectedCount)}
                        </dd>
                      </div>
                    </dl>
                  </section>
                </div>
              )}

              {activeTab === 'members' && (
                <section className="bento-card overflow-hidden" aria-label="Danh sách thành viên">
                  <div className="section-heading flex-wrap gap-2">
                    <h3>Danh sách sinh viên</h3>
                    {course.status === 'ACTIVE' && (
                      <button type="button" className="button primary small" disabled={disabled} onClick={() => showForm(classFormWrite.addMember)}>
                        <UserPlus size={16} aria-hidden="true" /> Thêm sinh viên
                      </button>
                    )}
                  </div>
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
                            <th scope="col">Chuyên cần</th>
                            <th scope="col">Vắng đã ghi nhận / Theo lịch</th>
                            {course.status === 'ACTIVE' && <th scope="col">Thao tác</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {members.map(member => {
                            const summary = member.attendanceSummary
                            const absence = formatRecordedAbsence(summary)
                            return (
                              <tr key={member.studentId}>
                                <th scope="row">
                                  <b>{member.fullName}</b>
                                  <small className="font-mono-num">{member.email}</small>
                                </th>
                                <td className="font-mono-num cell-nowrap">{member.studentCode || '—'}</td>
                                <td className="font-mono-num cell-nowrap">{formatDate(member.joinedAt)}</td>
                                <td className="font-mono-num cell-nowrap">
                                  <div className="font-bold">{formatAttendanceRate(summary?.rate ?? null)}</div>
                                  {summary && summary.expectedCount > 0 && (
                                    <div className="text-xs text-[var(--text-secondary)]">
                                      {formatAttendanceRatio(summary.presentCount, summary.expectedCount)}
                                    </div>
                                  )}
                                </td>
                                <td className="cell-nowrap">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono-num font-bold">
                                      {absence.rate}
                                    </span>
                                    {absence.exceedsThreshold && (
                                      <span className="status-badge locked font-mono-num">
                                        Vắng &gt; 20%
                                      </span>
                                    )}
                                  </div>
                                  {absence.ratio !== '—' && (
                                    <div className="text-xs text-[var(--text-secondary)]">
                                      {absence.ratio} buổi vắng đã ghi nhận / theo lịch cả khóa
                                    </div>
                                  )}
                                </td>
                                {course.status === 'ACTIVE' && (
                                  <td className="cell-nowrap">
                                    <button type="button" className="button secondary small" disabled={disabled}
                                      aria-label={`Xóa khỏi lớp: ${member.fullName}`}
                                      onClick={() => openConfirmation({ action: 'remove', member })}>
                                      Xóa khỏi lớp
                                    </button>
                                  </td>
                                )}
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
                      <Link className="button secondary small" to={{ pathname: '/academics', search: semesterSearchParams(`tab=assignments&classId=${course.id}`, reportSemesterId).toString() }}>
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
                      <Link className="button secondary small" to={{ pathname: '/academics', search: semesterSearchParams(`tab=materials&classId=${course.id}`, reportSemesterId).toString() }}>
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
                  <ClassLearningReadView classId={id} />
                </div>
              )}
            </Tabs>

            {confirmation && (
              <ConfirmAction
                title={confirmationCopy[confirmation.action].title}
                confirmLabel={confirmationCopy[confirmation.action].label}
                error={confirmationError}
                recoveryMessage={recoveryMessage}
                uncertain={uncertain}
                pending={change.pending || recoveryPending}
                confirmDisabled={choosingReplacement && !replacement}
                controls={choosingReplacement && !uncertain && (
                  <fieldset className="mt-3" disabled={change.pending || recoveryPending}>
                    <ClassAccountPicker role="ROLE_LECTURER" value={replacement} onChange={setReplacement} />
                  </fieldset>
                )}
                onConfirm={() => {
                  const input = choosingReplacement && replacement
                    ? { action: 'restore' as const, lecturerId: replacement.id }
                    : confirmation
                  change.submit(input, () => finishChange(input.action, confirmationCopy[input.action].done), error => {
                    if (input.action === 'restore' && responseCode(error) === 40918) {
                      setReplacement(null)
                      setReplacementRequired(true)
                    }
                  })
                }}
                onDismiss={() => setConfirmation(null)}
                onRefresh={refreshStatus}
                onCancelRequest={cancelChange}
              >
                {confirmation.action === 'archive' && <>Lưu trữ lớp <strong>{course.code}</strong> và giữ lịch sử lớp học?</>}
                {confirmation.action === 'restore' && <>Khôi phục lớp <strong>{course.code}</strong> về trạng thái đang hoạt động?</>}
                {confirmation.action === 'delete' && <>Xóa vĩnh viễn lớp <strong>{course.code}</strong>? Lịch học, thành viên,
                  điểm danh, bài tập, bài nộp, điểm, học liệu và thông báo của lớp sẽ bị xóa.</>}
                {confirmation.action === 'remove' && <>Gỡ <strong>{confirmation.member.fullName}</strong> khỏi lớp <strong>{course.code}</strong>?</>}
              </ConfirmAction>
            )}
          </>
        )}
      </QueryState>

      {course && visibleForm === classFormWrite.edit && (
        <ClassForm course={course} onDismiss={() => setForm(null)}
          onSaved={() => handleFormResult('Đã cập nhật lớp học.')} onResolved={handleFormResult} />
      )}
      {course && visibleForm === classFormWrite.addMember && (
        <ClassMemberDialog course={course} onDismiss={() => setForm(null)}
          onAdded={() => handleFormResult('Đã thêm sinh viên vào lớp.')} onResolved={handleFormResult} />
      )}
    </div>
  )
}
