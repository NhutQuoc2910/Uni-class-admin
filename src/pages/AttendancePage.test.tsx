import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'
import { MemoryRouter } from 'react-router-dom'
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
      </QueryClientProvider>
    </MemoryRouter>,
  )
  return client
}

beforeEach(() => {
  vi.resetAllMocks()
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

it('hiển thị AttendancePageSkeleton khi đang tải rồi render KPI, thẻ LIVE và bảng phiên', async () => {
  let resolveSummary!: (val: AdminAttendanceSummary) => void
  vi.mocked(getAttendanceSummary).mockReturnValueOnce(new Promise(res => { resolveSummary = res }))

  renderAttendance()
  expect(screen.getByRole('status', { name: 'Đang tải dữ liệu' })).toHaveAttribute('aria-busy', 'true')

  resolveSummary(sampleSummary)

  expect((await screen.findAllByText('90%')).length).toBeGreaterThanOrEqual(1)
  expect(screen.getAllByText('Mở > 2 giờ').length).toBeGreaterThanOrEqual(1)
  expect(screen.getByText(/Tự cập nhật mỗi 15 giây/)).toBeInTheDocument()
  expect(screen.getAllByText('NT118').length).toBeGreaterThanOrEqual(1)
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

  const liveRegion = await screen.findByRole('region', { name: /Phiên QR đang mở/i })
  const detailBtn = within(liveRegion).getByRole('button', { name: 'Chi tiết' })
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
    'attendance-open-sessions',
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

it('tự động polling mỗi 15 giây làm biến mất thẻ LIVE khi giảng viên đóng phiên trên Android và dừng poll Drawer khi CLOSED', async () => {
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

  const liveRegion = await screen.findByRole('region', { name: /Phiên QR đang mở/i })
  await actor.click(within(liveRegion).getByRole('button', { name: 'Chi tiết' }))
  await screen.findByText('00:11:22:33:44:55')
  const detailCallsAfterOpen = vi.mocked(getAttendanceSessionDetail).mock.calls.length

  // Lecturer closes session on Android -> next 15s polling cycle removes LIVE card & updates Drawer to CLOSED
  closedOnBackend = true
  await act(async () => {
    await vi.advanceTimersByTimeAsync(15_100)
  })

  await waitFor(() => expect(screen.queryByRole('region', { name: /Phiên QR đang mở/i })).not.toBeInTheDocument())
  const detailCallsWhenClosed = vi.mocked(getAttendanceSessionDetail).mock.calls.length
  expect(detailCallsWhenClosed).toBeGreaterThan(detailCallsAfterOpen)

  // Once Drawer observes CLOSED, advancing another 15s does NOT poll Drawer detail again
  await act(async () => {
    await vi.advanceTimersByTimeAsync(15_100)
  })
  expect(vi.mocked(getAttendanceSessionDetail).mock.calls.length).toBe(detailCallsWhenClosed)
})

it('chuyển Tab Cảnh báo vắng > 20% (Theo lớp / Theo sinh viên) bằng bàn phím và hiển thị tỷ số gốc', async () => {
  const actor = userEvent.setup()
  renderAttendance()

  const sessionsTab = await screen.findByRole('tab', { name: /Phiên điểm danh/i })
  const alertsTab = screen.getByRole('tab', { name: /Cảnh báo vắng > 20%/i })

  sessionsTab.focus()
  await actor.keyboard('{ArrowRight}')

  expect(alertsTab).toHaveFocus()
  expect(alertsTab).toHaveAttribute('aria-selected', 'true')
  expect(await screen.findByRole('link', { name: /SE104/ })).toHaveAttribute('href', '/classes/class-2')
  expect(screen.getByText(/2\.001\/10\.000|2001\/10000/)).toBeInTheDocument()

  const studentSubTab = screen.getByRole('tab', { name: /Theo sinh viên/i })
  const classSubTab = screen.getByRole('tab', { name: /Theo lớp/i })
  classSubTab.focus()
  await actor.keyboard('{ArrowRight}')

  expect(studentSubTab).toHaveFocus()
  expect(studentSubTab).toHaveAttribute('aria-selected', 'true')
  expect(await screen.findByText('Trần Bình')).toBeInTheDocument()
  expect(screen.getByText('24520002')).toBeInTheDocument()
  expect(screen.getByText(/7\.999\/10\.000|7999\/10000/)).toBeInTheDocument()
})

it('hiển thị nút tải lại trạng thái ngoài trang khi đóng từ thẻ LIVE gặp 504 và chỉ mở khóa nút khi mọi truy vấn tải lại thành công', async () => {
  const actor = userEvent.setup()
  const timeoutFailure = new AxiosError('Gateway timeout')
  timeoutFailure.response = { status: 504, data: {} } as typeof timeoutFailure.response
  vi.mocked(closeAttendanceSession).mockRejectedValueOnce(timeoutFailure)

  renderAttendance()

  const liveRegion = await screen.findByRole('region', { name: /Phiên QR đang mở/i })
  await actor.click(within(liveRegion).getByRole('button', { name: 'Đóng phiên' }))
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

it('hiển thị nút tải lại trạng thái ngay trong Drawer khi hủy hộp xác nhận sau lỗi 504', async () => {
  const actor = userEvent.setup()
  const timeoutFailure = new AxiosError('Gateway timeout')
  timeoutFailure.response = { status: 504, data: {} } as typeof timeoutFailure.response
  vi.mocked(closeAttendanceSession).mockRejectedValueOnce(timeoutFailure)

  renderAttendance()

  const liveRegion = await screen.findByRole('region', { name: /Phiên QR đang mở/i })
  await actor.click(within(liveRegion).getByRole('button', { name: 'Chi tiết' }))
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

it('xuất CSV đúng endpoint cho từng tab Phiên QR, Cảnh báo lớp và Cảnh báo sinh viên', async () => {
  const actor = userEvent.setup()
  vi.mocked(downloadAdminCsv).mockResolvedValue('uniclass-attendance.csv')

  renderAttendance()
  await screen.findByRole('region', { name: /Phiên QR đang mở/i })

  await actor.click(screen.getByRole('button', { name: /Xuất CSV/i }))
  expect(downloadAdminCsv).toHaveBeenCalledWith(expect.objectContaining({
    url: '/admin/exports/attendance-sessions',
  }))

  await actor.click(screen.getByRole('tab', { name: /Cảnh báo vắng/i }))
  await actor.click(screen.getByRole('button', { name: /Xuất CSV/i }))
  expect(downloadAdminCsv).toHaveBeenCalledWith(expect.objectContaining({
    url: '/admin/exports/attendance-alerts-classes',
  }))

  await actor.click(screen.getByRole('tab', { name: /Theo sinh viên/i }))
  await actor.click(screen.getByRole('button', { name: /Xuất CSV/i }))
  expect(downloadAdminCsv).toHaveBeenCalledWith(expect.objectContaining({
    url: '/admin/exports/attendance-alerts-students',
  }))
})
