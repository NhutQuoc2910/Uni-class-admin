import { useQuery } from '@tanstack/react-query'
import { Download, Search } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CustomSelect } from '../components/common/CustomSelect'
import { Pagination } from '../components/common/Pagination'
import { QueryState } from '../components/common/QueryState'
import { SemesterFilter } from '../components/common/SemesterFilter'
import { TableSkeleton } from '../components/common/Skeleton'
import { StatusBadge } from '../components/common/StatusBadge'
import { useCsvExport } from '../hooks/useCsvExport'
import { listClasses, type ClassStatus } from '../services/classService'

export function ClassesPage() {
  const [draft, setDraft] = useState('')
  const [q, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [semester, setSemester] = useState('')
  const [status, setStatus] = useState<ClassStatus | ''>('')
  const { exporting, exportError, exportNotice, runExport } = useCsvExport()
  const classes = useQuery({
    queryKey: ['classes', q, semester, status, page],
    queryFn: ({ signal }) => listClasses({ q, semester, status, page }, signal),
  })

  return (
    <div className="page-stack">
      {exportNotice && <p className="success-notice" role="status">{exportNotice}</p>}
      {exportError && <div className="bento-card error-notice" role="alert">{exportError}</div>}
      <section className="bento-card overflow-hidden" aria-label="Danh sách lớp học">
        <form
          className="filters"
          onSubmit={event => {
            event.preventDefault()
            setSearch(draft.trim())
            setPage(0)
          }}
        >
          <label className="field search-field">
            Tìm lớp
            <input
              value={draft}
              onChange={event => setDraft(event.target.value)}
              placeholder="Mã lớp hoặc tên lớp"
            />
          </label>
          <button type="submit" className="button secondary">
            <Search size={16} aria-hidden="true" /> Tìm kiếm
          </button>
          <SemesterFilter
            semesters={classes.data?.availableSemesters ?? []}
            value={semester}
            onChange={value => {
              setSemester(value)
              setPage(0)
            }}
          />
          <CustomSelect
            label="Trạng thái"
            value={status}
            options={[
              { value: '', label: 'Tất cả trạng thái' },
              { value: 'ACTIVE', label: 'Đang hoạt động' },
              { value: 'ARCHIVED', label: 'Đã lưu trữ' },
            ]}
            onChange={nextStatus => {
              setStatus(nextStatus as ClassStatus | '')
              setPage(0)
            }}
          />
          <div className="pt-5 ml-auto">
            <button
              type="button"
              className="button secondary"
              disabled={exporting}
              onClick={() =>
                void runExport({
                  url: '/admin/exports/classes',
                  params: { q, semester, status },
                  fallbackFileName: 'uniclass-classes.csv',
                })
              }
            >
              <Download size={16} aria-hidden="true" />
              {exporting ? 'Đang xuất...' : 'Xuất CSV'}
            </button>
          </div>
        </form>

        <QueryState
          loading={classes.isPending}
          error={classes.error}
          retry={() => void classes.refetch()}
          skeleton={<TableSkeleton rows={6} cols={5} />}
        >
          {classes.data?.items.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Lớp học</th>
                    <th scope="col">Học kỳ</th>
                    <th scope="col">Giảng viên</th>
                    <th scope="col">Thành viên</th>
                    <th scope="col">Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {classes.data.items.map(course => (
                    <tr key={course.id}>
                      <th scope="row">
                        <Link to={`/classes/${course.id}`}>
                          <b className="font-mono-num">{course.code}</b>
                          <small>{course.name}</small>
                        </Link>
                      </th>
                      <td className="font-mono-num cell-nowrap">{course.semester}</td>
                      <td>{course.lecturerName}</td>
                      <td className="font-mono-num cell-nowrap">{course.memberCount}</td>
                      <td className="cell-nowrap"><StatusBadge status={course.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="notice">Chưa tìm thấy lớp học phù hợp.</p>
          )}
          {classes.data && <Pagination data={classes.data} onPage={setPage} />}
        </QueryState>
      </section>
    </div>
  )
}
