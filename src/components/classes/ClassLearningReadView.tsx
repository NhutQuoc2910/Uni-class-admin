import { useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { formatVietnamDate, formatVietnamInstant } from '../../lib/semesterDateTime'
import { listClassPublishedGrades, listClassScheduleExceptions } from '../../services/classService'
import { Pagination } from '../common/Pagination'
import { QueryState } from '../common/QueryState'
import { TableSkeleton } from '../common/Skeleton'

const scheduleTypes = { CANCELLED: 'Nghỉ học', MODIFIED: 'Đổi buổi', MAKEUP: 'Học bù' }
const gradeNumber = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })

export function ClassLearningReadView({ classId }: { classId: string }) {
  const [schedulePage, setSchedulePage] = useState(0)
  const [gradePage, setGradePage] = useState(0)
  const [draft, setDraft] = useState('')
  const [q, setSearch] = useState('')

  const exceptions = useQuery({
    queryKey: ['class-schedule-exceptions', classId, schedulePage],
    queryFn: ({ signal }) => listClassScheduleExceptions(classId, schedulePage, signal),
  })
  const grades = useQuery({
    queryKey: ['class-published-grades', classId, q, gradePage],
    queryFn: ({ signal }) => listClassPublishedGrades(classId, { page: gradePage, q: q || undefined }, signal),
  })

  return (
    <>
      <section className="bento-card overflow-hidden" aria-label="Lịch ngoại lệ đã công bố">
        <div className="section-heading"><h3>Lịch ngoại lệ đã công bố</h3></div>
        <QueryState loading={exceptions.isPending} error={exceptions.error} retry={() => void exceptions.refetch()}
          skeleton={<TableSkeleton rows={3} cols={6} />}>
          {exceptions.data?.items.length ? (
            <div className="table-scroll">
              <table>
                <thead><tr>
                  <th scope="col">Loại</th><th scope="col">Ngày gốc</th><th scope="col">Ngày áp dụng</th>
                  <th scope="col">Khung giờ</th><th scope="col">Phòng</th><th scope="col">Lý do</th>
                </tr></thead>
                <tbody>{exceptions.data.items.map(item => (
                  <tr key={item.id}>
                    <th scope="row">{scheduleTypes[item.exceptionType]}</th>
                    <td className="cell-nowrap">{formatVietnamDate(item.originalDate) || '—'}</td>
                    <td className="cell-nowrap">{formatVietnamDate(item.occurrenceDate) || '—'}</td>
                    <td className="cell-nowrap">{item.startTime && item.endTime
                      ? `${item.startTime.slice(0, 5)} – ${item.endTime.slice(0, 5)}` : '—'}</td>
                    <td>{item.room || '—'}</td>
                    <td className="break-words">{item.reason || '—'}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <p className="notice">Chưa có lịch ngoại lệ đã công bố.</p>}
          {exceptions.data && <Pagination data={exceptions.data} onPage={setSchedulePage} />}
        </QueryState>
      </section>

      <section className="bento-card overflow-hidden" aria-label="Điểm đã công bố">
        <div className="section-heading"><h3>Điểm đã công bố</h3></div>
        <form className="filters" onSubmit={event => {
          event.preventDefault()
          setSearch(draft.trim())
          setGradePage(0)
        }}>
          <label className="field search-field">
            Tìm theo tên hoặc MSSV
            <input value={draft} onChange={event => setDraft(event.target.value)} />
          </label>
          <button type="submit" className="button secondary"><Search size={16} aria-hidden="true" /> Tìm kiếm</button>
        </form>
        <QueryState loading={grades.isPending} error={grades.error} retry={() => void grades.refetch()}
          skeleton={<TableSkeleton rows={3} cols={5} />}>
          {grades.data?.items.length ? (
            <div className="table-scroll">
              <table>
                <thead><tr>
                  <th scope="col">Sinh viên</th><th scope="col">Bài tập</th><th scope="col">Điểm</th>
                  <th scope="col">Nhận xét</th><th scope="col">Thời điểm nộp / ghi điểm</th>
                </tr></thead>
                <tbody>{grades.data.items.map(item => (
                  <tr key={`${item.assignmentId}/${item.studentId}`}>
                    <th scope="row">{item.fullName}<small className="font-mono-num">{item.studentCode || '—'}</small></th>
                    <td>{item.assignmentTitle}</td>
                    <td className="font-mono-num">{gradeNumber.format(item.score)}</td>
                    <td className="break-words">{item.feedback || '—'}</td>
                    <td className="cell-nowrap">{formatVietnamInstant(item.submittedAt) || '—'}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <p className="notice">{q ? 'Chưa tìm thấy điểm phù hợp.' : 'Chưa có điểm đã công bố.'}</p>}
          {grades.data && <Pagination data={grades.data} onPage={setGradePage} />}
        </QueryState>
      </section>
    </>
  )
}
