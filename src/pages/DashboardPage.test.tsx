import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import { getAttendanceByClass, getOverview, type AdminOverview } from '../services/dashboardService'
import { DashboardPage } from './DashboardPage'

vi.mock('../services/dashboardService', () => ({
  getOverview: vi.fn(),
  getAttendanceByClass: vi.fn(),
}))

const sampleOverview: AdminOverview = {
  userCount: 12,
  classCount: 3,
  assignmentCount: 4,
  submissionCount: 5,
  studentCount: 10,
  lecturerCount: 2,
  activeUserCount: 11,
  lockedUserCount: 1,
  activeClassCount: 2,
  archivedClassCount: 1,
  materialCount: 7,
  weeklyNewUsers: [
    { weekLabel: '26/10', count: 1 },
    { weekLabel: '02/11', count: 2 },
    { weekLabel: '09/11', count: 3 },
    { weekLabel: '16/11', count: 2 },
    { weekLabel: '23/11', count: 1 },
    { weekLabel: '30/11', count: 3 },
  ],
  weeklyActivities: [
    { weekLabel: '26/10', count: 2 },
    { weekLabel: '02/11', count: 4 },
    { weekLabel: '09/11', count: 3 },
    { weekLabel: '16/11', count: 5 },
    { weekLabel: '23/11', count: 2 },
    { weekLabel: '30/11', count: 6 },
  ],
  overallAttendanceRate: 84.5,
  overallPresentCount: 169,
  overallExpectedCount: 200,
  closedSessionCount: 8,
  openSessionCount: 1,
  attendanceTrend: [
    { date: '2026-11-29', sessionCount: 1, presentCount: 18, expectedCount: 20, attendanceRate: 90.0 },
    { date: '2026-11-30', sessionCount: 2, presentCount: 32, expectedCount: 40, attendanceRate: 80.0 },
  ],
  scheduleHeatmap: [
    { dayOfWeek: 1, slot: 1, classCount: 2 },
    { dayOfWeek: 7, slot: 5, classCount: 1 },
  ],
  expectedSubmissionCount: 40,
  enrolledSubmittedCount: 30,
  onTimeSubmittedCount: 26,
  lateSubmittedCount: 4,
  submissionRate: 75.0,
  gradedFileSubmissionCount: 4,
  ungradedSubmissionCount: 1,
  directGradedCount: 2,
  gradingRate: 80.0,
  recentSessions: [
    {
      sessionId: 'sess-1',
      classId: 'one',
      classCode: 'NT118',
      className: 'Phát triển ứng dụng',
      lecturerName: 'TS. Minh An',
      status: 'OPEN',
      createdAt: '2026-11-30T08:00:00Z',
      closedAt: null,
      presentCount: 18,
      expectedCount: 20,
      attendanceRate: 90.0,
    },
  ],
  lowAttendanceClassCount: 1,
  lowAttendanceClasses: [
    {
      classId: 'two',
      classCode: 'SE104',
      className: 'Nhập môn CNPM',
      lecturerName: 'ThS. Lan',
      closedSessionCount: 10,
      presentCount: 7999,
      expectedCount: 10000,
      attendanceRate: 80.0,
      absenceRate: 20.0,
    },
  ],
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(getOverview).mockResolvedValue(sampleOverview)
  vi.mocked(getAttendanceByClass).mockResolvedValue({
    page: 0,
    size: 10,
    totalElements: 1,
    availableSemesters: ['HK1', 'HK2'],
    items: [
      {
        classId: 'one',
        classCode: 'NT118',
        className: 'Phát triển ứng dụng',
        closedSessionCount: 0,
        presentCount: 0,
        expectedCount: 0,
        attendanceRate: null,
      },
    ],
  })
})

function renderDashboard() {
  return render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <DashboardPage />
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

it('hiển thị số liệu và trạng thái chưa có chuyên cần theo lớp', async () => {
  renderDashboard()

  expect(await screen.findByText('12')).toBeInTheDocument()
  expect(await screen.findByText('Chưa có dữ liệu')).toBeInTheDocument()
  expect(screen.getAllByRole('link', { name: /NT118/ })[0]).toHaveAttribute('href', '/classes/one')
  expect(getOverview).toHaveBeenCalled()
  expect(getAttendanceByClass).toHaveBeenCalledWith({ semester: '', page: 0, size: 10 }, expect.any(AbortSignal))
})

it('hiển thị DashboardSkeleton khi đang tải và render đầy đủ Bento cards khi có dữ liệu', async () => {
  let resolveOverview!: (val: AdminOverview) => void
  vi.mocked(getOverview).mockReturnValueOnce(new Promise(res => { resolveOverview = res }))

  renderDashboard()
  expect(screen.getByRole('status', { name: 'Đang tải dữ liệu' })).toHaveAttribute('aria-busy', 'true')

  resolveOverview(sampleOverview)

  expect(await screen.findByText('84,5%')).toBeInTheDocument()
  expect(screen.getByText('75%')).toBeInTheDocument()
  expect(screen.getByText('80%')).toBeInTheDocument()
  expect(screen.getByText(/1 bài chờ chấm/)).toBeInTheDocument()
  expect(screen.getByText(/2 lượt chấm trực tiếp/)).toBeInTheDocument()
  expect(screen.getByText('LIVE')).toBeInTheDocument()

  // Heatmap T2..CN labels
  for (const label of ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']) {
    expect(screen.getByText(label)).toBeInTheDocument()
  }

  // Low attendance alert showing raw ratio 2001/10000 alongside rounded 20%
  expect(screen.getByRole('link', { name: /SE104/ })).toHaveAttribute('href', '/classes/two')
  expect(screen.getByText(/2\.001\/10\.000|2001\/10000/)).toBeInTheDocument()
})

it('đồng bộ lọc học kỳ cho cả overview và attendance-by-class', async () => {
  const actor = userEvent.setup()
  renderDashboard()

  await screen.findByText('12')
  const select = screen.getByRole('combobox', { name: 'Học kỳ' })
  await actor.click(select)
  await actor.click(screen.getByRole('option', { name: 'HK1' }))

  expect(getOverview).toHaveBeenCalledWith('HK1', expect.any(AbortSignal))
  expect(getAttendanceByClass).toHaveBeenCalledWith({ semester: 'HK1', page: 0, size: 10 }, expect.any(AbortSignal))
})

it('hỗ trợ bàn phím ArrowRight trên tab biểu đồ AttendanceAnalyticsCard và gắn role tabpanel', async () => {
  const actor = userEvent.setup()
  renderDashboard()

  const trendTab = await screen.findByRole('tab', { name: 'Xu hướng 14 ngày' })
  const byClassTab = screen.getByRole('tab', { name: 'Theo lớp' })
  expect(trendTab).toHaveAttribute('tabindex', '0')
  expect(byClassTab).toHaveAttribute('tabindex', '-1')

  trendTab.focus()
  await actor.keyboard('{ArrowRight}')

  expect(byClassTab).toHaveFocus()
  expect(byClassTab).toHaveAttribute('aria-selected', 'true')
  expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', byClassTab.id)
})
