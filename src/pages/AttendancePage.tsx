import { useQuery } from '@tanstack/react-query'
import { Download, Eye, Search, ShieldOff } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AttendanceSessionDrawer } from '../components/attendance/AttendanceSessionDrawer'
import { CustomSelect } from '../components/common/CustomSelect'
import { ActiveClassFilter, ListSummary } from '../components/common/ListFilters'
import { Pagination } from '../components/common/Pagination'
import { QueryState } from '../components/common/QueryState'
import { SemesterFilter } from '../components/common/SemesterFilter'
import { TableSkeleton } from '../components/common/Skeleton'
import { readAdminView } from '../components/layout/adminNavigation'
import { useDetailParam } from '../hooks/useDetailParam'
import { useCsvExport } from '../hooks/useCsvExport'
import { useSemesterFilter, useSemesterPage } from '../hooks/useSemesterFilter'
import { formatAttendanceRate, formatAttendanceRatio, formatRecordedAbsence } from '../lib/attendance'
import {
  getAttendanceSessionDetail,
  getAttendanceSummary,
  listAttendanceSessions,
  listClassAbsenceAlerts,
  listStudentAbsenceAlerts,
  type SessionStatus,
} from '../services/attendanceService'

const number = new Intl.NumberFormat('vi-VN')
const LIVE_POLL_MS = 15_000

type AlertMode = 'classes' | 'students'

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

export function AttendancePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = readAdminView(searchParams, 'sessions', 'alerts')
  const classIdFilter = searchParams.get('classId') ?? ''
  const { semesterId, ready, pageScope, filterProps } = useSemesterFilter()
  const alertView = searchParams.get('view')
  const alertMode: AlertMode = alertView === 'students' || alertView === 'classes'
    ? alertView
    : classIdFilter ? 'students' : 'classes'
  const [draft, setDraft] = useState('')
  const [q, setQ] = useState('')
  const [statusFilter, setStatusFilter] = useState<SessionStatus | ''>('')
  const [page, setPage] = useSemesterPage(pageScope)
  const [classAlertPage, setClassAlertPage] = useSemesterPage(pageScope)
  const [studentDraft, setStudentDraft] = useState('')
  const [studentQuery, setStudentQuery] = useState('')
  const [studentAlertPage, setStudentAlertPage] = useSemesterPage(pageScope)

  const [drawerSessionId, setDrawerSessionId] = useDetailParam('sessionId', activeTab === 'sessions')
  const { exporting, exportError, exportNotice, runExport } = useCsvExport()

  function keepSemesterData<T>(data: T | undefined, previous?: { queryKey: readonly unknown[] }) {
    return previous?.queryKey[1] === semesterId ? data : undefined
  }

  const sessions = useQuery({
    queryKey: ['attendance-sessions', semesterId, q, classIdFilter, statusFilter, page],
    queryFn: ({ signal }) =>
      listAttendanceSessions(
        { q, semesterId, classId: classIdFilter || undefined, status: statusFilter, page, size: 20 },
        signal,
      ),
    placeholderData: keepSemesterData,
    enabled: ready && activeTab === 'sessions',
    refetchInterval: statusFilter === 'CLOSED' ? false : LIVE_POLL_MS,
    refetchIntervalInBackground: false,
  })

  const sessionDetail = useQuery({
    queryKey: ['attendance-session', drawerSessionId],
    queryFn: ({ signal }) => getAttendanceSessionDetail(drawerSessionId!, signal),
    enabled: drawerSessionId !== null,
    refetchInterval: query => (query.state.data?.status === 'OPEN' ? LIVE_POLL_MS : false),
    refetchIntervalInBackground: false,
  })

  const classAlerts = useQuery({
    queryKey: ['attendance-alerts', semesterId, 'classes', classAlertPage],
    queryFn: ({ signal }) => listClassAbsenceAlerts({ semesterId, page: classAlertPage, size: 20 }, signal),
    placeholderData: keepSemesterData,
    enabled: ready && activeTab === 'alerts' && alertMode === 'classes',
  })

  const studentAlerts = useQuery({
    queryKey: ['attendance-alerts', semesterId, 'students', studentQuery, classIdFilter, studentAlertPage],
    queryFn: ({ signal }) =>
      listStudentAbsenceAlerts(
        { q: studentQuery, semesterId, classId: classIdFilter || undefined, page: studentAlertPage, size: 20 },
        signal,
      ),
    placeholderData: keepSemesterData,
    enabled: ready && activeTab === 'alerts' && alertMode === 'students',
  })

  const alertList = alertMode === 'classes' ? classAlerts : studentAlerts
  const alertRows = alertList.data?.items
  const checkEmptyAlerts = activeTab === 'alerts' && alertRows?.length === 0
  const summary = useQuery({
    queryKey: ['attendance-summary', semesterId],
    queryFn: ({ signal }) => getAttendanceSummary(semesterId, signal),
    enabled: ready && (activeTab === 'sessions' || checkEmptyAlerts),
    refetchInterval: activeTab !== 'sessions' || classIdFilter ? false : LIVE_POLL_MS,
    refetchIntervalInBackground: false,
  })
  const alertsVerified = alertRows != null && (alertRows.length > 0
    ? alertRows.every(item => item.attendanceSummary != null)
    : summary.data?.attendanceSummary != null)
  const alertsLoading = alertList.isPending || (checkEmptyAlerts && summary.isPending)
  const alertsError = !alertList.data ? alertList.error : checkEmptyAlerts && !summary.data ? summary.error : null

  function retryAlerts() {
    if (checkEmptyAlerts && summary.isError) void summary.refetch()
    else void alertList.refetch()
  }

  function clearClassFilter() {
    const next = new URLSearchParams(searchParams)
    next.delete('classId')
    if (activeTab === 'alerts') next.set('view', alertMode)
    setSearchParams(next, { replace: true })
    setPage(0)
    setStudentAlertPage(0)
  }

  const summaryData = summary.data
  const sessionRows = sessions.data?.items ?? []
  const classAlertRows = classAlerts.data?.items ?? []
  const studentAlertRows = studentAlerts.data?.items ?? []

  const semesterFilter = <SemesterFilter {...filterProps} />

  return (
    <div className="page-stack">
      {exportNotice && (
        <p className="success-notice" role="status">
          {exportNotice}
        </p>
      )}
      {exportError && (
        <div className="bento-card error-notice" role="alert">
          {exportError}
        </div>
      )}

      {activeTab === 'sessions' ? (
        <section className="bento-card overflow-hidden" aria-label="Danh sách phiên điểm danh">
          <form
            className="filters module-filters"
            onSubmit={event => {
              event.preventDefault()
              setQ(draft.trim())
              setPage(0)
            }}
          >
            <label className="field search-field">
              Tìm phiên điểm danh
              <input
                value={draft}
                onChange={event => setDraft(event.target.value)}
                placeholder="Mã lớp, tên lớp hoặc giảng viên"
              />
            </label>

            <button type="submit" className="button secondary">
              <Search size={16} aria-hidden="true" /> Tìm kiếm
            </button>
            {semesterFilter}
            <CustomSelect
              label="Trạng thái"
              value={statusFilter}
              options={[
                { value: '', label: 'Tất cả trạng thái' },
                { value: 'OPEN', label: 'Đang mở (LIVE)' },
                { value: 'CLOSED', label: 'Đã chốt' },
              ]}
              onChange={nextStatus => {
                setStatusFilter(nextStatus as SessionStatus | '')
                setPage(0)
              }}
            />
            <button
              type="button"
              className="button secondary module-export"
              disabled={!ready || exporting}
              onClick={() =>
                void runExport({
                  url: '/admin/exports/attendance-sessions',
                  params: {
                    q,
                    semesterId,
                    classId: classIdFilter || undefined,
                    status: statusFilter,
                  },
                  fallbackFileName: 'uniclass-attendance-sessions.csv',
                })
              }
            >
              <Download size={16} aria-hidden="true" />
              {exporting ? 'Đang xuất...' : 'Xuất CSV'}
            </button>
            {classIdFilter && <ActiveClassFilter onClear={clearClassFilter} />}
          </form>
          {ready && <ListSummary
            label="Thống kê phiên điểm danh"
            pending={!classIdFilter && summary.isPending}
            error={!classIdFilter && !summaryData && summary.isError}
            onRetry={() => void summary.refetch()}
          >
            {classIdFilter ? (
              sessions.data && <strong>{number.format(sessions.data.totalElements)} phiên khớp bộ lọc</strong>
            ) : summaryData && (
              <>
                <strong>{number.format(summaryData.openSessionCount)} phiên đang mở</strong>
                <span>{number.format(summaryData.closedSessionCount)} phiên đã chốt</span>
                {summaryData.staleOpenSessionCount > 0 && (
                  <span className="text-[var(--danger-text)]">{number.format(summaryData.staleOpenSessionCount)} phiên mở &gt; 2 giờ</span>
                )}
                <span>Chuyên cần: {formatAttendanceRate(summaryData.attendanceSummary?.rate ?? null)}</span>
              </>
            )}
            {statusFilter !== 'CLOSED' && <span>Tự cập nhật mỗi 15 giây</span>}
          </ListSummary>}


          {ready && <QueryState
            loading={sessions.isPending}
            error={sessions.data ? null : sessions.error}
            retry={() => void sessions.refetch()}
            skeleton={<TableSkeleton rows={6} cols={6} />}
          >
            {sessionRows.length === 0 ? (
              <p className="notice">Chưa có phiên điểm danh phù hợp.</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Lớp học</th>
                      <th scope="col">Giảng viên</th>
                      <th scope="col">Thời gian</th>
                      <th scope="col">Tỷ lệ có mặt trong phiên</th>
                      <th scope="col">Trạng thái</th>
                      <th scope="col">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sessionRows.map(item => (
                      <tr key={item.sessionId}>
                        <td>
                          <Link
                            to={`/classes/${item.classId}`}
                            className="font-mono-num font-extrabold hover:underline"
                          >
                            {item.classCode}
                          </Link>
                          <div className="text-xs text-[var(--text-secondary)]">
                            {item.className} · {item.semester}
                          </div>
                        </td>
                        <td>{item.lecturerName}</td>
                        <td className="font-mono-num text-xs cell-nowrap">
                          <div>Mở: {formatDateTime(item.createdAt)}</div>
                          <div className="text-[var(--text-secondary)]">Đóng: {formatDateTime(item.closedAt)}</div>
                        </td>
                        <td className="font-mono-num cell-nowrap">
                          <div className="font-bold">
                            {formatAttendanceRate(item.attendanceRate)}
                          </div>
                          <div className="text-xs text-[var(--text-secondary)]">
                            {formatAttendanceRatio(item.presentCount, item.expectedCount)}
                          </div>
                        </td>
                        <td className="cell-nowrap">
                          <div className="flex flex-wrap gap-1.5">
                            <span className={item.status === 'OPEN' ? 'status-badge locked' : 'status-badge active'}>
                              {item.status === 'OPEN' ? 'LIVE' : 'Đã chốt'}
                            </span>
                            {item.stale && <span className="status-badge locked">Mở &gt; 2 giờ</span>}
                          </div>
                        </td>
                        <td className="cell-nowrap">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              className="button secondary small"
                              onClick={() => setDrawerSessionId(item.sessionId)}
                            >
                              <Eye size={14} aria-hidden="true" />
                              Chi tiết
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {sessions.data && <Pagination data={sessions.data} onPage={setPage} />}
          </QueryState>}
        </section>
      ) : (
        <section className="bento-card overflow-hidden" aria-label="Danh sách cảnh báo vắng quá 20 phần trăm">
          <form
            className="filters module-filters"
            onSubmit={event => {
              event.preventDefault()
              setStudentQuery(studentDraft.trim())
              setStudentAlertPage(0)
            }}
          >
            {alertMode === 'students' && <>
              <label className="field search-field">
                Tìm sinh viên cảnh báo
                <input
                  value={studentDraft}
                  onChange={event => setStudentDraft(event.target.value)}
                  placeholder="Tên, email, MSSV hoặc mã lớp"
                />
              </label>
              <button type="submit" className="button secondary">
                <Search size={16} aria-hidden="true" /> Tìm kiếm
              </button>
            </>}
            {semesterFilter}
            <CustomSelect
              label="Xem theo"
              value={alertMode}
              options={[
                { value: 'classes', label: classIdFilter ? 'Lớp học (toàn trường)' : 'Lớp học' },
                { value: 'students', label: 'Sinh viên' },
              ]}
              onChange={value => {
                const next = new URLSearchParams(searchParams)
                next.set('view', value)
                setSearchParams(next, { replace: true })
              }}
            />
            <button
              type="button"
              className="button secondary module-export"
              disabled={!ready || !alertsVerified || exporting}
              onClick={() =>
                void runExport(
                  alertMode === 'classes'
                    ? {
                        url: '/admin/exports/attendance-alerts-classes',
                        params: { semesterId },
                        fallbackFileName: 'uniclass-attendance-alerts-classes.csv',
                      }
                    : {
                        url: '/admin/exports/attendance-alerts-students',
                        params: {
                          q: studentQuery,
                          semesterId,
                          classId: classIdFilter || undefined,
                        },
                        fallbackFileName: 'uniclass-attendance-alerts-students.csv',
                      },
                )
              }
            >
              <Download size={14} aria-hidden="true" />
              {exporting ? 'Đang xuất...' : 'Xuất CSV'}
            </button>
            {classIdFilter && alertMode === 'students' && <ActiveClassFilter onClear={clearClassFilter} />}
          </form>
          {ready && <ListSummary label="Thống kê cảnh báo điểm danh">
            {alertsVerified && alertList.data && (
              <strong>
                {number.format(alertList.data.totalElements)} {alertMode === 'classes' ? 'lớp' : 'lượt sinh viên'} vượt ngưỡng
              </strong>
            )}
            <span>Lượt vắng đã ghi nhận / tổng lượt dự kiến cả khóa. Ngưỡng cảnh báo trên 20% trước khi làm tròn.</span>
          </ListSummary>}

          {ready && !alertsLoading && !alertsError && !alertsVerified ? (
            <p className="notice">Chưa đủ dữ liệu để xác định cảnh báo vắng cả khóa.</p>
          ) : ready && (alertMode === 'classes' ? (
            <QueryState
              loading={alertsLoading}
              error={alertsError}
              retry={retryAlerts}
              skeleton={<TableSkeleton rows={5} cols={5} />}
            >
              {classAlertRows.length === 0 ? (
                <p className="notice">Không có lớp đang hoạt động nào vắng vượt ngưỡng 20%.</p>
              ) : (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Lớp học</th>
                        <th scope="col">Giảng viên</th>
                        <th scope="col">Phiên đã chốt</th>
                        <th scope="col">Tỷ lệ vắng</th>
                        <th scope="col">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {classAlertRows.map(item => {
                        const absence = formatRecordedAbsence(item.attendanceSummary)
                        return (
                          <tr key={item.classId}>
                            <td>
                              <Link
                                to={`/classes/${item.classId}`}
                                className="font-mono-num font-extrabold hover:underline"
                              >
                                {item.classCode}
                              </Link>
                              <div className="text-xs text-[var(--text-secondary)]">{item.className}</div>
                            </td>
                            <td>{item.lecturerName}</td>
                            <td className="font-mono-num cell-nowrap">{number.format(item.closedSessionCount)} phiên</td>
                            <td className="cell-nowrap">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="status-badge locked font-mono-num">
                                  {absence.exceedsThreshold ? `Vắng > 20% · ${absence.rate}` : absence.rate}
                                </span>
                                <span className="font-mono-num text-xs text-[var(--text-secondary)]">
                                  {absence.exceedsThreshold && `(${absence.ratio})`}
                                </span>
                              </div>
                            </td>
                            <td className="cell-nowrap">
                              <Link to={`/classes/${item.classId}`} className="button secondary small">
                                Xem chi tiết
                              </Link>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              {classAlerts.data && <Pagination data={classAlerts.data} onPage={setClassAlertPage} />}
            </QueryState>
          ) : (
            <QueryState
              loading={alertsLoading}
              error={alertsError}
              retry={retryAlerts}
              skeleton={<TableSkeleton rows={5} cols={5} />}
            >
              {studentAlertRows.length === 0 ? (
                <p className="notice">Không có sinh viên nào vắng vượt ngưỡng 20%.</p>
              ) : (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Sinh viên</th>
                        <th scope="col">MSSV</th>
                        <th scope="col">Lớp học</th>
                        <th scope="col">Có mặt / Đã học</th>
                        <th scope="col">Tỷ lệ vắng</th>
                      </tr>
                    </thead>
                    <tbody>
                      {studentAlertRows.map(item => {
                        const summary = item.attendanceSummary
                        const absence = formatRecordedAbsence(summary)
                        return (
                          <tr key={`${item.studentId}-${item.classId}`}>
                            <td>
                              <div className="font-bold">{item.fullName}</div>
                              <div className="font-mono-num text-xs text-[var(--text-secondary)]">{item.email}</div>
                            </td>
                            <td className="font-mono-num cell-nowrap">{item.studentCode || '—'}</td>
                            <td>
                              <Link
                                to={`/classes/${item.classId}`}
                                className="font-mono-num font-extrabold hover:underline"
                              >
                                {item.classCode}
                              </Link>
                              <div className="text-xs text-[var(--text-secondary)]">{item.className}</div>
                            </td>
                            <td className="font-mono-num cell-nowrap">
                              {summary ? formatAttendanceRatio(summary.presentCount, summary.expectedCount) : '—'}
                            </td>
                            <td className="cell-nowrap">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="status-badge locked font-mono-num">
                                  {absence.exceedsThreshold ? `Vắng > 20% · ${absence.rate}` : absence.rate}
                                </span>
                                <span className="font-mono-num text-xs text-[var(--text-secondary)]">
                                  {absence.exceedsThreshold && `(${absence.ratio})`}
                                </span>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              {studentAlerts.data && <Pagination data={studentAlerts.data} onPage={setStudentAlertPage} />}
            </QueryState>
          ))}
        </section>
      )}

      {drawerSessionId && (
        <AttendanceSessionDrawer
          sessionId={drawerSessionId}
          detail={sessionDetail.data}
          loading={sessionDetail.isPending}
          error={sessionDetail.data ? null : sessionDetail.error}
          onRetry={() => void sessionDetail.refetch()}
          onClose={() => setDrawerSessionId(null)}
        />
      )}
    </div>
  )
}
