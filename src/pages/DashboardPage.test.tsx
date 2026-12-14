import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation, useNavigationType } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import { getAttendanceByClass, getOverview, type AdminOverview } from '../services/dashboardService'
import { classAttendanceSummary } from '../test/attendanceFixtures'
import { DashboardPage } from './DashboardPage'
import { listSemesters } from '../services/semesterService'
import { FIRST_SEMESTER_ID, SECOND_SEMESTER_ID, semesterFixture } from '../test/semesterFixtures'

vi.mock('../services/semesterService', () => ({ listSemesters: vi.fn() }))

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
  closedSessionCount: 5,
  attendanceSummary: classAttendanceSummary,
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
      attendanceSummary: classAttendanceSummary,
    },
  ],
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(listSemesters).mockResolvedValue([semesterFixture(FIRST_SEMESTER_ID, 'HK1'), semesterFixture(SECOND_SEMESTER_ID, 'HK2', '2026-10-01')])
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

function UrlProbe() {
  return <div data-testid="dashboard-location">{useNavigationType()} {useLocation().search}</div>
}

function renderDashboard(entry = '/') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <DashboardPage />
        <UrlProbe />
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

it('hiển thị số liệu và trạng thái chưa có chuyên cần theo lớp', async () => {
  renderDashboard()

  expect(await screen.findByText('12')).toBeInTheDocument()
  expect(await screen.findByText('—')).toBeInTheDocument()
  expect(screen.getAllByRole('link', { name: /NT118/ })[0]).toHaveAttribute('href', '/classes/one')
  expect(getOverview).toHaveBeenCalled()
  expect(getAttendanceByClass).toHaveBeenCalledWith({ semesterId: undefined, page: 0, size: 10 }, expect.any(AbortSignal))
})

it('hiển thị DashboardSkeleton khi đang tải và render đầy đủ Bento cards khi có dữ liệu', async () => {
  let resolveOverview!: (val: AdminOverview) => void
  vi.mocked(getOverview).mockReturnValueOnce(new Promise(res => { resolveOverview = res }))

  renderDashboard()
  expect(screen.getByRole('status', { name: 'Đang tải dữ liệu' })).toHaveAttribute('aria-busy', 'true')

  resolveOverview(sampleOverview)

  expect(await screen.findByText('57,1%')).toBeInTheDocument()
  const gauge = within(screen.getByRole('heading', { name: 'Chuyên cần toàn trường' }).closest('article')!)
  expect(gauge.getByText('140')).toBeVisible()
  expect(gauge.getByText('80')).toBeVisible()
  expect(gauge.getByText('5')).toBeVisible()
  expect(gauge.queryByText(/Tính trên/)).not.toBeInTheDocument()
  expect(screen.getByText('90%')).toBeVisible()
  expect(screen.getByText('18/20')).toBeVisible()
  expect(screen.getByText('75%')).toBeInTheDocument()
  expect(screen.getByText('80%')).toBeInTheDocument()
  expect(screen.getByText(/1 bài chờ chấm/)).toBeInTheDocument()
  expect(screen.getByText(/2 lượt chấm trực tiếp/)).toBeInTheDocument()
  expect(screen.getByText('LIVE')).toBeInTheDocument()

  // Heatmap T2..CN labels
  for (const label of ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']) {
    expect(screen.getByText(label)).toBeInTheDocument()
  }

  expect(screen.getByRole('link', { name: /SE104/ })).toHaveAttribute('href', '/classes/two')
  expect(screen.getByText('Vắng 20,5%')).toBeVisible()
  expect(screen.getByText('41/200 lượt')).toBeVisible()
  expect(screen.getByText(/lượt vắng đã ghi nhận.*lượt dự kiến cả khóa/i)).toBeVisible()
})

it('dùng ngày học đã đổi lịch và thể hiện buổi chưa điểm danh trên xu hướng', async () => {
  const makeupDay = {
    date: '2026-11-30',
    sessionCount: 0,
    presentCount: 0,
    expectedCount: 0,
    attendanceRate: null,
    attendanceSummary: {
      plannedLessonCount: 1,
      completedLessonCount: 1,
      closedSessionCount: 0,
      presentCount: 0,
      expectedCount: 20,
      recordedAbsentCount: 0,
      plannedExpectedCount: 20,
      rate: 0,
    },
  }
  vi.mocked(getOverview).mockResolvedValue({
    ...sampleOverview,
    attendanceTrend: [makeupDay],
  })

  renderDashboard()

  const chart = await screen.findByRole('img', { name: 'Biểu đồ xu hướng chuyên cần 14 ngày' })
  expect(within(chart).queryByText(/Chưa có/)).not.toBeInTheDocument()
})

it('hiển thị chuyên cần theo lớp từ summary, phân biệt không có lượt có mặt và chưa có số liệu', async () => {
  const actor = userEvent.setup()
  const row = {
    classId: 'one',
    classCode: 'NT118',
    className: 'Đã học',
    closedSessionCount: 5,
    presentCount: 80,
    expectedCount: 100,
    attendanceRate: 80,
    attendanceSummary: classAttendanceSummary,
  }
  const unmarked = {
    ...row,
    classId: 'unmarked',
    classCode: 'SE101',
    className: 'Chưa điểm danh',
    attendanceSummary: {
      ...classAttendanceSummary,
      closedSessionCount: 0,
      presentCount: 0,
      recordedAbsentCount: 0,
      rate: 0,
    },
  }
  const upcoming = {
    ...row,
    classId: 'upcoming',
    classCode: 'SE102',
    className: 'Chưa học',
    attendanceSummary: {
      ...unmarked.attendanceSummary,
      completedLessonCount: 0,
      expectedCount: 0,
      rate: null,
    },
  }
  const legacy = {
    ...row,
    classId: 'legacy',
    classCode: 'SE103',
    className: 'Phản hồi cũ',
    attendanceSummary: undefined,
  }
  vi.mocked(getAttendanceByClass).mockResolvedValue({
    page: 0,
    size: 10,
    totalElements: 4,
    availableSemesters: ['HK1'],
    items: [row, unmarked, upcoming, legacy],
  })

  renderDashboard()

  for (const [className, expected] of [
    ['Đã học', '57,1%'],
    ['Chưa điểm danh', '0%'],
    ['Chưa học', '—'],
    ['Phản hồi cũ', '—'],
  ]) {
    const link = await screen.findByRole('link', { name: new RegExp(className) })
    expect(within(link.closest('li')!).getByText(expected)).toBeVisible()
  }
  await actor.click(screen.getByRole('tab', { name: 'Theo lớp' }))
  expect(await screen.findByRole('img', { name: 'Biểu đồ tỷ lệ chuyên cần theo lớp' })).toBeVisible()
})

it.each([false, true])('không xác nhận cảnh báo dashboard từ API cũ khi có hàng là %s', async hasRows => {
  vi.mocked(getOverview).mockResolvedValue({
    ...sampleOverview,
    attendanceSummary: undefined,
    lowAttendanceClassCount: hasRows ? 5 : 0,
    lowAttendanceClasses: hasRows
      ? sampleOverview.lowAttendanceClasses.map(item => ({ ...item, attendanceSummary: undefined }))
      : [],
  })

  renderDashboard()

  expect(await screen.findByText('Chưa đủ dữ liệu để xác định cảnh báo vắng cả khóa.')).toBeVisible()
  expect(screen.queryByRole('link', { name: /Xem lớp SE104/ })).not.toBeInTheDocument()
  expect(screen.queryByText('5 lớp')).not.toBeInTheDocument()
  expect(screen.queryByText(/Không có lớp hoạt động nào vắng/i)).not.toBeInTheDocument()
})

it('dùng dấu gạch cho chuyên cần tổng khi API cũ chưa gửi summary', async () => {
  vi.mocked(getOverview).mockResolvedValue({ ...sampleOverview, attendanceSummary: undefined })

  renderDashboard()

  const heading = await screen.findByRole('heading', { name: 'Chuyên cần toàn trường' })
  const gauge = within(heading.closest('article')!)
  expect(gauge.getAllByText('—')).toHaveLength(3)
  expect(gauge.getByText('5')).toBeVisible()
})

it('đồng bộ lọc học kỳ cho cả overview và attendance-by-class', async () => {
  const actor = userEvent.setup()
  renderDashboard()

  await screen.findByText('12')
  const select = screen.getByRole('combobox', { name: 'Học kỳ' })
  await actor.click(select)
  await actor.click(screen.getByRole('option', { name: 'HK1' }))

  expect(getOverview).toHaveBeenCalledWith(FIRST_SEMESTER_ID, expect.any(AbortSignal))
  expect(getAttendanceByClass).toHaveBeenCalledWith({ semesterId: FIRST_SEMESTER_ID, page: 0, size: 10 }, expect.any(AbortSignal))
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

it('phân giải tên cũ theo danh mục rồi thay URL, giữ các tham số còn lại', async () => {
  renderDashboard('/?semester=%20hk1%28%20%29%09&source=old')
  expect(getOverview).not.toHaveBeenCalled()
  expect(getAttendanceByClass).not.toHaveBeenCalled()
  expect(await screen.findByText('12')).toBeInTheDocument()
  await waitFor(() => expect(screen.getByTestId('dashboard-location')).toHaveTextContent(
    `REPLACE ?source=old&semesterId=${FIRST_SEMESTER_ID}`,
  ))
  expect(getOverview).toHaveBeenCalledWith(FIRST_SEMESTER_ID, expect.any(AbortSignal))
})

it('ưu tiên UUID, đọc nhãn đã đổi và giữ UUID ở liên kết điểm danh', async () => {
  vi.mocked(listSemesters).mockResolvedValue([
    semesterFixture(FIRST_SEMESTER_ID, 'Tên cũ'),
    semesterFixture(SECOND_SEMESTER_ID, 'Tên mới', '2026-12-01'),
  ])
  const actor = userEvent.setup()
  renderDashboard(`/?semesterId=${SECOND_SEMESTER_ID}&semester=Tên+cũ`)

  expect(await screen.findByText('12')).toBeInTheDocument()
  expect(getOverview).toHaveBeenCalledWith(SECOND_SEMESTER_ID, expect.any(AbortSignal))
  expect(getAttendanceByClass).toHaveBeenCalledWith({ semesterId: SECOND_SEMESTER_ID, page: 0, size: 10 }, expect.any(AbortSignal))
  await waitFor(() => expect(screen.getByTestId('dashboard-location')).not.toHaveTextContent('semester='))
  expect(screen.getByRole('combobox', { name: 'Học kỳ' })).toHaveTextContent('Tên mới')
  expect(screen.getByRole('link', { name: /Xem.*cảnh báo/i })).toHaveAttribute(
    'href', `/attendance?tab=alerts&semesterId=${SECOND_SEMESTER_ID}`,
  )
  await actor.click(screen.getByRole('combobox', { name: 'Học kỳ' }))
  expect(screen.getAllByRole('option').map(option => option.textContent)).toEqual(['Tất cả học kỳ', 'Tên mới', 'Tên cũ'])
})

it('bỏ kết quả về trễ của học kỳ trước sau khi đổi bộ lọc', async () => {
  const actor = userEvent.setup()
  let finishFirst!: (data: AdminOverview) => void
  vi.mocked(getOverview).mockImplementation(id => id === FIRST_SEMESTER_ID
    ? new Promise(resolve => { finishFirst = resolve })
    : Promise.resolve({ ...sampleOverview, userCount: 38 }))
  renderDashboard(`/?semesterId=${FIRST_SEMESTER_ID}`)
  await waitFor(() => expect(getOverview).toHaveBeenCalledWith(FIRST_SEMESTER_ID, expect.any(AbortSignal)))

  await actor.click(screen.getByRole('combobox', { name: 'Học kỳ' }))
  await actor.click(await screen.findByRole('option', { name: 'HK2' }))
  expect(await screen.findByText('38')).toBeInTheDocument()

  await act(async () => finishFirst({ ...sampleOverview, userCount: 97 }))
  expect(screen.queryByText('97')).not.toBeInTheDocument()
  expect(screen.getByText('38')).toBeInTheDocument()
})
