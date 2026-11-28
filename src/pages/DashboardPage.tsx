import { useQuery } from '@tanstack/react-query'
import { ClipboardList, FileCheck2, School, UsersRound } from 'lucide-react'
import { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import { Pagination } from '../components/common/Pagination'
import { QueryState } from '../components/common/QueryState'
import { SemesterFilter } from '../components/common/SemesterFilter'
import { getAttendanceByClass, getOverview } from '../services/dashboardService'

const AttendanceChart = lazy(() => import('../components/dashboard/AttendanceChart'))
const number = new Intl.NumberFormat('vi-VN')
const metrics = [
  { key: 'userCount', label: 'Tài khoản', icon: UsersRound },
  { key: 'classCount', label: 'Lớp học', icon: School },
  { key: 'assignmentCount', label: 'Bài tập', icon: ClipboardList },
  { key: 'submissionCount', label: 'Bài nộp có tệp', icon: FileCheck2 },
] as const

export function DashboardPage() {
  const [semester, setSemester] = useState('')
  const [page, setPage] = useState(0)
  const overview = useQuery({ queryKey: ['overview'], queryFn: ({ signal }) => getOverview(signal) })
  const attendance = useQuery({
    queryKey: ['attendance', semester, page],
    queryFn: ({ signal }) => getAttendanceByClass({ semester, page, size: 10 }, signal),
  })
  const rows = attendance.data?.items ?? []
  const measured = rows.filter(row => row.attendanceRate !== null)

  return (
    <div className="page-stack">
      <header className="page-heading">
        <h1>Tổng quan</h1>
        <p>Theo dõi hoạt động lớp học và chuyên cần toàn hệ thống.</p>
      </header>
      <QueryState loading={overview.isPending} error={overview.error} retry={() => void overview.refetch()}>
        {overview.data && <div className="metric-grid">
          {metrics.map(({ key, label, icon: Icon }) => (
            <article key={key} className="surface metric">
              <span className="metric-icon"><Icon size={19} aria-hidden="true" /></span>
              <p>{label}</p>
              <strong>{number.format(overview.data![key])}</strong>
            </article>
          ))}
        </div>}
      </QueryState>
      <section className="surface" aria-labelledby="attendance-title">
        <div className="section-heading">
          <div><h2 id="attendance-title">Chuyên cần theo lớp</h2><p>Tỷ lệ có mặt trong các phiên đã chốt.</p></div>
          <SemesterFilter semesters={attendance.data?.availableSemesters ?? []} value={semester}
            onChange={value => { setSemester(value); setPage(0) }} />
        </div>
        <QueryState loading={attendance.isPending} error={attendance.error} retry={() => void attendance.refetch()}>
          {rows.length === 0 && <p className="notice">Chưa có lớp học phù hợp.</p>}
          {measured.length > 0 && <Suspense fallback={<p className="notice">Đang tải biểu đồ…</p>}>
            <AttendanceChart rows={measured} />
          </Suspense>}
          {rows.length > 0 && <ul className="attendance-list">
            {rows.map(row => <li key={row.classId}>
              <Link to={'/classes/' + row.classId}><b>{row.classCode}</b> <span>{row.className}</span></Link>
              <span>{row.attendanceRate === null ? 'Chưa có dữ liệu' : number.format(row.attendanceRate) + '%'}</span>
            </li>)}
          </ul>}
          {attendance.data && <Pagination data={attendance.data} onPage={setPage} />}
        </QueryState>
      </section>
    </div>
  )
}
