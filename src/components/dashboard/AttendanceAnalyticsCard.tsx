import { lazy, Suspense, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { SemesterPage } from '../../services/api'
import type { AttendanceRow, DailyAttendancePoint } from '../../services/dashboardService'
import { Pagination } from '../common/Pagination'
import { QueryState } from '../common/QueryState'
import { SemesterFilter } from '../common/SemesterFilter'
import { TableSkeleton } from '../common/Skeleton'

const AttendanceChart = lazy(() => import('./AttendanceChart'))
const number = new Intl.NumberFormat('vi-VN')

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-')
  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : isoDate
}

export function AttendanceAnalyticsCard({
  trend,
  semester,
  onSemesterChange,
  attendanceData,
  attendanceLoading,
  attendanceError,
  onRetryAttendance,
  onPageChange,
}: {
  trend: DailyAttendancePoint[]
  semester: string
  onSemesterChange: (value: string) => void
  attendanceData?: SemesterPage<AttendanceRow>
  attendanceLoading: boolean
  attendanceError: unknown
  onRetryAttendance: () => void
  onPageChange: (page: number) => void
}) {
  const [chartTab, setChartTab] = useState<'trend' | 'byClass'>('trend')
  const tabsBaseId = useId()
  const gradientId = tabsBaseId.replace(/:/g, '')
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const chartTabs: Array<{ id: 'trend' | 'byClass'; label: string }> = [
    { id: 'trend', label: 'Xu hướng 14 ngày' },
    { id: 'byClass', label: 'Theo lớp' },
  ]

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % chartTabs.length
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + chartTabs.length) % chartTabs.length
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = chartTabs.length - 1
    if (nextIndex === null) return

    event.preventDefault()
    setChartTab(chartTabs[nextIndex].id)
    tabRefs.current[nextIndex]?.focus()
  }

  const rows = attendanceData?.items ?? []
  const measured = rows.filter(row => row.attendanceRate !== null)
  const trendChartData = trend.map(point => ({
    ...point,
    shortDate: formatShortDate(point.date),
  }))

  return (
    <section className="bento-card overflow-hidden min-w-0" aria-labelledby="attendance-title">
      <div className="section-heading">
        <div className="min-w-0">
          <h2 id="attendance-title">Phân tích chuyên cần</h2>
          <p>Xu hướng 14 ngày gần nhất và tỷ lệ có mặt theo từng lớp.</p>
        </div>

        <div className="flex flex-wrap items-end gap-2.5 min-w-0">
          <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1" role="tablist" aria-label="Chế độ biểu đồ chuyên cần">
            {chartTabs.map((tab, index) => {
              const selected = chartTab === tab.id
              return (
                <button
                  key={tab.id}
                  ref={el => { tabRefs.current[index] = el }}
                  id={`${tabsBaseId}-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`${tabsBaseId}-panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setChartTab(tab.id)}
                  onKeyDown={event => handleTabKeyDown(event, index)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                    selected
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          <SemesterFilter
            semesters={attendanceData?.availableSemesters ?? []}
            value={semester}
            onChange={onSemesterChange}
          />
        </div>
      </div>

      <div
        role="tabpanel"
        id={`${tabsBaseId}-panel-${chartTab}`}
        aria-labelledby={`${tabsBaseId}-tab-${chartTab}`}
        tabIndex={0}
      >
        {chartTab === 'trend' ? (
          <div className="p-4" aria-label="Biểu đồ xu hướng chuyên cần 14 ngày" role="img">
            {trendChartData.some(item => item.attendanceRate !== null) ? (
              <ResponsiveContainer width="100%" height={230}>
                <AreaChart data={trendChartData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--accent-primary)" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="var(--accent-primary)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                  <XAxis dataKey="shortDate" fontSize={11} tick={{ fill: 'var(--text-secondary)' }} />
                  <YAxis domain={[0, 100]} tickFormatter={v => `${v}%`} fontSize={11} tick={{ fill: 'var(--text-secondary)' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      borderRadius: '10px',
                      color: 'var(--text-primary)',
                    }}
                    formatter={value => [value === null || value === undefined ? 'Chưa có dữ liệu' : `${number.format(Number(value))}%`, 'Chuyên cần']}
                  />
                  <Area
                    type="monotone"
                    dataKey="attendanceRate"
                    stroke="var(--accent-primary)"
                    strokeWidth={2.5}
                    fill={`url(#${gradientId})`}
                    connectNulls
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <p className="notice">Chưa có phiên điểm danh đã chốt trong 14 ngày gần nhất.</p>
            )}
          </div>
        ) : (
          measured.length > 0 ? (
            <Suspense fallback={<TableSkeleton rows={4} cols={2} />}>
              <AttendanceChart rows={measured} />
            </Suspense>
          ) : (
            <p className="notice">Chưa có dữ liệu chuyên cần theo lớp để vẽ biểu đồ.</p>
          )
        )}
      </div>

      <div className="border-t border-[var(--border-subtle)]">
        <QueryState
          loading={attendanceLoading}
          error={attendanceError}
          retry={onRetryAttendance}
          skeleton={<TableSkeleton rows={4} cols={3} />}
        >
          {rows.length === 0 ? (
            <p className="notice">Chưa có lớp học phù hợp.</p>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)] px-5">
              {rows.map(row => (
                <li key={row.classId} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <Link to={`/classes/${row.classId}`} className="min-w-0 hover:underline">
                    <b className="font-mono-num text-[var(--text-primary)]">{row.classCode}</b>{' '}
                    <span className="text-[var(--text-secondary)]">{row.className}</span>
                  </Link>
                  <span className="font-mono-num shrink-0 font-bold text-[var(--text-primary)]">
                    {row.attendanceRate === null ? 'Chưa có dữ liệu' : `${number.format(row.attendanceRate)}%`}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {attendanceData && <Pagination data={attendanceData} onPage={onPageChange} />}
        </QueryState>
      </div>
    </section>
  )
}
