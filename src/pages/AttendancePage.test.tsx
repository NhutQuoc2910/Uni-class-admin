import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'
import { Link, MemoryRouter, useLocation, useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import {
  closeAttendanceSession,
  getAttendanceSessionDetail,
  getAttendanceSummary,
  listAttendanceSessions,
  listClassAbsenceAlerts,
  listStudentAbsenceAlerts,
  type AdminAttendanceSessionDetail,
  type AdminAttendanceSessionItem,
  type AdminAttendanceSummary,
} from '../services/attendanceService'
import { downloadAdminCsv } from '../services/exportService'
import { setSession } from '../services/session'
import { AttendancePage } from './AttendancePage'
import { listSemesters } from '../services/semesterService'
import { FIRST_SEMESTER_ID, SECOND_SEMESTER_ID, semesterFixture } from '../test/semesterFixtures'

vi.mock('../services/semesterService', () => ({ listSemesters: vi.fn() }))

vi.mock('../services/attendanceService', () => ({
  getAttendanceSummary: vi.fn(),
  listAttendanceSessions: vi.fn(),
  getAttendanceSessionDetail: vi.fn(),
  closeAttendanceSession: vi.fn(),
  listClassAbsenceAlerts: vi.fn(),
  listStudentAbsenceAlerts: vi.fn(),
}))

vi.mock('../services/exportService', () => ({
  downloadAdminCsv: vi.fn(),
}))

const openSession: AdminAttendanceSessionItem = {
  sessionId: 'sess-open',
  classId: 'class-1',
  classCode: 'NT118',
  className: 'Phát triển ứng dụng',
  semester: 'HK1',
  lecturerName: 'TS. Minh An',
  status: 'OPEN',
  createdAt: '2026-11-30T08:00:00Z',
  closedAt: null,
  presentCount: 1,
  expectedCount: 2,
  attendanceRate: 50.0,
  stale: true,
}

const closedSession: AdminAttendanceSessionItem = {
  sessionId: 'sess-closed',
  classId: 'class-1',
  classCode: 'NT118',
  className: 'Phát triển ứng dụng',
  semester: 'HK1',
  lecturerName: 'TS. Minh An',
  status: 'CLOSED',
  createdAt: '2026-11-29T08:00:00Z',
  closedAt: '2026-11-29T09:00:00Z',
  presentCount: 18,
  expectedCount: 20,
  attendanceRate: 90.0,
  stale: false,
}

const openSessionDetail: AdminAttendanceSessionDetail = {
  ...openSession,
  room: 'B3.04',
  absentCount: 1,
  wifiBssid: '00:11:22:33:44:55',
  latitude: 10.87,
  longitude: 106.8031,
  radiusMeters: 50,
  attendees: [
    {
      studentId: 'st-1',
      fullName: 'Nguyễn An',
      email: 'an@uniclass.app',
      studentCode: '24520001',
      joinedAt: '2026-11-01T00:00:00Z',
      status: 'PRESENT',
      scannedAt: '2026-11-30T08:05:00Z',
      deviceId: 'DEV-01',
      verifiedBssid: '00:11:22:33:44:55',
      distanceMeters: 4.2,
    },
    {
      studentId: 'st-2',
      fullName: 'Trần Bình',
      email: 'binh@uniclass.app',
      studentCode: null,
      joinedAt: '2026-11-01T00:00:00Z',
      status: 'ABSENT',
      scannedAt: null,
      deviceId: null,
      verifiedBssid: null,
      distanceMeters: null,
    },
  ],
}

const sampleSummary: AdminAttendanceSummary = {
  openSessionCount: 1,
  staleOpenSessionCount: 1,
  closedSessionCount: 4,
  overallPresentCount: 72,
  overallExpectedCount: 80,
  overallAttendanceRate: 90.0,
  lowAttendanceClassCount: 1,
  highAbsenceStudentCount: 1,
  availableSemesters: ['HK1', 'HK2'],
}

function renderAttendance(initialEntry = '/attendance') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <QueryClientProvider client={client}>
        <AttendancePage />
        <Link to="/attendance?tab=alerts">Mở cảnh báo qua URL</Link>
        <Link to="/attendance">Mở danh sách phiên qua URL</Link>
        <Link to="/attendance?semester=Khong-co">Mở học kỳ không khớp</Link>
        <LocationSearch />
      </QueryClientProvider>
    </MemoryRouter>,
  )
  return client
}

function LocationSearch() {
  return <output data-testid="attendance-search">{useLocation().search}</output>
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(listSemesters).mockResolvedValue([semesterFixture(FIRST_SEMESTER_ID, 'HK1'), semesterFixture(SECOND_SEMESTER_ID, 'HK2', '2026-10-01')])
  setSession({
    token: 'local-session',
    user: { id: 'admin', email: 'admin@uniclass.app', fullName: 'Quản trị', role: 'ROLE_ADMIN' },
  })
  vi.mocked(getAttendanceSummary).mockResolvedValue(sampleSummary)
  vi.mocked(listAttendanceSessions).mockImplementation(async filters => {
    if (filters.status === 'OPEN') {
      return { page: 0, size: 50, totalElements: 1, availableSemesters: ['HK1', 'HK2'], items: [openSession] }
    }
    return {
      page: 0,
      size: 20,
      totalElements: 2,
      availableSemesters: ['HK1', 'HK2'],
      items: [openSession, closedSession],
    }
  })
  vi.mocked(getAttendanceSessionDetail).mockResolvedValue(openSessionDetail)
  vi.mocked(listClassAbsenceAlerts).mockResolvedValue({
    page: 0,
    size: 20,
    totalElements: 1,
    availableSemesters: ['HK1', 'HK2'],
    items: [
      {
        classId: 'class-2',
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
  })
  vi.mocked(listStudentAbsenceAlerts).mockResolvedValue({
    page: 0,
    size: 20,
    totalElements: 1,
    availableSemesters: ['HK1', 'HK2'],
    items: [
      {
        studentId: 'st-2',
        fullName: 'Trần Bình',
        email: 'binh@uniclass.app',
        studentCode: '24520002',
        classId: 'class-2',
        classCode: 'SE104',
        className: 'Nhập môn CNPM',
        semester: 'HK1',
        presentCount: 7999,
        eligibleSessionCount: 10000,
        absentCount: 2001,
        absenceRate: 20.0,
      },
    ],
  })
})

afterEach(() => {
  vi.useRealTimers()
  setSession(null)
})

it('mở chi tiết phiên theo ID nhưng khóa đóng phiên và danh sách khi lỗi tải học kỳ', async () => {
  vi.mocked(listSemesters).mockRejectedValue(new Error('Lỗi danh mục học kỳ'))

  renderAttendance('/attendance?semester=HK1&sessionId=sess-open')

  const drawer = within(await screen.findByRole('dialog'))
  expect(await drawer.findByText('Nguyễn An')).toBeVisible()
  expect(drawer.getByRole('button', { name: 'Đóng phiên điểm danh' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Xuất CSV' })).toBeDisabled()
  expect(getAttendanceSessionDetail).toHaveBeenCalledWith('sess-open', expect.any(AbortSignal))
  expect(listAttendanceSessions).not.toHaveBeenCalled()
  expect(getAttendanceSummary).not.toHaveBeenCalled()
  expect(closeAttendanceSession).not.toHaveBeenCalled()
})

it('hiển thị bộ lọc và bảng LIVE trong lúc thống kê đang tải', async () => {
  let resolveSummary!: (val: AdminAttendanceSummary) => void
  vi.mocked(getAttendanceSummary).mockReturnValueOnce(new Promise(res => { resolveSummary = res }))

  renderAttendance()
  expect(screen.getByRole('combobox', { name: 'Trạng thái' })).toBeInTheDocument()
  expect(await screen.findByRole('cell', { name: /LIVE/ })).toBeInTheDocument()
  expect(screen.getAllByRole('table')).toHaveLength(1)

  resolveSummary(sampleSummary)
  expect(await screen.findByText('1 phiên đang mở')).toBeInTheDocument()
  expect(screen.getByText('4 phiên đã chốt')).toBeInTheDocument()
})

it('mở Drawer chi tiết phiên xác minh 3 lớp, lọc Có mặt/Vắng, bảo vệ Escape và đóng phiên làm mới toàn bộ cache', async () => {
  const actor = userEvent.setup()
  vi.mocked(closeAttendanceSession).mockResolvedValue({
    ...openSession,
    status: 'CLOSED',
    closedAt: '2026-11-30T10:00:00Z',
    stale: false,
  })
  const client = renderAttendance()
  const invalidateSpy = vi.spyOn(client, 'invalidateQueries')

  const liveRow = await screen.findByRole('row', { name: /LIVE/ })
  const detailBtn = within(liveRow).getByRole('button', { name: 'Chi tiết' })
  await actor.click(detailBtn)

  const drawer = await screen.findByRole('dialog', { name: /Chi tiết phiên điểm danh/i })
  expect(await within(drawer).findByText('00:11:22:33:44:55')).toBeInTheDocument()
  expect(within(drawer).getByText('Nguyễn An')).toBeInTheDocument()
  expect(within(drawer).getByText('Trần Bình')).toBeInTheDocument()
  expect(within(drawer).getByRole('button', { name: 'Đóng chi tiết phiên' })).toHaveFocus()

  await actor.click(within(drawer).getByRole('button', { name: /Vắng \(1\)/ }))
  expect(within(drawer).queryByText('Nguyễn An')).not.toBeInTheDocument()
  expect(within(drawer).getByText('Trần Bình')).toBeInTheDocument()

  await actor.click(within(drawer).getByRole('button', { name: 'Đóng phiên điểm danh' }))
  const confirm = screen.getByRole('dialog', { name: 'Đóng phiên điểm danh' })
  await actor.keyboard('{Escape}')
  expect(screen.getByRole('dialog', { name: /Chi tiết phiên điểm danh/i })).toBeInTheDocument()

  await actor.click(within(confirm).getByRole('button', { name: 'Xác nhận đóng phiên' }))
  await waitFor(() => expect(closeAttendanceSession).toHaveBeenCalledExactlyOnceWith('sess-open'))

  for (const key of [
    'attendance-summary',
    'attendance-sessions',
    'attendance-alerts',
    'overview',
    'class',
    'classes',
    'attendance',
  ]) {
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: [key] })
  }

  await actor.click(within(drawer).getByRole('button', { name: 'Đóng chi tiết phiên' }))
  await waitFor(() => expect(detailBtn).toHaveFocus())
})

it('tự động polling mỗi 15 giây cập nhật trạng thái LIVE trong bảng khi giảng viên đóng phiên trên Android và dừng poll Drawer khi CLOSED', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const actor = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })

  let closedOnBackend = false
  vi.mocked(getAttendanceSummary).mockImplementation(async () => ({
    ...sampleSummary,
    openSessionCount: closedOnBackend ? 0 : 1,
    staleOpenSessionCount: closedOnBackend ? 0 : 1,
  }))
  vi.mocked(listAttendanceSessions).mockImplementation(async filters => {
    if (filters.status === 'OPEN') {
      return {
        page: 0,
        size: 50,
        totalElements: closedOnBackend ? 0 : 1,
        availableSemesters: ['HK1'],
        items: closedOnBackend ? [] : [openSession],
      }
    }
    return {
      page: 0,
      size: 20,
      totalElements: 1,
      availableSemesters: ['HK1'],
      items: [closedOnBackend ? { ...openSession, status: 'CLOSED', stale: false } : openSession],
    }
  })
  vi.mocked(getAttendanceSessionDetail).mockImplementation(async () => ({
    ...openSessionDetail,
    status: closedOnBackend ? 'CLOSED' : 'OPEN',
    closedAt: closedOnBackend ? '2026-11-30T10:00:00Z' : null,
    stale: false,
  }))

  renderAttendance()

  const liveRow = await screen.findByRole('row', { name: /LIVE/ })
  await actor.click(within(liveRow).getByRole('button', { name: 'Chi tiết' }))
  await screen.findByText('00:11:22:33:44:55')
  const detailCallsAfterOpen = vi.mocked(getAttendanceSessionDetail).mock.calls.length

  // Lecturer closes session on Android -> next 15s polling cycle updates the LIVE row & updates Drawer to CLOSED
  closedOnBackend = true
  await act(async () => {
    await vi.advanceTimersByTimeAsync(15_100)
  })

  await waitFor(() => expect(screen.queryByRole('row', { name: /LIVE/ })).not.toBeInTheDocument())
  const detailCallsWhenClosed = vi.mocked(getAttendanceSessionDetail).mock.calls.length
  expect(detailCallsWhenClosed).toBeGreaterThan(detailCallsAfterOpen)

  // Once Drawer observes CLOSED, advancing another 15s does NOT poll Drawer detail again
  await act(async () => {
    await vi.advanceTimersByTimeAsync(15_100)
  })
  expect(vi.mocked(getAttendanceSessionDetail).mock.calls.length).toBe(detailCallsWhenClosed)
})

it('mở cảnh báo qua URL và đổi góc xem bằng bàn phím, giữ tỷ số gốc', async () => {
  const actor = userEvent.setup()
  renderAttendance()
  await screen.findByRole('table')
  await actor.click(screen.getByRole('link', { name: 'Mở cảnh báo qua URL' }))
  expect(await screen.findByRole('link', { name: /SE104/ })).toHaveAttribute('href', '/classes/class-2')
  expect(screen.getByText(/2\.001\/10\.000|2001\/10000/)).toBeInTheDocument()
  expect(screen.queryByRole('tablist')).not.toBeInTheDocument()

  const view = screen.getByRole('combobox', { name: 'Xem theo' })
  view.focus()
  await actor.keyboard('{Enter}{ArrowDown}{Enter}')
  expect(view).toHaveFocus()
  expect(await screen.findByText('Trần Bình')).toBeInTheDocument()
  expect(screen.getByText('24520002')).toBeInTheDocument()
  expect(screen.getByText(/7\.999\/10\.000|7999\/10000/)).toBeInTheDocument()
})

it('hiển thị nút tải lại trạng thái ngoài trang khi đóng từ dòng LIVE gặp 504 và chỉ mở khóa nút khi mọi truy vấn tải lại thành công', async () => {
  const actor = userEvent.setup()
  const timeoutFailure = new AxiosError('Gateway timeout')
  timeoutFailure.response = { status: 504, data: {} } as typeof timeoutFailure.response
  vi.mocked(closeAttendanceSession).mockRejectedValueOnce(timeoutFailure)

  renderAttendance()

  const liveRow = await screen.findByRole('row', { name: /LIVE/ })
  await actor.click(within(liveRow).getByRole('button', { name: 'Đóng phiên' }))
  const confirm = screen.getByRole('dialog', { name: 'Đóng phiên điểm danh' })
  await actor.click(within(confirm).getByRole('button', { name: 'Xác nhận đóng phiên' }))
  await within(confirm).findByRole('alert')

  await actor.click(within(confirm).getByRole('button', { name: 'Hủy' }))

  const reloadBtn = await screen.findByRole('button', { name: 'Tải lại trạng thái' })
  for (const btn of screen.getAllByRole('button', { name: 'Đóng phiên' })) {
    expect(btn).toBeDisabled()
  }

  // Simulate partial failure during reload -> buttons MUST stay disabled!
  vi.mocked(getAttendanceSummary).mockRejectedValueOnce(new Error('Network error'))
  await actor.click(reloadBtn)
  await waitFor(() => expect(getAttendanceSummary).toHaveBeenCalledTimes(2))
  for (const btn of screen.getAllByRole('button', { name: 'Đóng phiên' })) {
    expect(btn).toBeDisabled()
  }

  // Second reload succeeds for all queries -> buttons unlock!
  await actor.click(screen.getByRole('button', { name: 'Tải lại trạng thái' }))
  await waitFor(() => {
    for (const btn of screen.getAllByRole('button', { name: 'Đóng phiên' })) {
      expect(btn).toBeEnabled()
    }
  })
})

it('giữ khóa sau Back khi danh sách tải được nhưng chi tiết phiên đã gửi chưa xác minh được', async () => {
  const actor = userEvent.setup()
  const timeout = new AxiosError('Gateway timeout')
  timeout.response = { status: 504, data: {} } as typeof timeout.response
  vi.mocked(closeAttendanceSession).mockRejectedValueOnce(timeout)

  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } })
  let back!: () => void
  function HistoryControls() {
    const navigate = useNavigate()
    back = () => navigate(-1)
    return null
  }
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/attendance?classId=another', '/attendance?sessionId=sess-open']} initialIndex={1}>
        <HistoryControls />
        <AttendancePage />
      </MemoryRouter>
    </QueryClientProvider>,
  )

  const drawer = await screen.findByRole('dialog', { name: /Chi tiết phiên điểm danh/i })
  await actor.click(await within(drawer).findByRole('button', { name: 'Đóng phiên điểm danh' }))
  const confirm = screen.getByRole('dialog', { name: 'Đóng phiên điểm danh' })
  await actor.click(within(confirm).getByRole('button', { name: 'Xác nhận đóng phiên' }))
  const reload = await within(confirm).findByRole('button', { name: 'Tải lại trạng thái' })
  expect(closeAttendanceSession).toHaveBeenCalledExactlyOnceWith('sess-open')

  vi.mocked(listAttendanceSessions).mockResolvedValue({
    page: 0, size: 20, totalElements: 0, items: [], availableSemesters: [],
  })
  await act(async () => { back() })
  expect(screen.queryByRole('dialog', { name: /Chi tiết phiên điểm danh/i })).not.toBeInTheDocument()
  vi.mocked(getAttendanceSessionDetail).mockClear()
  vi.mocked(getAttendanceSessionDetail).mockRejectedValueOnce(new Error('Mất kết nối khi tải chi tiết'))

  await actor.click(reload)
  await waitFor(() => expect(getAttendanceSessionDetail).toHaveBeenCalledExactlyOnceWith('sess-open', expect.anything()))
  await waitFor(() => expect(reload).toBeEnabled())
  expect(screen.queryByText('Đã tải lại trạng thái điểm danh.')).not.toBeInTheDocument()

  vi.mocked(getAttendanceSessionDetail).mockResolvedValueOnce({ ...openSessionDetail, status: 'CLOSED' })
  await actor.click(reload)
  await screen.findByText('Đã tải lại trạng thái điểm danh.')
  expect(client.getQueryData<AdminAttendanceSessionDetail>(['attendance-session', 'sess-open'])?.status).toBe('CLOSED')
  expect(closeAttendanceSession).toHaveBeenCalledTimes(1)
})

it('làm mới cả danh sách và thống kê khi đối soát từ tab Cảnh báo', async () => {
  const actor = userEvent.setup()
  vi.mocked(closeAttendanceSession).mockRejectedValueOnce(new AxiosError('Timeout'))
  renderAttendance()

  const liveRow = await screen.findByRole('row', { name: /LIVE/ })
  await actor.click(within(liveRow).getByRole('button', { name: 'Đóng phiên' }))
  const confirm = within(screen.getByRole('dialog', { name: 'Đóng phiên điểm danh' }))
  await actor.click(confirm.getByRole('button', { name: 'Xác nhận đóng phiên' }))
  await confirm.findByRole('button', { name: 'Tải lại trạng thái' })
  await actor.click(confirm.getByRole('button', { name: 'Hủy' }))
  await actor.click(screen.getByRole('link', { name: 'Mở cảnh báo qua URL' }))
  await screen.findByRole('link', { name: /SE104/ })
  vi.mocked(getAttendanceSummary).mockClear()
  vi.mocked(listAttendanceSessions).mockClear()
  vi.mocked(listAttendanceSessions).mockRejectedValueOnce(new Error('Không tải được danh sách'))
  vi.mocked(getAttendanceSessionDetail).mockResolvedValue({ ...openSessionDetail, status: 'CLOSED' })

  await actor.click(screen.getByRole('button', { name: 'Tải lại trạng thái' }))
  await waitFor(() => expect(listAttendanceSessions).toHaveBeenCalledTimes(1))
  expect(getAttendanceSummary).toHaveBeenCalledTimes(1)
  expect(await screen.findByText(/Tải lại trạng thái chưa hoàn tất/)).toBeVisible()

  vi.mocked(listAttendanceSessions).mockResolvedValue({
    page: 0, size: 20, totalElements: 1, availableSemesters: ['HK1', 'HK2'],
    items: [{ ...openSession, status: 'CLOSED' }],
  })
  await actor.click(screen.getByRole('button', { name: 'Tải lại trạng thái' }))
  await screen.findByText('Đã tải lại trạng thái điểm danh.')

  vi.mocked(listAttendanceSessions).mockRejectedValue(new Error('Không tải được danh sách'))
  await actor.click(screen.getByRole('link', { name: 'Mở danh sách phiên qua URL' }))
  expect(await screen.findByRole('link', { name: 'NT118' })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Đóng phiên' })).not.toBeInTheDocument()
  expect(closeAttendanceSession).toHaveBeenCalledTimes(1)
})

it('đối soát phiên cụ thể dù URL học kỳ không khớp danh mục', async () => {
  const actor = userEvent.setup()
  vi.mocked(closeAttendanceSession).mockRejectedValueOnce(new AxiosError('Timeout'))
  renderAttendance()

  const liveRow = await screen.findByRole('row', { name: /LIVE/ })
  await actor.click(within(liveRow).getByRole('button', { name: 'Đóng phiên' }))
  const confirm = within(screen.getByRole('dialog', { name: 'Đóng phiên điểm danh' }))
  await actor.click(confirm.getByRole('button', { name: 'Xác nhận đóng phiên' }))
  await confirm.findByRole('button', { name: 'Tải lại trạng thái' })
  await actor.click(confirm.getByRole('button', { name: 'Hủy' }))
  await actor.click(screen.getByRole('link', { name: 'Mở học kỳ không khớp' }))
  await screen.findByText(/Vui lòng chọn lại học kỳ/)
  vi.mocked(getAttendanceSummary).mockClear()
  vi.mocked(listAttendanceSessions).mockClear()
  vi.mocked(getAttendanceSessionDetail).mockResolvedValue({ ...openSessionDetail, status: 'CLOSED' })

  await actor.click(screen.getByRole('button', { name: 'Tải lại trạng thái' }))
  await screen.findByText('Đã tải lại trạng thái điểm danh.')
  expect(getAttendanceSessionDetail).toHaveBeenCalledExactlyOnceWith('sess-open', expect.any(AbortSignal))
  expect(getAttendanceSummary).not.toHaveBeenCalled()
  expect(listAttendanceSessions).not.toHaveBeenCalled()
  expect(closeAttendanceSession).toHaveBeenCalledTimes(1)
})

it('hiển thị nút tải lại trạng thái ngay trong Drawer khi hủy hộp xác nhận sau lỗi 504', async () => {
  const actor = userEvent.setup()
  const timeoutFailure = new AxiosError('Gateway timeout')
  timeoutFailure.response = { status: 504, data: {} } as typeof timeoutFailure.response
  vi.mocked(closeAttendanceSession).mockRejectedValueOnce(timeoutFailure)

  renderAttendance()

  const liveRow = await screen.findByRole('row', { name: /LIVE/ })
  await actor.click(within(liveRow).getByRole('button', { name: 'Chi tiết' }))
  const drawer = await screen.findByRole('dialog', { name: /Chi tiết phiên điểm danh/i })
  await within(drawer).findByText('00:11:22:33:44:55')

  await actor.click(within(drawer).getByRole('button', { name: 'Đóng phiên điểm danh' }))
  const confirm = screen.getByRole('dialog', { name: 'Đóng phiên điểm danh' })
  await actor.click(within(confirm).getByRole('button', { name: 'Xác nhận đóng phiên' }))
  await within(confirm).findByRole('alert')

  await actor.click(within(confirm).getByRole('button', { name: 'Hủy' }))
  const inlineReload = await within(drawer).findByRole('button', { name: 'Tải lại trạng thái' })
  expect(within(drawer).getByRole('button', { name: 'Đóng phiên điểm danh' })).toBeDisabled()

  await actor.click(inlineReload)
  await waitFor(() => expect(within(drawer).getByRole('button', { name: 'Đóng phiên điểm danh' })).toBeEnabled())
})

it('xuất CSV đúng endpoint cho từng tab Phiên điểm danh, Cảnh báo lớp và Cảnh báo sinh viên', async () => {
  const actor = userEvent.setup()
  vi.mocked(downloadAdminCsv).mockResolvedValue('uniclass-attendance.csv')

  renderAttendance()
  await screen.findByRole('table')

  await actor.click(screen.getByRole('button', { name: /Xuất CSV/i }))
  expect(downloadAdminCsv).toHaveBeenCalledWith(expect.objectContaining({
    url: '/admin/exports/attendance-sessions',
  }))

  await actor.click(screen.getByRole('link', { name: 'Mở cảnh báo qua URL' }))
  await actor.click(screen.getByRole('button', { name: /Xuất CSV/i }))
  expect(downloadAdminCsv).toHaveBeenCalledWith(expect.objectContaining({
    url: '/admin/exports/attendance-alerts-classes',
  }))

  await actor.click(screen.getByRole('combobox', { name: 'Xem theo' }))
  await actor.click(screen.getByRole('option', { name: 'Sinh viên' }))
  await actor.click(screen.getByRole('button', { name: /Xuất CSV/i }))
  expect(downloadAdminCsv).toHaveBeenCalledWith(expect.objectContaining({
    url: '/admin/exports/attendance-alerts-students',
  }))
})

it('hiển thị bộ lọc Học kỳ trong thanh bộ lọc và lọc lại danh sách điểm danh khi đổi học kỳ', async () => {
  const actor = userEvent.setup()
  renderAttendance('/attendance?classId=class-1&semester=HK1')

  const list = screen.getByRole('region', { name: 'Danh sách phiên điểm danh' })
  await waitFor(() => expect(within(list).getByRole('combobox', { name: 'Học kỳ' })).toHaveTextContent('HK1'))

  await actor.click(screen.getByRole('combobox', { name: 'Học kỳ' }))
  await actor.click(screen.getByRole('option', { name: 'HK2' }))

  await waitFor(() => {
    expect(getAttendanceSummary).toHaveBeenCalledWith(SECOND_SEMESTER_ID, expect.any(AbortSignal))
    expect(listAttendanceSessions).toHaveBeenCalledWith(
      expect.objectContaining({ semesterId: SECOND_SEMESTER_ID, classId: 'class-1' }),
      expect.any(AbortSignal),
    )
  })
})

it('dùng danh mục học kỳ để lọc và xuất CSV cảnh báo lớp', async () => {
  const actor = userEvent.setup()
  vi.mocked(getAttendanceSummary).mockRejectedValue(new Error('Không tải được thống kê'))
  renderAttendance('/attendance?tab=alerts')
  await screen.findByRole('link', { name: 'SE104' })

  await actor.click(screen.getByRole('combobox', { name: 'Học kỳ' }))
  await actor.click(screen.getByRole('option', { name: 'HK2' }))
  await waitFor(() => expect(listClassAbsenceAlerts).toHaveBeenCalledWith(
    expect.objectContaining({ semesterId: SECOND_SEMESTER_ID }),
    expect.any(AbortSignal),
  ))
  await actor.click(screen.getByRole('button', { name: /Xuất CSV/i }))
  expect(downloadAdminCsv).toHaveBeenCalledWith(expect.objectContaining({
    url: '/admin/exports/attendance-alerts-classes',
    params: { semesterId: SECOND_SEMESTER_ID },
  }))
})

it('xóa lọc lớp trong cảnh báo sinh viên và giữ góc xem trên URL', async () => {
  const actor = userEvent.setup()
  renderAttendance('/attendance?tab=alerts&classId=class-2')
  expect(await screen.findByText('Trần Bình')).toBeInTheDocument()
  await actor.click(screen.getByRole('button', { name: 'Bỏ lọc lớp' }))

  expect(screen.getByRole('combobox', { name: 'Xem theo' })).toHaveTextContent('Sinh viên')
  const params = new URLSearchParams(screen.getByTestId('attendance-search').textContent ?? '')
  expect(params.has('classId')).toBe(false)
  expect(params.get('view')).toBe('students')
})


it('đặt lại trang và ẩn dữ liệu học kỳ trước trong lúc kỳ mới đang tải', async () => {
  const actor = userEvent.setup()
  vi.mocked(listAttendanceSessions).mockImplementation(filters => {
    if (filters.semesterId === SECOND_SEMESTER_ID) return new Promise(() => {})
    return Promise.resolve({
      page: filters.page ?? 0,
      size: 20,
      totalElements: 40,
      availableSemesters: [],
      items: [openSession],
    })
  })
  renderAttendance(`/attendance?semesterId=${FIRST_SEMESTER_ID}`)

  await actor.click(await screen.findByRole('button', { name: 'Trang sau' }))
  expect(await screen.findByText('Trang 2 / 2')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'NT118' })).toBeInTheDocument()
  await actor.click(screen.getByRole('combobox', { name: 'Học kỳ' }))
  await actor.click(screen.getByRole('option', { name: 'HK2' }))

  await waitFor(() => expect(listAttendanceSessions).toHaveBeenLastCalledWith(
    expect.objectContaining({ semesterId: SECOND_SEMESTER_ID, page: 0 }),
    expect.any(AbortSignal),
  ))
  expect(screen.queryByRole('link', { name: 'NT118' })).not.toBeInTheDocument()
  await actor.click(screen.getByRole('button', { name: /Xuất CSV/i }))
  expect(downloadAdminCsv).toHaveBeenCalledWith(expect.objectContaining({
    url: '/admin/exports/attendance-sessions',
    params: expect.objectContaining({ semesterId: SECOND_SEMESTER_ID }),
  }))
})

it('hiển thị chi tiết phiên GPS với tọa độ và bán kính', async () => {
  const actor = userEvent.setup()
  vi.mocked(getAttendanceSessionDetail).mockResolvedValue({ ...openSessionDetail, wifiBssid: null })
  renderAttendance()
  const liveRow = await screen.findByRole('row', { name: /LIVE/ })
  await actor.click(within(liveRow).getByRole('button', { name: 'Chi tiết' }))
  const drawer = await screen.findByRole('dialog', { name: /Chi tiết phiên điểm danh/i })
  expect(await within(drawer).findByText('Tọa độ GPS')).toBeInTheDocument()
  expect(within(drawer).getByText('Bán kính cho phép')).toBeInTheDocument()
  expect(within(drawer).queryByText('WiFi BSSID')).not.toBeInTheDocument()
})
