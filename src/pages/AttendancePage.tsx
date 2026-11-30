import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2, Clock, Download, Eye, QrCode, ShieldOff, X } from 'lucide-react'
import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AttendanceSessionDrawer } from '../components/attendance/AttendanceSessionDrawer'
import { ConfirmAction } from '../components/common/ConfirmAction'
import { Pagination } from '../components/common/Pagination'
import { QueryState } from '../components/common/QueryState'
import { SemesterFilter } from '../components/common/SemesterFilter'
import { AttendancePageSkeleton, TableSkeleton } from '../components/common/Skeleton'
import { Tabs } from '../components/common/Tabs'
import { useCsvExport } from '../hooks/useCsvExport'
import { errorMessage, isUncertainWrite } from '../services/api'
import {
  closeAttendanceSession,
  getAttendanceSessionDetail,
  getAttendanceSummary,
  listAttendanceSessions,
  listClassAbsenceAlerts,
  listStudentAbsenceAlerts,
  type AdminAttendanceSessionItem,
  type SessionStatus,
} from '../services/attendanceService'
import { getSession, useSession, type AdminSession } from '../services/session'

const number = new Intl.NumberFormat('vi-VN')
const LIVE_POLL_MS = 15_000

type AttendanceTab = 'sessions' | 'alerts'
type AlertMode = 'classes' | 'students'

interface CloseSessionInput {
  session: AdminAttendanceSessionItem
  sentSession: AdminSession | null
}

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
  const initialTab: AttendanceTab = searchParams.get('tab') === 'alerts' ? 'alerts' : 'sessions'
  const classIdFilter = searchParams.get('classId') ?? ''

  const [activeTab, setActiveTab] = useState<AttendanceTab>(initialTab)
  const [alertMode, setAlertMode] = useState<AlertMode>('classes')
  const [semester, setSemester] = useState('')
  const [draft, setDraft] = useState('')
  const [q, setQ] = useState('')
  const [statusFilter, setStatusFilter] = useState<SessionStatus | ''>('')
  const [page, setPage] = useState(0)
  const [classAlertPage, setClassAlertPage] = useState(0)
  const [studentDraft, setStudentDraft] = useState('')
  const [studentQuery, setStudentQuery] = useState('')
  const [studentAlertPage, setStudentAlertPage] = useState(0)

  const [drawerSessionId, setDrawerSessionId] = useState<string | null>(null)
  const [confirmTarget, setConfirmTarget] = useState<AdminAttendanceSessionItem | null>(null)
  const [statusMessage, setStatusMessage] = useState('')
  const [uncertainSession, setUncertainSession] = useState<AdminSession | null>(null)
  const [manualRefreshing, setManualRefreshing] = useState(false)
  const [reloadFailed, setReloadFailed] = useState(false)
  const { exporting, exportError, exportNotice, runExport } = useCsvExport()

  const alertSubTabsId = useId()
  const alertTabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const currentSession = useSession()
  const client = useQueryClient()

  const summary = useQuery({
    queryKey: ['attendance-summary', semester],
    queryFn: ({ signal }) => getAttendanceSummary(semester, signal),
    placeholderData: keepPreviousData,
    refetchInterval: LIVE_POLL_MS,
    refetchIntervalInBackground: false,
  })

  const openSessions = useQuery({
    queryKey: ['attendance-open-sessions', semester, classIdFilter],
    queryFn: ({ signal }) =>
      listAttendanceSessions({ semester, classId: classIdFilter || undefined, status: 'OPEN', size: 50 }, signal),
    placeholderData: keepPreviousData,
    refetchInterval: LIVE_POLL_MS,
    refetchIntervalInBackground: false,
  })

  const sessions = useQuery({
    queryKey: ['attendance-sessions', q, semester, classIdFilter, statusFilter, page],
    queryFn: ({ signal }) =>
      listAttendanceSessions(
        { q, semester, classId: classIdFilter || undefined, status: statusFilter, page, size: 20 },
        signal,
      ),
    placeholderData: keepPreviousData,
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
    queryKey: ['attendance-alerts', 'classes', semester, classAlertPage],
    queryFn: ({ signal }) => listClassAbsenceAlerts({ semester, page: classAlertPage, size: 20 }, signal),
    placeholderData: keepPreviousData,
    enabled: activeTab === 'alerts' && alertMode === 'classes',
  })

  const studentAlerts = useQuery({
    queryKey: ['attendance-alerts', 'students', studentQuery, semester, classIdFilter, studentAlertPage],
    queryFn: ({ signal }) =>
      listStudentAbsenceAlerts(
        { q: studentQuery, semester, classId: classIdFilter || undefined, page: studentAlertPage, size: 20 },
        signal,
      ),
    placeholderData: keepPreviousData,
    enabled: activeTab === 'alerts' && alertMode === 'students',
  })

  const closeMutation = useMutation({
    mutationFn: ({ session }: CloseSessionInput) => closeAttendanceSession(session.sessionId),
    onError: (error, variables) => {
      if (!variables.sentSession || getSession() !== variables.sentSession) {
        return
      }
      if (isUncertainWrite(error)) {
        setUncertainSession(variables.sentSession)
        setReloadFailed(false)
        void Promise.all([
          client.invalidateQueries({ queryKey: ['attendance-summary'], refetchType: 'none' }),
          client.invalidateQueries({ queryKey: ['attendance-open-sessions'], refetchType: 'none' }),
          client.invalidateQueries({ queryKey: ['attendance-sessions'], refetchType: 'none' }),
          client.invalidateQueries({ queryKey: ['attendance-session', variables.session.sessionId], refetchType: 'none' }),
          client.invalidateQueries({ queryKey: ['attendance-alerts'], refetchType: 'none' }),
          client.invalidateQueries({ queryKey: ['overview'], refetchType: 'none' }),
          client.invalidateQueries({ queryKey: ['class'], refetchType: 'none' }),
          client.invalidateQueries({ queryKey: ['classes'], refetchType: 'none' }),
          client.invalidateQueries({ queryKey: ['attendance'], refetchType: 'none' }),
        ])
      }
    },
    onSuccess: async (closedItem, variables) => {
      if (!variables.sentSession || getSession() !== variables.sentSession) {
        return
      }
      setUncertainSession(null)
      setReloadFailed(false)
      setConfirmTarget(null)
      setStatusMessage(`Đã đóng phiên điểm danh lớp ${closedItem.classCode}.`)
      await Promise.all([
        client.invalidateQueries({ queryKey: ['attendance-summary'] }),
        client.invalidateQueries({ queryKey: ['attendance-open-sessions'] }),
        client.invalidateQueries({ queryKey: ['attendance-sessions'] }),
        client.invalidateQueries({ queryKey: ['attendance-session', closedItem.sessionId] }),
        client.invalidateQueries({ queryKey: ['attendance-alerts'] }),
        client.invalidateQueries({ queryKey: ['overview'] }),
        client.invalidateQueries({ queryKey: ['class'] }),
        client.invalidateQueries({ queryKey: ['classes'] }),
        client.invalidateQueries({ queryKey: ['attendance'] }),
      ])
    },
  })

  const uncertain =
    closeMutation.isError &&
    isUncertainWrite(closeMutation.error) &&
    uncertainSession !== null &&
    currentSession === uncertainSession

  const actionLocked = uncertain || closeMutation.isPending || manualRefreshing

  async function refreshStatus() {
    const refreshSession = getSession()
    setManualRefreshing(true)
    setReloadFailed(false)
    try {
      const [summaryRes, openRes, listRes, detailRes] = await Promise.all([
        summary.refetch(),
        openSessions.refetch(),
        sessions.refetch(),
        drawerSessionId ? sessionDetail.refetch() : Promise.resolve(null),
      ])
      const allSucceeded =
        summaryRes.isSuccess &&
        openRes.isSuccess &&
        listRes.isSuccess &&
        (!drawerSessionId || Boolean(detailRes?.isSuccess))
      if (allSucceeded && refreshSession !== null && getSession() === refreshSession) {
        closeMutation.reset()
        setUncertainSession(null)
        setConfirmTarget(null)
        setStatusMessage('Đã tải lại trạng thái điểm danh.')
      } else if (refreshSession !== null && getSession() === refreshSession) {
        setReloadFailed(true)
      }
    } finally {
      setManualRefreshing(false)
    }
  }

  function openConfirm(session: AdminAttendanceSessionItem) {
    if (uncertain) return
    closeMutation.reset()
    setReloadFailed(false)
    setStatusMessage('')
    setConfirmTarget(session)
  }

  function handleTabChange(nextTab: AttendanceTab) {
    setActiveTab(nextTab)
    const next = new URLSearchParams(searchParams)
    if (nextTab === 'alerts') next.set('tab', 'alerts')
    else next.delete('tab')
    setSearchParams(next, { replace: true })
  }

  function handleAlertSubTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const modes: AlertMode[] = ['classes', 'students']
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % modes.length
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + modes.length) % modes.length
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = modes.length - 1
    if (nextIndex === null) return

    event.preventDefault()
    setAlertMode(modes[nextIndex])
    alertTabRefs.current[nextIndex]?.focus()
  }

  function clearClassFilter() {
    const next = new URLSearchParams(searchParams)
    next.delete('classId')
    setSearchParams(next, { replace: true })
    setPage(0)
    setStudentAlertPage(0)
  }

  const summaryData = summary.data
  const liveItems = openSessions.data?.items ?? []
  const sessionRows = sessions.data?.items ?? []
  const classAlertRows = classAlerts.data?.items ?? []
  const studentAlertRows = studentAlerts.data?.items ?? []

  return (
    <QueryState
      loading={summary.isPending}
      error={summaryData ? null : summary.error}
      retry={() => void summary.refetch()}
      skeleton={<AttendancePageSkeleton />}
    >
      {summaryData && (
        <div className="page-stack">
          {statusMessage && (
            <p className="success-notice" role="status">
              {statusMessage}
            </p>
          )}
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

          {uncertain && !confirmTarget && drawerSessionId === null && (
            <div className="bento-card notice" role="alert">
              <p>
                {reloadFailed
                  ? 'Tải lại trạng thái chưa hoàn tất. Vui lòng thử lại trước khi đóng phiên.'
                  : 'Chưa xác nhận được kết quả đóng phiên. Hãy tải lại trạng thái trước khi thao tác tiếp.'}
              </p>
              <button
                type="button"
                className="button secondary"
                disabled={manualRefreshing}
                onClick={() => void refreshStatus()}
              >
                Tải lại trạng thái
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {classIdFilter && (
                <span className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-pill-bg)] px-3 py-1.5 text-xs font-bold text-[var(--accent-pill-fg)]">
                  Đang lọc theo lớp
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 underline"
                    onClick={clearClassFilter}
                  >
                    <X size={13} aria-hidden="true" />
                    Xóa lọc lớp
                  </button>
                </span>
              )}
            </div>
            <SemesterFilter
              semesters={summaryData.availableSemesters}
              value={semester}
              onChange={value => {
                setSemester(value)
                setPage(0)
                setClassAlertPage(0)
                setStudentAlertPage(0)
              }}
            />
          </div>

          <section className="grid grid-cols-1 md:grid-cols-3 gap-4" aria-label="Thống kê điểm danh QR">
            <article className="bento-card p-5 grid gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Phiên QR
                </span>
                <span className="bento-icon-box"><QrCode size={17} aria-hidden="true" /></span>
              </div>
              <div className="font-mono-num text-3xl font-extrabold text-[var(--text-primary)]">
                {number.format(summaryData.openSessionCount)}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                <span>Đang mở LIVE</span>
                <span>·</span>
                <span className="font-mono-num font-bold text-[var(--danger-text)]">
                  {number.format(summaryData.staleOpenSessionCount)} mở &gt; 2 giờ
                </span>
                <span>·</span>
                <span className="font-mono-num">{number.format(summaryData.closedSessionCount)} đã chốt</span>
              </div>
            </article>

            <article className="bento-card p-5 grid gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Chuyên cần phiên đã chốt
                </span>
                <span className="bento-icon-box"><CheckCircle2 size={17} aria-hidden="true" /></span>
              </div>
              <div className="font-mono-num text-3xl font-extrabold text-[var(--text-primary)]">
                {summaryData.overallAttendanceRate === null ? '—' : `${number.format(summaryData.overallAttendanceRate)}%`}
              </div>
              <div className="font-mono-num text-xs text-[var(--text-secondary)]">
                {number.format(summaryData.overallPresentCount)}/{number.format(summaryData.overallExpectedCount)} lượt có mặt hợp lệ
              </div>
            </article>

            <article className="bento-card p-5 grid gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                  Cảnh báo vắng &gt; 20%
                </span>
                <span
                  className="bento-icon-box"
                  style={
                    summaryData.lowAttendanceClassCount + summaryData.highAbsenceStudentCount > 0
                      ? { backgroundColor: 'var(--danger-soft)', color: 'var(--danger-text)' }
                      : undefined
                  }
                >
                  <AlertTriangle size={17} aria-hidden="true" />
                </span>
              </div>
              <div className="font-mono-num text-3xl font-extrabold text-[var(--text-primary)]">
                {number.format(summaryData.lowAttendanceClassCount)} lớp
              </div>
              <div className="font-mono-num text-xs text-[var(--text-secondary)]">
                {number.format(summaryData.highAbsenceStudentCount)} lượt sinh viên vượt ngưỡng vắng
              </div>
            </article>
          </section>

          {liveItems.length > 0 && (
            <section className="bento-card p-5 grid gap-4" aria-label="Phiên QR đang mở">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <h2>Phiên QR đang mở</h2>
                  <span className="status-badge locked">LIVE ({number.format(liveItems.length)})</span>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                  <Clock size={14} aria-hidden="true" />
                  Tự cập nhật mỗi 15 giây
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {liveItems.map(item => (
                  <article key={item.sessionId} className="bento-inset p-4 grid gap-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/classes/${item.classId}`}
                            className="font-mono-num rounded-md bg-[var(--accent-pill-bg)] px-2 py-0.5 text-xs font-extrabold text-[var(--accent-pill-fg)] hover:underline"
                          >
                            {item.classCode}
                          </Link>
                          <span className="status-badge locked">LIVE</span>
                          {item.stale && <span className="status-badge locked">Mở &gt; 2 giờ</span>}
                        </div>
                        <h3 className="mt-1.5 truncate text-sm font-extrabold text-[var(--text-primary)]">
                          {item.className}
                        </h3>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {item.lecturerName} · Mở lúc{' '}
                          <span className="font-mono-num">{formatDateTime(item.createdAt)}</span>
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-mono-num text-base font-extrabold text-[var(--text-primary)]">
                          {item.attendanceRate === null ? '—' : `${number.format(item.attendanceRate)}%`}
                        </div>
                        <div className="font-mono-num text-xs text-[var(--text-secondary)]">
                          {number.format(item.presentCount)}/{number.format(item.expectedCount)} SV
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        className="button secondary small"
                        onClick={() => setDrawerSessionId(item.sessionId)}
                      >
                        <Eye size={14} aria-hidden="true" />
                        Chi tiết
                      </button>
                      <button
                        type="button"
                        className="button danger small"
                        disabled={actionLocked}
                        onClick={() => openConfirm(item)}
                      >
                        <ShieldOff size={14} aria-hidden="true" />
                        Đóng phiên
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          <Tabs
            ariaLabel="Danh mục điểm danh QR"
            active={activeTab}
            onChange={handleTabChange}
            tabs={[
              { id: 'sessions', label: 'Phiên điểm danh', badge: number.format(sessions.data?.totalElements ?? 0) },
              {
                id: 'alerts',
                label: 'Cảnh báo vắng > 20%',
                badge: number.format(summaryData.lowAttendanceClassCount + summaryData.highAbsenceStudentCount),
              },
            ]}
          >
            {activeTab === 'sessions' ? (
              <section className="bento-card overflow-hidden" aria-label="Danh sách phiên điểm danh QR">
                <form
                  className="filters"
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

                  <label className="field">
                    Trạng thái
                    <select
                      value={statusFilter}
                      onChange={event => {
                        setStatusFilter(event.target.value as SessionStatus | '')
                        setPage(0)
                      }}
                    >
                      <option value="">Tất cả trạng thái</option>
                      <option value="OPEN">Đang mở (LIVE)</option>
                      <option value="CLOSED">Đã chốt</option>
                    </select>
                  </label>

                  <button type="submit" className="button primary">
                    Tìm kiếm
                  </button>
                  <div className="pt-5 ml-auto">
                    <button
                      type="button"
                      className="button secondary"
                      disabled={exporting}
                      onClick={() =>
                        void runExport({
                          url: '/admin/exports/attendance-sessions',
                          params: {
                            q,
                            semester,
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
                  </div>
                </form>

                <QueryState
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
                            <th>Lớp học</th>
                            <th>Giảng viên</th>
                            <th>Thời gian</th>
                            <th>Tỷ lệ</th>
                            <th>Trạng thái</th>
                            <th>Thao tác</th>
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
                              <td className="font-mono-num text-xs">
                                <div>Mở: {formatDateTime(item.createdAt)}</div>
                                <div className="text-[var(--text-secondary)]">Đóng: {formatDateTime(item.closedAt)}</div>
                              </td>
                              <td className="font-mono-num">
                                <div className="font-bold">
                                  {item.attendanceRate === null ? '—' : `${number.format(item.attendanceRate)}%`}
                                </div>
                                <div className="text-xs text-[var(--text-secondary)]">
                                  {number.format(item.presentCount)}/{number.format(item.expectedCount)}
                                </div>
                              </td>
                              <td>
                                <div className="flex flex-wrap gap-1.5">
                                  <span className={item.status === 'OPEN' ? 'status-badge locked' : 'status-badge active'}>
                                    {item.status === 'OPEN' ? 'LIVE' : 'Đã chốt'}
                                  </span>
                                  {item.stale && <span className="status-badge locked">Mở &gt; 2 giờ</span>}
                                </div>
                              </td>
                              <td>
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    className="button secondary small"
                                    onClick={() => setDrawerSessionId(item.sessionId)}
                                  >
                                    <Eye size={14} aria-hidden="true" />
                                    Chi tiết
                                  </button>
                                  {item.status === 'OPEN' && (
                                    <button
                                      type="button"
                                      className="button danger small"
                                      disabled={actionLocked}
                                      onClick={() => openConfirm(item)}
                                    >
                                      Đóng phiên
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {sessions.data && <Pagination data={sessions.data} onPage={setPage} />}
                </QueryState>
              </section>
            ) : (
              <section className="bento-card overflow-hidden" aria-label="Danh sách cảnh báo vắng quá 20 phần trăm">
                <div className="section-heading">
                  <div>
                    <h2>Cảnh báo vắng vượt 20%</h2>
                    <p>Đánh giá theo tỷ lệ gốc trước khi làm tròn 1 chữ số thập phân.</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1"
                      role="tablist"
                      aria-label="Phân cấp cảnh báo vắng"
                    >
                      {(
                        [
                          { id: 'classes', label: `Theo lớp (${number.format(summaryData.lowAttendanceClassCount)})` },
                          { id: 'students', label: `Theo sinh viên (${number.format(summaryData.highAbsenceStudentCount)})` },
                        ] as const
                      ).map((subTab, index) => {
                        const selected = alertMode === subTab.id
                        return (
                          <button
                            key={subTab.id}
                            ref={el => { alertTabRefs.current[index] = el }}
                            id={`${alertSubTabsId}-subtab-${subTab.id}`}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            aria-controls={`${alertSubTabsId}-subpanel-${subTab.id}`}
                            tabIndex={selected ? 0 : -1}
                            onClick={() => setAlertMode(subTab.id)}
                            onKeyDown={event => handleAlertSubTabKeyDown(event, index)}
                            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                              selected
                                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                                : 'text-[var(--text-secondary)]'
                            }`}
                          >
                            {subTab.label}
                          </button>
                        )
                      })}
                    </div>
                    <button
                      type="button"
                      className="button secondary small"
                      disabled={exporting}
                      onClick={() =>
                        void runExport(
                          alertMode === 'classes'
                            ? {
                                url: '/admin/exports/attendance-alerts-classes',
                                params: { semester },
                                fallbackFileName: 'uniclass-attendance-alerts-classes.csv',
                              }
                            : {
                                url: '/admin/exports/attendance-alerts-students',
                                params: {
                                  q: studentQuery,
                                  semester,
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
                  </div>
                </div>

                <div
                  role="tabpanel"
                  id={`${alertSubTabsId}-subpanel-${alertMode}`}
                  aria-labelledby={`${alertSubTabsId}-subtab-${alertMode}`}
                  tabIndex={0}
                >
                  {alertMode === 'classes' ? (
                    <QueryState
                      loading={classAlerts.isPending}
                      error={classAlerts.data ? null : classAlerts.error}
                      retry={() => void classAlerts.refetch()}
                      skeleton={<TableSkeleton rows={5} cols={5} />}
                    >
                      {classAlertRows.length === 0 ? (
                        <p className="notice">Không có lớp đang hoạt động nào vắng vượt ngưỡng 20%.</p>
                      ) : (
                        <div className="table-scroll">
                          <table>
                            <thead>
                              <tr>
                                <th>Lớp học</th>
                                <th>Giảng viên</th>
                                <th>Phiên đã chốt</th>
                                <th>Tỷ lệ vắng</th>
                                <th>Thao tác</th>
                              </tr>
                            </thead>
                            <tbody>
                              {classAlertRows.map(item => {
                                const absent = Math.max(0, item.expectedCount - item.presentCount)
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
                                    <td className="font-mono-num">{number.format(item.closedSessionCount)} phiên</td>
                                    <td>
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="status-badge locked font-mono-num">
                                          Vắng &gt; 20% · {item.absenceRate === null ? '—' : `${number.format(item.absenceRate)}%`}
                                        </span>
                                        <span className="font-mono-num text-xs text-[var(--text-secondary)]">
                                          ({number.format(absent)}/{number.format(item.expectedCount)})
                                        </span>
                                      </div>
                                    </td>
                                    <td>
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
                    <>
                      <form
                        className="filters"
                        onSubmit={event => {
                          event.preventDefault()
                          setStudentQuery(studentDraft.trim())
                          setStudentAlertPage(0)
                        }}
                      >
                        <label className="field search-field">
                          Tìm sinh viên cảnh báo
                          <input
                            value={studentDraft}
                            onChange={event => setStudentDraft(event.target.value)}
                            placeholder="Tên, email, MSSV hoặc mã lớp"
                          />
                        </label>
                        <button type="submit" className="button primary">
                          Tìm kiếm
                        </button>
                      </form>

                      <QueryState
                        loading={studentAlerts.isPending}
                        error={studentAlerts.data ? null : studentAlerts.error}
                        retry={() => void studentAlerts.refetch()}
                        skeleton={<TableSkeleton rows={5} cols={5} />}
                      >
                        {studentAlertRows.length === 0 ? (
                          <p className="notice">Không có sinh viên nào vắng vượt ngưỡng 20%.</p>
                        ) : (
                          <div className="table-scroll">
                            <table>
                              <thead>
                                <tr>
                                  <th>Sinh viên</th>
                                  <th>MSSV</th>
                                  <th>Lớp học</th>
                                  <th>Có mặt</th>
                                  <th>Tỷ lệ vắng</th>
                                </tr>
                              </thead>
                              <tbody>
                                {studentAlertRows.map(item => (
                                  <tr key={`${item.studentId}-${item.classId}`}>
                                    <td>
                                      <div className="font-bold">{item.fullName}</div>
                                      <div className="font-mono-num text-xs text-[var(--text-secondary)]">{item.email}</div>
                                    </td>
                                    <td className="font-mono-num">{item.studentCode || '—'}</td>
                                    <td>
                                      <Link
                                        to={`/classes/${item.classId}`}
                                        className="font-mono-num font-extrabold hover:underline"
                                      >
                                        {item.classCode}
                                      </Link>
                                      <div className="text-xs text-[var(--text-secondary)]">{item.className}</div>
                                    </td>
                                    <td className="font-mono-num">
                                      {number.format(item.presentCount)}/{number.format(item.eligibleSessionCount)}
                                    </td>
                                    <td>
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="status-badge locked font-mono-num">
                                          Vắng &gt; 20% · {item.absenceRate === null ? '—' : `${number.format(item.absenceRate)}%`}
                                        </span>
                                        <span className="font-mono-num text-xs text-[var(--text-secondary)]">
                                          ({number.format(item.absentCount)}/{number.format(item.eligibleSessionCount)})
                                        </span>
                                      </div>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                        {studentAlerts.data && <Pagination data={studentAlerts.data} onPage={setStudentAlertPage} />}
                      </QueryState>
                    </>
                  )}
                </div>
              </section>
            )}
          </Tabs>

          {drawerSessionId && (
            <AttendanceSessionDrawer
              sessionId={drawerSessionId}
              detail={sessionDetail.data}
              loading={sessionDetail.isPending}
              error={sessionDetail.data ? null : sessionDetail.error}
              onRetry={() => void sessionDetail.refetch()}
              onClose={() => setDrawerSessionId(null)}
              onRequestCloseSession={openConfirm}
              actionDisabled={actionLocked}
              disableDismiss={confirmTarget !== null || closeMutation.isPending}
              uncertain={uncertain}
              refreshing={manualRefreshing}
              onRefreshStatus={() => void refreshStatus()}
            />
          )}

          {confirmTarget && (
            <ConfirmAction
              title="Đóng phiên điểm danh"
              confirmLabel="Xác nhận đóng phiên"
              error={closeMutation.isError ? errorMessage(closeMutation.error) : ''}
              uncertain={uncertain}
              pending={closeMutation.isPending || manualRefreshing}
              onDismiss={() => setConfirmTarget(null)}
              onConfirm={() =>
                closeMutation.mutate({
                  session: confirmTarget,
                  sentSession: getSession(),
                })
              }
              onRefresh={() => void refreshStatus()}
            >
              Đóng cưỡng bức phiên điểm danh đang mở của lớp{' '}
              <strong>
                {confirmTarget.classCode} — {confirmTarget.className}
              </strong>
              ? Sinh viên sẽ không thể quét mã QR sau khi phiên đóng.
            </ConfirmAction>
          )}
        </div>
      )}
    </QueryState>
  )
}
