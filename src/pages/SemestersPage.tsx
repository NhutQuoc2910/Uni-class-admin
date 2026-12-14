import { skipToken, useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { ConfirmAction } from '../components/common/ConfirmAction'
import { CustomSelect } from '../components/common/CustomSelect'
import { QueryState } from '../components/common/QueryState'
import { TableSkeleton } from '../components/common/Skeleton'
import { SemesterForm } from '../components/semesters/SemesterForm'
import { formatVietnamDate, formatVietnamInstant, fromVietnamInstant } from '../lib/semesterDateTime'
import { errorMessage, isUncertainWrite, responseCode } from '../services/api'
import { archiveSemester, createSemester, deleteSemester, listSemesters, updateSemester,
  type AdminSemester, type SemesterArchiveResult, type SemesterInput, type SemesterStatus } from '../services/semesterService'
import { getSession, type AdminSession } from '../services/session'

const statusLabels = { ACTIVE: 'Đang diễn ra', UPCOMING: 'Sắp tới', ARCHIVED: 'Đã lưu trữ' }
const semesterDependentKeys = [
  'semesters', 'overview', 'classes', 'class', 'attendance', 'attendance-summary',
  'attendance-sessions', 'attendance-session', 'attendance-alerts', 'academics-summary',
  'academics-assignments', 'academics-materials', 'academics-assignment', 'academics-material', 'audit-events',
  'admin-search', 'class-schedule-exceptions', 'class-published-grades', 'user',
]
type Dialog = { kind: 'create' } | { kind: 'edit' | 'archive' | 'delete'; semester: AdminSemester }
type Write = { action: Dialog; input?: SemesterInput; session: AdminSession | null }
const writeKey = ['semester-write']
const reviewKey = ['semester-write-review']

function statusLabel(semester: AdminSemester, today: string) {
  if (semester.requiresConfiguration && semester.effectiveStatus !== 'ARCHIVED') return 'Cần xác nhận'
  if (semester.effectiveStatus === 'ACTIVE' && semester.endDate && today > semester.endDate) return 'Đã kết thúc'
  return statusLabels[semester.effectiveStatus]
}

function writeError(error: unknown) {
  const code = responseCode(error)
  if (code === 40905 || code === 40902) return 'Tên học kỳ đã tồn tại.'
  if (code === 40903) return 'Học kỳ vẫn còn lớp học.'
  return errorMessage(error)
}

export function SemestersPage() {
  const client = useQueryClient()
  const [status, setStatus] = useState<SemesterStatus | ''>('')
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [notice, setNotice] = useState('')
  const [reloadError, setReloadError] = useState('')
  const filters = status ? { status } : {}
  const semesters = useQuery({
    queryKey: ['semesters', filters],
    queryFn: ({ signal }) => listSemesters(filters, signal),
  })

  const today = fromVietnamInstant(new Date().toISOString()).slice(0, 10)
  const visibleSemesters = status === 'ACTIVE'
    ? semesters.data?.filter(semester => statusLabel(semester, today) === statusLabels.ACTIVE)
    : semesters.data
  const session = getSession()
  const review = useQuery<{ session: AdminSession | null } | null>({
    queryKey: reviewKey, queryFn: skipToken, gcTime: Infinity, structuralSharing: false,
  })
  const pendingWrites = useIsMutating({
    mutationKey: writeKey,
    predicate: mutation => (mutation.state.variables as Write | undefined)?.session === session,
  })

  function invalidateReports(refetchType: 'active' | 'none' = 'active') {
    for (const key of semesterDependentKeys) {
      void client.invalidateQueries({ queryKey: [key], refetchType })
    }
  }

  const write = useMutation({
    mutationKey: writeKey,
    mutationFn: async ({ action, input }: Write): Promise<SemesterArchiveResult | undefined> => {
      if (action.kind === 'archive') return archiveSemester(action.semester.id)
      if (action.kind === 'delete') await deleteSemester(action.semester.id)
      if (action.kind === 'create' && input) await createSemester(input)
      if (action.kind === 'edit' && input) await updateSemester(action.semester.id, input)
    },
    onSuccess(result, { action, session }) {
      if (getSession() !== session) return
      setNotice(result ? `Đã lưu trữ ${result.archivedClassCount} lớp và chốt ${result.closedSessionCount} phiên điểm danh.`
        : action.kind === 'delete' ? 'Đã xóa học kỳ.' : 'Đã lưu học kỳ.')
      setDialog(null)
      invalidateReports()
    },
    onError(error, { session }) {
      if (getSession() !== session) return
      if (isUncertainWrite(error)) {
        client.setQueryData(reviewKey, { session })
        invalidateReports('none')
      } else if (responseCode(error) === 40903) {
        setReloadError(writeError(error))
        setDialog(null)
        invalidateReports()
      }
    },
  })
  const reload = useMutation({
    mutationFn: async () => {
      const queryKey = ['semesters', {}]
      await client.cancelQueries({ queryKey, exact: true })
      return client.fetchQuery({ queryKey, queryFn: ({ signal }) => listSemesters({}, signal), staleTime: 0 })
    },
    onSuccess(list, session: AdminSession | null) {
      if (getSession() !== session) return
      const attempted = write.variables?.action
      const deleted = attempted?.kind === 'delete' && !list.some(semester => semester.id === attempted.semester.id)
      client.setQueryData(reviewKey, null)
      write.reset()
      setReloadError('')
      setStatus('')
      setDialog(null)
      if (deleted) invalidateReports()
      setNotice(deleted ? 'Đã xóa học kỳ.' : 'Đã tải lại danh mục. Hãy kiểm tra trạng thái học kỳ trước khi thao tác tiếp.')
    },
    onError(error, session) {
      if (getSession() === session) setReloadError(errorMessage(error))
    },
  })
  const uncertain = review.data != null && review.data.session === session
  const pending = pendingWrites > 0 || reload.isPending
  const serverError = write.isError ? writeError(write.error) : undefined
  const refresh = () => {
    setReloadError('')
    reload.mutate(getSession())
  }

  function show(action: Dialog) {
    if (uncertain || pending) return
    write.reset()
    setNotice('')
    setReloadError('')
    setDialog(action)
  }

  function submit(input?: SemesterInput) {
    if (dialog && !pending && !uncertain) write.mutate({ action: dialog, input, session: getSession() })
  }

  return (
    <div className="page-stack">
      {notice && <p className="success-notice" role="status">{notice}</p>}
      {uncertain && !dialog && (
        <div className="bento-card error-notice" role="alert">
          <p>Chưa xác nhận được kết quả ghi. Hãy tải lại danh mục.</p>
          <button type="button" className="button secondary" disabled={pending} onClick={refresh}>Tải lại trạng thái</button>
        </div>
      )}
      {reloadError && !dialog && <p className="error-text" role="alert">{reloadError}</p>}
      <section className="bento-card overflow-hidden" aria-label="Danh sách học kỳ">
        <div className="section-heading">
          <h2>Danh sách học kỳ</h2>
          <button className="button primary" type="button" disabled={uncertain || pending} onClick={() => show({ kind: 'create' })}>
            <Plus size={17} aria-hidden="true" /> Tạo học kỳ
          </button>
        </div>
        <div className="filters">
          <CustomSelect label="Trạng thái" value={status} onChange={value => setStatus(value as SemesterStatus | '')}
            options={[
              { value: '', label: 'Tất cả' },
              ...Object.entries(statusLabels).map(([value, label]) => ({ value, label })),
            ]} />
        </div>
        <QueryState loading={semesters.isPending} error={semesters.error}
          retry={() => void semesters.refetch()} skeleton={<TableSkeleton rows={5} cols={7} />}>
          {visibleSemesters?.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    {['Tên học kỳ', 'Thời gian học', 'Mở đăng ký', 'Tự lưu trữ', 'Số lớp', 'Trạng thái', 'Hành động'].map(label =>
                      <th key={label} scope="col">{label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {visibleSemesters.map(semester => (
                    <tr key={semester.id}>
                      <th scope="row">{semester.name}</th>
                      <td className="font-mono-num cell-nowrap">
                        {[semester.startDate, semester.endDate].map(formatVietnamDate).filter(Boolean).join(' – ')}
                      </td>
                      <td className="font-mono-num cell-nowrap">
                        {semester.enrollmentOpenAt && <div>Mở {formatVietnamInstant(semester.enrollmentOpenAt)}</div>}
                        {semester.enrollmentCloseAt && <div>Đóng {formatVietnamInstant(semester.enrollmentCloseAt)}</div>}
                      </td>
                      <td className="font-mono-num cell-nowrap">{formatVietnamInstant(semester.autoArchiveAt)}</td>
                      <td className="font-mono-num cell-nowrap">{semester.activeClassCount} / {semester.classCount}</td>
                      <td><span className={`status-badge ${semester.requiresConfiguration && semester.effectiveStatus !== 'ARCHIVED' ? '' : semester.effectiveStatus.toLowerCase()}`}>
                        {statusLabel(semester, today)}
                      </span></td>
                      <td>
                        <div className="flex flex-wrap gap-2">
                          {semester.status !== 'ARCHIVED' && <>
                            <button type="button" className="button secondary small" disabled={uncertain || pending}
                              onClick={() => show({ kind: 'edit', semester })}>Sửa</button>
                            <button type="button" className="button secondary small" disabled={uncertain || pending}
                              onClick={() => show({ kind: 'archive', semester })}>Lưu trữ ngay</button>
                          </>}
                          <button type="button" className="button danger small" disabled={uncertain || pending}
                            onClick={() => show({ kind: 'delete', semester })}>Xóa</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="notice">Chưa có học kỳ phù hợp.</p>}
        </QueryState>
      </section>
      {dialog && (dialog.kind === 'create' || dialog.kind === 'edit') && (
        <SemesterForm semester={dialog.kind === 'edit' ? dialog.semester : undefined}
          pending={pending} uncertain={uncertain} error={serverError} refreshError={reloadError} onSave={submit}
          onDismiss={() => setDialog(null)} onRefresh={refresh} />
      )}
      {dialog && (dialog.kind === 'archive' || dialog.kind === 'delete') && (
        <ConfirmAction title={dialog.kind === 'archive' ? 'Lưu trữ học kỳ' : 'Xóa học kỳ'}
          confirmLabel={dialog.kind === 'archive' ? 'Lưu trữ' : 'Xóa học kỳ'} pending={pending}
          uncertain={uncertain} error={serverError} onDismiss={() => setDialog(null)}
          onConfirm={() => submit()} onRefresh={refresh}>
          {dialog.kind === 'archive'
            ? `${dialog.semester.activeClassCount} lớp đang hoạt động của ${dialog.semester.name} sẽ được lưu trữ và các phiên điểm danh đang mở sẽ được chốt.`
            : `Xóa vĩnh viễn học kỳ ${dialog.semester.name}? Toàn bộ ${dialog.semester.classCount} lớp cùng lịch học, điểm danh, bài tập, điểm, học liệu và thông báo của kỳ sẽ bị xóa.`}
          {reloadError && <span className="error-text block" role="alert">{reloadError}</span>}
        </ConfirmAction>
      )}
    </div>
  )
}
