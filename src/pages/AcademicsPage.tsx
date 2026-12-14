import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Download,
  Eye,
  Megaphone,
  Search,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AcademicFileAction } from '../components/academics/AcademicFileAction'
import { AssignmentDetailDrawer } from '../components/academics/AssignmentDetailDrawer'
import { DeleteConfirmation } from '../components/common/DeleteConfirmation'
import { refreshClassData } from '../components/classes/refreshClassData'
import { CustomSelect } from '../components/common/CustomSelect'
import { ActiveClassFilter, ListSummary } from '../components/common/ListFilters'
import { Pagination } from '../components/common/Pagination'
import { QueryState } from '../components/common/QueryState'
import { SemesterFilter } from '../components/common/SemesterFilter'
import { TableSkeleton } from '../components/common/Skeleton'
import { readAdminView } from '../components/layout/adminNavigation'
import {
  deleteAssignment,
  deleteMaterial,
  getAcademicsSummary,
  getAssignmentDetail,
  getMaterialDetail,
  listAssignments,
  listMaterials,
  type AdminMaterialItem,
  type AssignmentStatus,
  type MaterialCategory,
} from '../services/academicsService'
import { useDetailParam } from '../hooks/useDetailParam'
import { useCsvExport } from '../hooks/useCsvExport'
import { useSemesterFilter, useSemesterPage } from '../hooks/useSemesterFilter'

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

function MaterialDetailDrawer({
  item, loading, error, onRetry, onClose, onDelete,
}: {
  item?: AdminMaterialItem
  loading: boolean
  error: unknown
  onRetry: () => void
  onClose: () => void
  onDelete: () => void
}) {
  const isFile = item?.category === 'FILE'
  const label = item && !isFile ? 'Nội dung thông báo' : 'Chi tiết học liệu'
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
        aria-label={label}
        onClick={event => event.stopPropagation()}
      >
        <div className="drawer-head">
          <div>
            <h2>{item?.title ?? label}</h2>
            {item && <p className="text-sm text-[var(--text-secondary)] mt-0.5">
              <span className="font-mono-num">{item.classCode}</span> — {item.className} · {item.semester} · {formatDateTime(item.createdAt)}
            </p>}
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="button secondary small"
            aria-label={isFile ? 'Đóng chi tiết học liệu' : 'Đóng nội dung thông báo'}
            onClick={onClose}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <QueryState loading={loading} error={error} retry={onRetry}>
          {item && (isFile ? (
            item.downloadUrl
              ? <AcademicFileAction path={item.downloadUrl} label="tệp" className="button secondary small" showIcon />
              : <p className="notice">Liên kết không hợp lệ</p>
          ) : (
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
            </div>))}
        </QueryState>
        {item && <button type="button" className="button danger small mt-3" onClick={onDelete}>
          {isFile ? 'Xóa học liệu' : 'Xóa thông báo'}
        </button>}
      </aside>
    </div>
  )
}

export function AcademicsPage() {
  const client = useQueryClient()
  const [deletion, setDeletion] = useState<{ kind: 'assignment' | 'material'; id: string;
    classId: string; title: string; label: string } | null>(null)
  const [deletionNotice, setDeletionNotice] = useState('')
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = readAdminView(searchParams, 'assignments', 'materials')
  const classIdFilter = searchParams.get('classId') ?? ''
  const { semesterId, ready, pageScope, filterProps } = useSemesterFilter()

  const [assignDraft, setAssignDraft] = useState('')
  const [assignQuery, setAssignQuery] = useState('')
  const [assignStatus, setAssignStatus] = useState<AssignmentStatus | ''>('')
  const [hasUngraded, setHasUngraded] = useState(false)
  const [assignPage, setAssignPage] = useSemesterPage(pageScope)

  const [materialDraft, setMaterialDraft] = useState('')
  const [materialQuery, setMaterialQuery] = useState('')
  const [materialCategory, setMaterialCategory] = useState<MaterialCategory | ''>('')
  const [materialPage, setMaterialPage] = useSemesterPage(pageScope)

  const [drawerAssignmentId, setDrawerAssignmentId] = useDetailParam('assignmentId', activeTab === 'assignments')
  const [materialId, setMaterialId] = useDetailParam('materialId', activeTab === 'materials')
  const materialDetail = useQuery({
    queryKey: ['academics-material', materialId],
    queryFn: ({ signal }) => getMaterialDetail(materialId!, signal),
    enabled: Boolean(materialId),
  })
  const { exportingKey, exportError, exportNotice, clearExportFeedback, runExport } = useCsvExport<'assignments' | 'materials'>()

  useEffect(() => clearExportFeedback(), [activeTab, semesterId, clearExportFeedback])

  const summary = useQuery({
    queryKey: ['academics-summary', semesterId, classIdFilter],
    queryFn: ({ signal }) => getAcademicsSummary({ semesterId, classId: classIdFilter || undefined }, signal),
    enabled: ready,
  })

  const assignments = useQuery({
    queryKey: ['academics-assignments', assignQuery, semesterId, classIdFilter, assignStatus, hasUngraded, assignPage],
    queryFn: ({ signal }) =>
      listAssignments(
        {
          q: assignQuery,
          semesterId,
          classId: classIdFilter || undefined,
          status: assignStatus,
          hasUngraded: hasUngraded ? true : undefined,
          page: assignPage,
        },
        signal,
      ),
    enabled: ready && activeTab === 'assignments',
  })

  const assignmentDetail = useQuery({
    queryKey: ['academics-assignment', drawerAssignmentId],
    queryFn: ({ signal }) => getAssignmentDetail(drawerAssignmentId!, signal),
    enabled: drawerAssignmentId !== null,
  })

  const materials = useQuery({
    queryKey: ['academics-materials', materialQuery, semesterId, classIdFilter, materialCategory, materialPage],
    queryFn: ({ signal }) =>
      listMaterials(
        {
          q: materialQuery,
          semesterId,
          classId: classIdFilter || undefined,
          category: materialCategory,
          page: materialPage,
        },
        signal,
      ),
    enabled: ready && activeTab === 'materials',
  })

  function updateSearchParam(mutator: (next: URLSearchParams) => void) {
    const next = new URLSearchParams(searchParams)
    mutator(next)
    setSearchParams(next, { replace: true })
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
            semesterId,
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
          semesterId,
          classId: classIdFilter || undefined,
          category: materialCategory || undefined,
        },
        fallbackFileName: 'uniclass-materials.csv',
      },
      'materials',
    )
  }

  const commonFilters = <SemesterFilter {...filterProps} />
  const summaryData = summary.data
  const listSummary = (
    <ListSummary
      label="Thống kê học liệu và bài tập"
      pending={summary.isPending}
      error={!summaryData && summary.isError}
      onRetry={() => void summary.refetch()}
    >
      {summaryData && (activeTab === 'assignments' ? <>
        <strong>{number.format(summaryData.assignmentCount)} bài tập</strong>
        <span>{summaryData.submissionRate === null
          ? 'Chưa có dữ liệu nộp bài'
          : `${number.format(summaryData.submissionRate)}% lượt nộp`}</span>
        {summaryData.gradingRate !== null && <span>{number.format(summaryData.gradingRate)}% đã chấm</span>}
        <span>{number.format(summaryData.ungradedSubmissionCount)} lượt nộp chờ chấm</span>
      </> : <>
        <strong>{number.format(summaryData.fileMaterialCount)} tệp học liệu</strong>
        <span>{number.format(summaryData.announcementCount)} thông báo</span>
        <span>{number.format(summaryData.urgentAnnouncementCount)} thông báo khẩn</span>
      </>)}
    </ListSummary>
  )

  return (
    <div className="page-stack">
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

      {activeTab === 'assignments' && (
        <section className="bento-card overflow-hidden" aria-label="Danh sách bài tập">
          <form
            className="filters module-filters"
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
            {commonFilters}
            <CustomSelect
              label="Hạn nộp"
              value={assignStatus}
              options={[
                { value: '', label: 'Tất cả trạng thái' },
                { value: 'OPEN', label: 'Còn hạn' },
                { value: 'OVERDUE', label: 'Quá hạn' },
              ]}
              onChange={nextStatus => {
                setAssignStatus(nextStatus as AssignmentStatus | '')
                setAssignPage(0)
              }}
            />
            <CustomSelect
              label="Chấm điểm"
              value={hasUngraded ? 'pending' : ''}
              options={[
                { value: '', label: 'Tất cả' },
                { value: 'pending', label: 'Có bài chờ chấm' },
              ]}
              onChange={value => {
                setHasUngraded(value === 'pending')
                setAssignPage(0)
              }}
            />
            <button
              type="button"
              className="button secondary module-export"
              disabled={!ready || exportingKey !== null}
              onClick={() => void handleExport('assignments')}
            >
              <Download size={16} aria-hidden="true" />
              {exportingKey === 'assignments' ? 'Đang xuất...' : 'Xuất CSV'}
            </button>
            {classIdFilter && <ActiveClassFilter onClear={clearClassFilter} />}
          </form>
          {ready && listSummary}

          {ready && <QueryState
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
                          <td className="cell-nowrap">
                            <div className="font-mono-num">{formatDateTime(item.deadline)}</div>
                            <span className={`status-badge ${item.status === 'OPEN' ? 'active' : 'neutral'}`}>
                              {item.status === 'OPEN' ? 'Còn hạn' : 'Quá hạn'}
                            </span>
                          </td>
                          <td className="font-mono-num cell-nowrap">
                            <div>
                              <b>{number.format(item.enrolledSubmittedCount)}/{number.format(item.expectedCount)}</b>{' '}
                              ({item.submissionRate === null ? '—' : `${number.format(item.submissionRate)}%`})
                            </div>
                            <small className="text-[var(--text-secondary)]">
                              {number.format(item.onTimeSubmittedCount)} đúng hạn · {number.format(item.lateSubmittedCount)} trễ
                            </small>
                          </td>
                          <td className="font-mono-num cell-nowrap">
                            <div>
                              <b>{item.gradingRate === null ? '—' : `${number.format(item.gradingRate)}%`}</b>
                              {item.averageScore !== null ? ` · TB ${number.format(item.averageScore)}` : ''}
                            </div>
                            <small className="text-[var(--text-secondary)]">
                              {number.format(item.ungradedSubmissionCount)} chờ chấm
                            </small>
                          </td>
                          <td className="cell-nowrap">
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
          </QueryState>}
        </section>
      )}

      {activeTab === 'materials' && (
        <section className="bento-card overflow-hidden" aria-label="Danh sách học liệu và thông báo">
          <form
            className="filters module-filters"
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
            {commonFilters}
            <CustomSelect
              label="Loại nội dung"
              value={materialCategory}
              options={[
                { value: '', label: 'Tất cả' },
                { value: 'FILE', label: 'Tệp học liệu' },
                { value: 'ANNOUNCEMENT', label: 'Thông báo thường' },
                { value: 'URGENT_ANNOUNCEMENT', label: 'Thông báo khẩn' },
              ]}
              onChange={nextCategory => {
                setMaterialCategory(nextCategory as MaterialCategory | '')
                setMaterialPage(0)
              }}
            />
            <button
              type="button"
              className="button secondary module-export"
              disabled={!ready || exportingKey !== null}
              onClick={() => void handleExport('materials')}
            >
              <Download size={16} aria-hidden="true" />
              {exportingKey === 'materials' ? 'Đang xuất...' : 'Xuất CSV'}
            </button>
            {classIdFilter && <ActiveClassFilter onClear={clearClassFilter} />}
          </form>
          {ready && listSummary}

          {ready && <QueryState
            loading={materials.isPending}
            error={materials.error}
            retry={() => void materials.refetch()}
            skeleton={<TableSkeleton rows={6} cols={6} />}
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
                            <td className="cell-nowrap">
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
                            <td className="font-mono-num cell-nowrap">
                              {item.category === 'FILE' ? item.fileType : 'Thông báo'}
                            </td>
                            <td className="font-mono-num cell-nowrap">{formatDateTime(item.createdAt)}</td>
                            <td className="cell-nowrap">
                              {item.category === 'FILE' ? (
                                item.downloadUrl ? (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <AcademicFileAction
                                      key={item.downloadUrl}
                                      path={item.downloadUrl}
                                      label="tệp"
                                      className="button secondary small inline-flex items-center gap-1.5"
                                      showIcon
                                    />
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
                                  onClick={() => setMaterialId(item.id)}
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
          </QueryState>}
        </section>
      )}

      {deletionNotice && <p className="success-notice" role="status">{deletionNotice}</p>}
      {drawerAssignmentId && (
        <AssignmentDetailDrawer
          assignmentId={drawerAssignmentId}
          detail={assignmentDetail.data}
          loading={assignmentDetail.isPending}
          error={assignmentDetail.error}
          onRetry={() => void assignmentDetail.refetch()}
          onClose={() => { if (!deletion) setDrawerAssignmentId(null) }}
          onDelete={() => {
            const item = assignmentDetail.data
            if (item) {
              setDeletionNotice('')
              setDeletion({ kind: 'assignment', id: item.id, classId: item.classId, title: item.title, label: 'bài tập' })
            }
          }}
        />
      )}

      {materialId && (
        <MaterialDetailDrawer
          key={materialId}
          item={materialDetail.data}
          loading={materialDetail.isPending}
          error={materialDetail.error}
          onRetry={() => void materialDetail.refetch()}
          onClose={() => { if (!deletion) setMaterialId(null) }}
          onDelete={() => {
            const item = materialDetail.data
            if (item) {
              setDeletionNotice('')
              setDeletion({ kind: 'material', id: item.id, classId: item.classId, title: item.title,
                label: item.category === 'FILE' ? 'học liệu' : 'thông báo' })
            }
          }}
        />
      )}
      {deletion && <DeleteConfirmation title={`Xóa ${deletion.label}`}
        remove={() => deletion.kind === 'assignment' ? deleteAssignment(deletion.id) : deleteMaterial(deletion.id)}
        verify={() => deletion.kind === 'assignment' ? getAssignmentDetail(deletion.id) : getMaterialDetail(deletion.id)}
        onDismiss={() => setDeletion(null)} onDeleted={() => {
          if (deletion.kind === 'assignment') {
            setDrawerAssignmentId(null)
            setAssignPage(0)
          } else {
            setMaterialId(null)
            setMaterialPage(0)
          }
          setDeletion(null)
          setDeletionNotice(`Đã xóa ${deletion.label}.`)
          void refreshClassData(client, deletion.classId)
        }}>
        Xóa vĩnh viễn {deletion.label} <strong>{deletion.title}</strong>?
        {deletion.kind === 'assignment' && ' Bài nộp, điểm nháp và điểm đã công bố của bài tập sẽ bị xóa.'}
      </DeleteConfirmation>}
    </div>
  )
}
