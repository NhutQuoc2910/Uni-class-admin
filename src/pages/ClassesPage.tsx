import { useQuery } from '@tanstack/react-query'
import { Download, Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ClassEnrollmentBadge } from '../components/classes/ClassEnrollmentBadge'
import { ClassForm } from '../components/classes/ClassForm'
import { CustomSelect } from '../components/common/CustomSelect'
import { Pagination } from '../components/common/Pagination'
import { QueryState } from '../components/common/QueryState'
import { SemesterFilter } from '../components/common/SemesterFilter'
import { TableSkeleton } from '../components/common/Skeleton'
import { StatusBadge } from '../components/common/StatusBadge'
import { useCsvExport } from '../hooks/useCsvExport'
import { useSemesterFilter, useSemesterPage } from '../hooks/useSemesterFilter'
import { semesterSearchParams } from '../lib/semesterFilter'
import { listClasses, type ClassStatus } from '../services/classService'

export function ClassesPage() {
  const [draft, setDraft] = useState('')
  const [q, setSearch] = useState('')
  const { semesterId, ready, pageScope, filterProps } = useSemesterFilter()
  const [page, setPage] = useSemesterPage(pageScope)
  const [status, setStatus] = useState<ClassStatus | ''>('')
  const [showCreate, setShowCreate] = useState(false)
  const [message, setMessage] = useState('')
  const { exporting, exportError, exportNotice, runExport } = useCsvExport()
  const classes = useQuery({
    queryKey: ['classes', q, semesterId, status, page],
    queryFn: ({ signal }) => listClasses({ q, semesterId, status, page }, signal),
    enabled: ready,
  })

  return (
    <div className="page-stack">
      {message && <p className="success-notice" role="status">{message}</p>}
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
          <SemesterFilter {...filterProps} />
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
          <div className="pt-5 ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="button secondary"
              disabled={!ready || exporting}
              onClick={() =>
                void runExport({
                  url: '/admin/exports/classes',
                  params: { q, semesterId, status },
                  fallbackFileName: 'uniclass-classes.csv',
                })
              }
            >
              <Download size={16} aria-hidden="true" />
              {exporting ? 'Đang xuất...' : 'Xuất CSV'}
            </button>
            <button type="button" className="button primary" onClick={() => {
              setMessage('')
              setShowCreate(true)
            }}>
              <Plus size={16} aria-hidden="true" /> Tạo lớp học
            </button>
          </div>
        </form>

        {ready && <QueryState
          loading={classes.isPending}
          error={classes.error}
          retry={() => void classes.refetch()}
          skeleton={<TableSkeleton rows={6} cols={6} />}
        >
          {classes.data?.items.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Lớp học</th>
                    <th scope="col">Học kỳ</th>
                    <th scope="col">Giảng viên</th>
                    <th scope="col">Sĩ số</th>
                    <th scope="col">Đăng ký</th>
                    <th scope="col">Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {classes.data.items.map(course => (
                    <tr key={course.id}>
                      <th scope="row">
                        <Link to={{ pathname: `/classes/${course.id}`, search: semesterSearchParams('', semesterId).toString() }}>
                          <b className="font-mono-num">{course.code}</b>
                          <small>{course.name}</small>
                        </Link>
                      </th>
                      <td className="font-mono-num cell-nowrap">{course.semester}</td>
                      <td>{course.lecturerName}</td>
                      <td className="font-mono-num cell-nowrap">{course.memberCount}/{course.maxStudents ?? '—'}</td>
                      <td className="cell-nowrap"><ClassEnrollmentBadge visibility={course.effectiveVisibility} /></td>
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
        </QueryState>}
      </section>
      {showCreate && (
        <ClassForm
          onDismiss={() => setShowCreate(false)}
          onSaved={() => {
            setShowCreate(false)
            setMessage('Đã tạo lớp học.')
          }}
          onResolved={notice => {
            setShowCreate(false)
            setMessage(notice)
          }}
        />
      )}
    </div>
  )
}
