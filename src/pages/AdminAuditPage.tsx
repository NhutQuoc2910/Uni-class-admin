import { useQuery } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { CustomSelect } from '../components/common/CustomSelect'
import { Pagination } from '../components/common/Pagination'
import { QueryState } from '../components/common/QueryState'
import { TableSkeleton } from '../components/common/Skeleton'
import { formatVietnamInstant, toVietnamInstant } from '../lib/semesterDateTime'
import { listAuditEvents, type AdminAuditFilters } from '../services/auditService'

const resources = {
  USER: 'Tài khoản',
  CLASS: 'Lớp học',
  CLASS_MEMBER: 'Thành viên lớp',
  SEMESTER: 'Học kỳ',
  ACADEMIC_UNIT: 'Danh mục học vụ',
  ASSIGNMENT: 'Bài tập',
  MATERIAL: 'Học liệu',
  ANNOUNCEMENT: 'Thông báo lớp',
}

const actions = {
  CREATE: 'Tạo',
  UPDATE: 'Cập nhật',
  DELETE: 'Xóa',
  ARCHIVE: 'Lưu trữ / Ngừng sử dụng',
  RESTORE: 'Khôi phục',
  LOCK: 'Khóa',
  UNLOCK: 'Mở khóa',
  ADD_MEMBER: 'Thêm thành viên',
  REMOVE_MEMBER: 'Gỡ thành viên',
}

const resourceOptions = [
  { value: '', label: 'Tất cả loại dữ liệu' },
  ...Object.entries(resources).map(([value, label]) => ({ value, label })),
]

const actionOptions = [
  { value: '', label: 'Tất cả hành động' },
  ...Object.entries(actions).map(([value, label]) => ({ value, label })),
]

const changedFields = {
  academicDegree: 'Học vị',
  academicRank: 'Học hàm',
  archivedAt: 'Thời điểm lưu trữ',
  autoArchiveAt: 'Thời điểm tự lưu trữ',
  code: 'Mã',
  educationProgram: 'Hệ đào tạo',
  enrollmentCloseAt: 'Hạn đăng ký',
  enrollmentOpenAt: 'Mở đăng ký',
  endDate: 'Ngày kết thúc',
  facultyName: 'Khoa phụ trách',
  fullName: 'Họ tên',
  lecturerId: 'Giảng viên',
  maxStudents: 'Sĩ số tối đa',
  name: 'Tên',
  phone: 'Số điện thoại',
  position: 'Chức vụ',
  room: 'Phòng',
  semesterId: 'Học kỳ',
  startDate: 'Ngày bắt đầu',
  status: 'Trạng thái',
  visibilityOverride: 'Chế độ hiển thị',
}

function label(labels: Record<string, string>, value: string) {
  return Object.hasOwn(labels, value) ? labels[value] : value
}

export function AdminAuditPage() {
  const [filters, setFilters] = useState<AdminAuditFilters>({ page: 0 })
  const [resourceType, setResourceType] = useState('')
  const [action, setAction] = useState('')
  const [error, setError] = useState('')
  const events = useQuery({
    queryKey: ['audit-events', filters],
    queryFn: ({ signal }) => listAuditEvents(filters, signal),
  })

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const fromLocal = String(form.get('from') ?? '')
    const toLocal = String(form.get('to') ?? '')
    const actorId = String(form.get('actorId') ?? '').trim() || undefined
    let from: string | undefined
    let to: string | undefined
    try {
      from = fromLocal ? toVietnamInstant(fromLocal) : undefined
      to = toLocal ? toVietnamInstant(toLocal) : undefined
    } catch {
      setError('Ngày hoặc giờ lọc không hợp lệ.')
      return
    }
    if (from && to && from >= to) {
      setError('Thời điểm kết thúc phải sau thời điểm bắt đầu.')
      return
    }
    if (actorId && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(actorId)) {
      setError('ID người thao tác phải là UUID hợp lệ.')
      return
    }
    setError('')
    setFilters({ from, to, resourceType: resourceType || undefined, action: action || undefined, actorId, page: 0 })
  }

  return (
    <div className="page-stack">
      <section className="bento-card overflow-hidden" aria-label="Danh sách nhật ký quản trị">
        <form className="filters" onSubmit={apply}>
          <label className="field">Từ giờ Việt Nam<input type="datetime-local" name="from" /></label>
          <label className="field">Đến giờ Việt Nam<input type="datetime-local" name="to" /></label>
          <CustomSelect label="Loại dữ liệu" value={resourceType} options={resourceOptions} onChange={setResourceType} />
          <CustomSelect label="Hành động" value={action} options={actionOptions} onChange={setAction} />
          <label className="field search-field">ID người thao tác<input name="actorId" placeholder="UUID tài khoản quản trị" /></label>
          <button className="button secondary" type="submit">Áp dụng</button>
        </form>
        {error && <p className="notice error-text" role="alert">{error}</p>}
        <QueryState loading={events.isPending} error={events.error}
          retry={() => void events.refetch()} skeleton={<TableSkeleton rows={6} cols={6} />}>
          {events.data?.items.length ? <div className="table-scroll">
            <table>
              <thead><tr>
                <th scope="col">Thời điểm (Việt Nam)</th><th scope="col">Hành động</th><th scope="col">Loại dữ liệu</th>
                <th scope="col">ID bản ghi</th><th scope="col">ID người thao tác</th><th scope="col">Trường đã đổi</th>
              </tr></thead>
              <tbody>{events.data.items.map(item => <tr key={item.id}>
                <th scope="row" className="cell-nowrap">
                  <time dateTime={item.occurredAt}>{formatVietnamInstant(item.occurredAt) || '—'}</time>
                  <small className="font-mono-num">Sự kiện {item.id}</small>
                </th>
                <td>{label(actions, item.action)}</td>
                <td>{label(resources, item.resourceType)}</td>
                <td className="font-mono-num break-all">{item.targetId}</td>
                <td className="font-mono-num break-all">{item.actorId}</td>
                <td>{item.changedFields.map(field => label(changedFields, field)).join(', ') || '—'}</td>
              </tr>)}</tbody>
            </table>
          </div> : <p className="notice">Chưa có sự kiện phù hợp.</p>}
          {events.data && <Pagination data={events.data} onPage={page => setFilters(current => ({ ...current, page }))} />}
        </QueryState>
      </section>
    </div>
  )
}
