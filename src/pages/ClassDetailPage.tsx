import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Archive } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ConfirmAction } from '../components/common/ConfirmAction'
import { QueryState } from '../components/common/QueryState'
import { StatusBadge } from '../components/common/StatusBadge'
import { errorMessage, isUncertainWrite, responseStatus } from '../services/api'
import { archiveClass, getClassDetail } from '../services/classService'

const number = new Intl.NumberFormat('vi-VN')

export function ClassDetailPage() {
  const { id = '' } = useParams()
  const [confirming, setConfirming] = useState(false)
  const [message, setMessage] = useState('')
  const client = useQueryClient()
  const detail = useQuery({ queryKey: ['class', id], queryFn: ({ signal }) => getClassDetail(id, signal) })
  const archive = useMutation({
    mutationFn: (courseId: string) => archiveClass(courseId),
    onError: error => {
      if (isUncertainWrite(error)) {
        void client.invalidateQueries({ queryKey: ['class', id], refetchType: 'none' })
        void client.invalidateQueries({ queryKey: ['classes'], refetchType: 'none' })
      }
    },
    onSuccess: async () => {
      setConfirming(false)
      setMessage('Đã lưu trữ lớp học.')
      await Promise.all(['class', 'classes', 'overview', 'attendance']
        .map(key => client.invalidateQueries({ queryKey: [key] })))
    },
  })
  const course = detail.data
  const uncertain = archive.isError && isUncertainWrite(archive.error)
  const archiveError = responseStatus(archive.error) === 409
    ? 'Vui lòng nhờ giảng viên chốt phiên điểm danh đang mở trước khi lưu trữ lớp.'
    : archive.isError ? errorMessage(archive.error) : ''

  async function refreshStatus() {
    const result = await detail.refetch()
    if (result.isSuccess) {
      archive.reset()
      setConfirming(false)
      setMessage('Đã tải lại trạng thái lớp.')
    }
  }

  return (
    <div className="page-stack">
      <Link className="back-link" to="/classes">Danh sách lớp học</Link>
      {uncertain && !confirming && <div className="surface notice" role="alert">
        <p>Hãy tải lại trạng thái trước khi lưu trữ lớp.</p>
        <button type="button" className="button secondary" disabled={detail.isFetching}
          onClick={() => void refreshStatus()}>Tải lại trạng thái</button>
      </div>}
      <QueryState loading={detail.isPending} error={detail.error} retry={() => void detail.refetch()}>
        {course && <>
          <header className="page-heading detail-heading">
            <div><p>{course.code}</p><h1>{course.name}</h1></div>
            <StatusBadge status={course.status} />
          </header>
          {message && <p className="success-notice" role="status">{message}</p>}
          <section className="surface" aria-label="Thông tin lớp">
            <div className="section-heading"><h2>Thông tin lớp</h2>
              {course.status === 'ACTIVE' && <button type="button" className="button secondary" disabled={uncertain || archive.isPending || detail.isFetching} onClick={() => {
                archive.reset()
                setMessage('')
                setConfirming(true)
              }}><Archive size={16} aria-hidden="true" /> Lưu trữ lớp</button>}
            </div>
            <dl className="detail-grid">
              <div><dt>Giảng viên phụ trách</dt><dd>{course.lecturerName}</dd></div>
              <div><dt>Học kỳ</dt><dd>{course.semester}</dd></div>
              <div><dt>Phòng</dt><dd>{course.room || '—'}</dd></div>
              <div><dt>Thành viên</dt><dd>{number.format(course.memberCount)}</dd></div>
            </dl>
          </section>
          <section className="surface" aria-label="Chuyên cần">
            <div className="section-heading"><h2>Chuyên cần</h2></div>
            <dl className="detail-grid">
              <div><dt>Tỷ lệ có mặt</dt><dd>{course.attendance.attendanceRate === null
                ? 'Chưa có dữ liệu' : number.format(course.attendance.attendanceRate) + '%'}</dd></div>
              <div><dt>Phiên đã chốt</dt><dd>{number.format(course.attendance.closedSessionCount)}</dd></div>
              <div><dt>Lượt có mặt</dt><dd>{number.format(course.attendance.presentCount)}</dd></div>
              <div><dt>Lượt dự kiến</dt><dd>{number.format(course.attendance.expectedCount)}</dd></div>
            </dl>
          </section>
          {confirming && <ConfirmAction title="Lưu trữ lớp" confirmLabel="Xác nhận lưu trữ"
            error={archiveError} uncertain={uncertain}
            pending={archive.isPending || (uncertain && detail.isFetching)}
            onConfirm={() => archive.mutate(id)} onDismiss={() => setConfirming(false)}
            onRefresh={() => void refreshStatus()}>
            Lưu trữ lớp <strong>{course.code}</strong> và giữ lịch sử lớp học?
          </ConfirmAction>}
        </>}
      </QueryState>
    </div>
  )
}
