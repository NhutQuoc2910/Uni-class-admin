import { useQuery } from '@tanstack/react-query'
import {
  BookOpen,
  ClipboardList,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  Megaphone,
  Search,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AssignmentDetailDrawer } from '../components/academics/AssignmentDetailDrawer'
import { Pagination } from '../components/common/Pagination'
import { QueryState } from '../components/common/QueryState'
import { SemesterFilter } from '../components/common/SemesterFilter'
import { AcademicsPageSkeleton, TableSkeleton } from '../components/common/Skeleton'
import { Tabs } from '../components/common/Tabs'
import {
  getAcademicsSummary,
  getAssignmentDetail,
  listAssignments,
  listMaterials,
  type AdminMaterialItem,
  type AssignmentStatus,
  type MaterialCategory,
} from '../services/academicsService'
import { useCsvExport } from '../hooks/useCsvExport'

const number = new Intl.NumberFormat('vi-VN')

type AcademicsTab = 'assignments' | 'materials'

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

function MaterialAnnouncementDrawer({
  item,
  onClose,
}: {
  item: AdminMaterialItem
  onClose: () => void
}) {
  const asideRef = useRef<HTMLElement>(null)
  const closeBtnRef = useRef<HTMLButtonElement>(null)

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

  return (
    <div className="drawer-backdrop" role="presentation" onClick={onClose}>
      <aside
        ref={asideRef}
        className="drawer-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Nội dung thông báo"
        onClick={event => event.stopPropagation()}
      >
        <div className="drawer-head">
          <div>
            <h2>{item.title}</h2>
            <p className="text-sm text-[var(--text-secondary)] mt-0.5">
              <span className="font-mono-num">{item.classCode}</span> — {item.className} · {formatDateTime(item.createdAt)}
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="button secondary small"
            aria-label="Đóng nội dung thông báo"
            onClick={onClose}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="grid gap-3">
          <div>
            <span className={`status-badge ${item.category === 'URGENT_ANNOUNCEMENT' ? 'locked' : 'neutral'}`}>
              {item.category === 'URGENT_ANNOUNCEMENT' ? 'Thông báo khẩn' : 'Thông báo lớp học'}
            </span>
          </div>
          <div className="bento-inset p-4">
            <p className="text-sm whitespace-pre-wrap break-words text-[var(--text-primary)]">
              {item.announcementContent || 'Không có nội dung chi tiết.'}
            </p>
          </div>
        </div>
      </aside>
    </div>
  )
}

export function AcademicsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab: AcademicsTab = searchParams.get('tab') === 'materials' ? 'materials' : 'assignments'
  const classIdFilter = searchParams.get('classId') ?? ''
  const semester = searchParams.get('semester') ?? ''

  const [assignDraft, setAssignDraft] = useState('')
  const [assignQuery, setAssignQuery] = useState('')
  const [assignStatus, setAssignStatus] = useState<AssignmentStatus | ''>('')
  const [hasUngraded, setHasUngraded] = useState(false)
  const [assignPage, setAssignPage] = useState(0)

  const [materialDraft, setMaterialDraft] = useState('')
  const [materialQuery, setMaterialQuery] = useState('')
  const [materialCategory, setMaterialCategory] = useState<MaterialCategory | ''>('')
  const [materialPage, setMaterialPage] = useState(0)

  const [drawerAssignmentId, setDrawerAssignmentId] = useState<string | null>(null)
  const [announcementDrawerItem, setAnnouncementDrawerItem] = useState<AdminMaterialItem | null>(null)
  const { exportingKey, exportError, exportNotice, clearExportFeedback, runExport } = useCsvExport<'assignments' | 'materials'>()

  const summary = useQuery({
    queryKey: ['academics-summary', semester, classIdFilter],
    queryFn: ({ signal }) => getAcademicsSummary({ semester, classId: classIdFilter || undefined }, signal),
  })

  const assignments = useQuery({
    queryKey: ['academics-assignments', assignQuery, semester, classIdFilter, assignStatus, hasUngraded, assignPage],
    queryFn: ({ signal }) =>
      listAssignments(
        {
          q: assignQuery,
          semester,
          classId: classIdFilter || undefined,
          status: assignStatus,
          hasUngraded: hasUngraded ? true : undefined,
          page: assignPage,
        },
        signal,
      ),
    enabled: activeTab === 'assignments',
  })

  const assignmentDetail = useQuery({
    queryKey: ['academics-assignment', drawerAssignmentId],
    queryFn: ({ signal }) => getAssignmentDetail(drawerAssignmentId!, signal),
    enabled: drawerAssignmentId !== null,
  })

  const materials = useQuery({
    queryKey: ['academics-materials', materialQuery, semester, classIdFilter, materialCategory, materialPage],
    queryFn: ({ signal }) =>
      listMaterials(
        {
          q: materialQuery,
          semester,
          classId: classIdFilter || undefined,
          category: materialCategory,
          page: materialPage,
        },
        signal,
      ),
    enabled: activeTab === 'materials',
  })

  const availableSemesters =
    assignments.data?.availableSemesters ?? materials.data?.availableSemesters ?? []

  function updateSearchParam(mutator: (next: URLSearchParams) => void) {
    const next = new URLSearchParams(searchParams)
    mutator(next)
    setSearchParams(next, { replace: true })
  }

  function handleTabChange(nextTab: AcademicsTab) {
    clearExportFeedback()
    updateSearchParam(next => {
      if (nextTab === 'assignments') {
        next.delete('tab')
      } else {
        next.set('tab', nextTab)
      }
    })
  }

  function handleSemesterChange(nextSemester: string) {
    setAssignPage(0)
    setMaterialPage(0)
    updateSearchParam(next => {
      if (nextSemester) {
        next.set('semester', nextSemester)
      } else {
        next.delete('semester')
      }
    })
  }

  function clearClassFilter() {
    setAssignPage(0)
    setMaterialPage(0)
    updateSearchParam(next => {
      next.delete('classId')
    })
  }

  function handleExport(kind: 'assignments' | 'materials') {
    if (kind === 'assignments') {
      return runExport(
        {
          url: '/admin/exports/assignments',
          params: {
            q: assignQuery,
            semester,
            classId: classIdFilter || undefined,
            status: assignStatus || undefined,
            hasUngraded: hasUngraded ? true : undefined,
          },
          fallbackFileName: 'uniclass-assignments.csv',
        },
        'assignments',
      )
    }
    return runExport(
      {
        url: '/admin/exports/materials',
        params: {
          q: materialQuery,
          semester,
          classId: classIdFilter || undefined,
          category: materialCategory || undefined,
        },
        fallbackFileName: 'uniclass-materials.csv',
      },
      'materials',
    )
  }

  return (
    <div className="page-stack">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {classIdFilter && (
            <div className="bento-card px-3.5 py-2 flex items-center gap-2 text-sm">
              <span>Đang lọc theo một lớp học phần</span>
              <button type="button" className="button secondary small" onClick={clearClassFilter}>
                Bỏ lọc lớp
              </button>
            </div>
          )}
        </div>
        <SemesterFilter semesters={availableSemesters} value={semester} onChange={handleSemesterChange} />
      </div>

      {exportError && (
        <div className="bento-card error-notice" role="alert">
          {exportError}
        </div>
      )}
      {exportNotice && (
        <p className="success-notice" role="status">
          {exportNotice}
        </p>
      )}

      <QueryState
        loading={summary.isPending}
        error={summary.error}
        retry={() => void summary.refetch()}
        skeleton={<AcademicsPageSkeleton />}
      >
        {summary.data && (
          <>
            <section className="grid grid-cols-1 md:grid-cols-3 gap-4" aria-label="Tóm tắt học liệu và bài tập">
              <article className="bento-card p-5 grid gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[var(--text-secondary)]">Bài tập &amp; Tiến độ nộp</span>
                  <span className="bento-icon-box"><ClipboardList size={18} aria-hidden="true" /></span>
                </div>
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono-num text-3xl font-extrabold text-[var(--text-primary)]">
                    {summary.data.submissionRate === null ? '—' : `${number.format(summary.data.submissionRate)}%`}
                  </span>
                  <span className="text-sm text-[var(--text-secondary)] font-mono-num">
                    {number.format(summary.data.enrolledSubmittedCount)}/{number.format(summary.data.expectedSubmissionCount)} lượt nộp
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] font-mono-num">
                  {number.format(summary.data.assignmentCount)} bài tập · {number.format(summary.data.openAssignmentCount)} còn hạn ·{' '}
                  {number.format(summary.data.overdueAssignmentCount)} quá hạn
                </p>
              </article>

              <article className="bento-card p-5 grid gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[var(--text-secondary)]">Chấm điểm &amp; Tồn đọng</span>
                  <span className="bento-icon-box"><FileCheck2 size={18} aria-hidden="true" /></span>
                </div>
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono-num text-3xl font-extrabold text-[var(--text-primary)]">
                    {summary.data.gradingRate === null ? '—' : `${number.format(summary.data.gradingRate)}%`}
                  </span>
                  <span className="text-sm text-[var(--text-secondary)] font-mono-num">
                    {number.format(summary.data.gradedFileSubmissionCount)}/{number.format(summary.data.actualSubmissionCount)} bài đã chấm
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] font-mono-num">
                  {number.format(summary.data.ungradedSubmissionCount)} chờ chấm ·{' '}
                  {number.format(summary.data.directGradedCount)} chấm trực tiếp
                </p>
              </article>

              <article className="bento-card p-5 grid gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[var(--text-secondary)]">Học liệu &amp; Thông báo</span>
                  <span className="bento-icon-box"><BookOpen size={18} aria-hidden="true" /></span>
                </div>
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono-num text-3xl font-extrabold text-[var(--text-primary)]">
                    {number.format(summary.data.materialCount)}
                  </span>
                  <span className="text-sm text-[var(--text-secondary)]">mục đã đăng</span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] font-mono-num">
                  {number.format(summary.data.fileMaterialCount)} tệp học liệu ·{' '}
                  {number.format(summary.data.announcementCount)} thông báo ({number.format(summary.data.urgentAnnouncementCount)} khẩn)
                </p>
              </article>
            </section>

            <Tabs
              ariaLabel="Danh mục học liệu và bài tập"
              active={activeTab}
              onChange={handleTabChange}
              tabs={[
                { id: 'assignments', label: 'Bài tập', badge: summary.data.assignmentCount },
                { id: 'materials', label: 'Học liệu & Thông báo', badge: summary.data.materialCount },
              ]}
            >
              {activeTab === 'assignments' && (
                <section className="bento-card overflow-hidden" aria-label="Danh sách bài tập">
                  <form
                    className="filters"
                    onSubmit={event => {
                      event.preventDefault()
                      setAssignQuery(assignDraft.trim())
                      setAssignPage(0)
                    }}
                  >
                    <label className="field search-field">
                      Tìm bài tập
                      <input
                        value={assignDraft}
                        onChange={event => setAssignDraft(event.target.value)}
                        placeholder="Tiêu đề bài tập, mã lớp hoặc giảng viên"
                      />
                    </label>
                    <button type="submit" className="button secondary">
                      <Search size={16} aria-hidden="true" /> Tìm kiếm
                    </button>
                    <label className="field">
                      Hạn nộp
                      <select
                        value={assignStatus}
                        onChange={event => {
                          setAssignStatus(event.target.value as AssignmentStatus | '')
                          setAssignPage(0)
                        }}
                      >
                        <option value="">Tất cả trạng thái</option>
                        <option value="OPEN">Còn hạn</option>
                        <option value="OVERDUE">Quá hạn</option>
                      </select>
                    </label>
                    <label className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)] pt-5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hasUngraded}
                        onChange={event => {
                          setHasUngraded(event.target.checked)
                          setAssignPage(0)
                        }}
                      />
                      <span>Chỉ hiện bài có bài chờ chấm</span>
                    </label>
                    <div className="pt-5 ml-auto">
                      <button
                        type="button"
                        className="button secondary"
                        disabled={exportingKey !== null}
                        onClick={() => void handleExport('assignments')}
                      >
                        <Download size={16} aria-hidden="true" />
                        {exportingKey === 'assignments' ? 'Đang xuất...' : 'Xuất CSV'}
                      </button>
                    </div>
                  </form>

                  <QueryState
                    loading={assignments.isPending}
                    error={assignments.error}
                    retry={() => void assignments.refetch()}
                    skeleton={<TableSkeleton rows={6} cols={6} />}
                  >
                    {assignments.data?.items.length ? (
                      <>
                        <div className="table-scroll">
                          <table>
                            <thead>
                              <tr>
                                <th scope="col">Lớp học</th>
                                <th scope="col">Bài tập</th>
                                <th scope="col">Hạn nộp</th>
                                <th scope="col">Nộp bài</th>
                                <th scope="col">Chấm điểm</th>
                                <th scope="col">Thao tác</th>
                              </tr>
                            </thead>
                            <tbody>
                              {assignments.data.items.map(item => (
                                <tr key={item.id}>
                                  <td>
                                    <Link to={`/classes/${item.classId}`} className="grid">
                                      <b className="font-mono-num">{item.classCode}</b>
                                      <small>{item.className}</small>
                                    </Link>
                                  </td>
                                  <th scope="row">
                                    <b>{item.title}</b>
                                    <small>{item.lecturerName || '—'}</small>
                                  </th>
                                  <td>
                                    <div className="font-mono-num">{formatDateTime(item.deadline)}</div>
                                    <span className={`status-badge ${item.status === 'OPEN' ? 'active' : 'neutral'}`}>
                                      {item.status === 'OPEN' ? 'Còn hạn' : 'Quá hạn'}
                                    </span>
                                  </td>
                                  <td className="font-mono-num">
                                    <div>
                                      <b>{number.format(item.enrolledSubmittedCount)}/{number.format(item.expectedCount)}</b>{' '}
                                      ({item.submissionRate === null ? '—' : `${number.format(item.submissionRate)}%`})
                                    </div>
                                    <small className="text-[var(--text-secondary)]">
                                      {number.format(item.onTimeSubmittedCount)} đúng hạn · {number.format(item.lateSubmittedCount)} trễ
                                    </small>
                                  </td>
                                  <td className="font-mono-num">
                                    <div>
                                      <b>{item.gradingRate === null ? '—' : `${number.format(item.gradingRate)}%`}</b>
                                      {item.averageScore !== null ? ` · TB ${number.format(item.averageScore)}` : ''}
                                    </div>
                                    <small className="text-[var(--text-secondary)]">
                                      {number.format(item.ungradedSubmissionCount)} chờ chấm
                                    </small>
                                  </td>
                                  <td>
                                    <button
                                      type="button"
                                      className="button secondary small"
                                      onClick={() => setDrawerAssignmentId(item.id)}
                                    >
                                      <Eye size={14} aria-hidden="true" /> Xem chi tiết
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <Pagination data={assignments.data} onPage={setAssignPage} />
                      </>
                    ) : (
                      <p className="notice">Không có bài tập nào khớp bộ lọc hiện tại.</p>
                    )}
                  </QueryState>
                </section>
              )}

              {activeTab === 'materials' && (
                <section className="bento-card overflow-hidden" aria-label="Danh sách học liệu và thông báo">
                  <form
                    className="filters"
                    onSubmit={event => {
                      event.preventDefault()
                      setMaterialQuery(materialDraft.trim())
                      setMaterialPage(0)
                    }}
                  >
                    <label className="field search-field">
                      Tìm học liệu hoặc thông báo
                      <input
                        value={materialDraft}
                        onChange={event => setMaterialDraft(event.target.value)}
                        placeholder="Tiêu đề, mã lớp hoặc giảng viên"
                      />
                    </label>
                    <button type="submit" className="button secondary">
                      <Search size={16} aria-hidden="true" /> Tìm kiếm
                    </button>
                    <label className="field">
                      Phân loại
                      <select
                        value={materialCategory}
                        onChange={event => {
                          setMaterialCategory(event.target.value as MaterialCategory | '')
                          setMaterialPage(0)
                        }}
                      >
                        <option value="">Tất cả</option>
                        <option value="FILE">Tệp học liệu</option>
                        <option value="ANNOUNCEMENT">Thông báo thường</option>
                        <option value="URGENT_ANNOUNCEMENT">Thông báo khẩn</option>
                      </select>
                    </label>
                    <div className="pt-5 ml-auto">
                      <button
                        type="button"
                        className="button secondary"
                        disabled={exportingKey !== null}
                        onClick={() => void handleExport('materials')}
                      >
                        <Download size={16} aria-hidden="true" />
                        {exportingKey === 'materials' ? 'Đang xuất...' : 'Xuất CSV'}
                      </button>
                    </div>
                  </form>

                  <QueryState
                    loading={materials.isPending}
                    error={materials.error}
                    retry={() => void materials.refetch()}
                    skeleton={<TableSkeleton rows={6} cols={5} />}
                  >
                    {materials.data?.items.length ? (
                      <>
                        <div className="table-scroll">
                          <table>
                            <thead>
                              <tr>
                                <th scope="col">Lớp học</th>
                                <th scope="col">Tiêu đề</th>
                                <th scope="col">Phân loại</th>
                                <th scope="col">Định dạng</th>
                                <th scope="col">Ngày đăng</th>
                                <th scope="col">Nội dung / Tệp</th>
                              </tr>
                            </thead>
                            <tbody>
                              {materials.data.items.map(item => {
                                const host = extractHost(item.downloadUrl)
                                return (
                                  <tr key={item.id}>
                                    <td>
                                      <Link to={`/classes/${item.classId}`} className="grid">
                                        <b className="font-mono-num">{item.classCode}</b>
                                        <small>{item.className}</small>
                                      </Link>
                                    </td>
                                    <th scope="row">
                                      <b>{item.title}</b>
                                      <small>{item.lecturerName || '—'}</small>
                                    </th>
                                    <td>
                                      <span
                                        className={`status-badge ${
                                          item.category === 'URGENT_ANNOUNCEMENT'
                                            ? 'locked'
                                            : item.category === 'ANNOUNCEMENT'
                                              ? 'neutral'
                                              : 'active'
                                        }`}
                                      >
                                        {item.category === 'URGENT_ANNOUNCEMENT'
                                          ? 'Thông báo khẩn'
                                          : item.category === 'ANNOUNCEMENT'
                                            ? 'Thông báo'
                                            : 'Tệp'}
                                      </span>
                                    </td>
                                    <td className="font-mono-num">
                                      {item.category === 'FILE' ? item.fileType : 'Thông báo'}
                                    </td>
                                    <td className="font-mono-num">{formatDateTime(item.createdAt)}</td>
                                    <td>
                                      {item.category === 'FILE' ? (
                                        item.downloadUrl ? (
                                          <div className="flex flex-wrap items-center gap-1.5">
                                            <a
                                              href={item.downloadUrl}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="button secondary small inline-flex items-center gap-1.5"
                                            >
                                              <ExternalLink size={14} aria-hidden="true" />
                                              Mở tệp
                                            </a>
                                            {item.externalLink && (
                                              <span className="status-badge neutral">
                                                Liên kết ngoài{host ? ` (${host})` : ''}
                                              </span>
                                            )}
                                          </div>
                                        ) : (
                                          <span className="text-xs font-semibold text-[var(--text-secondary)]">
                                            Liên kết không hợp lệ
                                          </span>
                                        )
                                      ) : (
                                        <button
                                          type="button"
                                          className="button secondary small inline-flex items-center gap-1.5"
                                          onClick={() => setAnnouncementDrawerItem(item)}
                                        >
                                          <Megaphone size={14} aria-hidden="true" />
                                          Xem nội dung
                                        </button>
                                      )}
                                    </td>
                                  </tr>
                                )
                              })}
                            </tbody>
                          </table>
                        </div>
                        <Pagination data={materials.data} onPage={setMaterialPage} />
                      </>
                    ) : (
                      <p className="notice">Không có học liệu hay thông báo nào khớp bộ lọc hiện tại.</p>
                    )}
                  </QueryState>
                </section>
              )}
            </Tabs>
          </>
        )}
      </QueryState>

      {drawerAssignmentId && (
        <AssignmentDetailDrawer
          assignmentId={drawerAssignmentId}
          detail={assignmentDetail.data}
          loading={assignmentDetail.isPending}
          error={assignmentDetail.error}
          onRetry={() => void assignmentDetail.refetch()}
          onClose={() => setDrawerAssignmentId(null)}
        />
      )}

      {announcementDrawerItem && (
        <MaterialAnnouncementDrawer
          item={announcementDrawerItem}
          onClose={() => setAnnouncementDrawerItem(null)}
        />
      )}
    </div>
  )
}
