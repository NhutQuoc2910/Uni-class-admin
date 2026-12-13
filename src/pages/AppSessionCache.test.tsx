import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { App } from '../App'
import {
  closeAttendanceSession,
  getAttendanceSessionDetail,
  getAttendanceSummary,
  listAttendanceSessions,
  listClassAbsenceAlerts,
  listStudentAbsenceAlerts,
  type AdminAttendanceSessionItem,
} from '../services/attendanceService'
import { archiveClass, getClassDetail, type AdminClass } from '../services/classService'
import { downloadAdminCsv } from '../services/exportService'
import { setSession } from '../services/session'
import {
  getUserDetail,
  listUsers,
  setUserStatus,
  type AdminUser,
  type AdminUserDetail,
} from '../services/userService'

vi.mock('../services/classService', () => ({
  archiveClass: vi.fn(),
  getClassDetail: vi.fn(),
  listClasses: vi.fn(),
  restoreClass: vi.fn(),
}))

vi.mock('../services/userService', () => ({
  listUsers: vi.fn(),
  getUserDetail: vi.fn(),
  setUserStatus: vi.fn(),
}))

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

vi.mock('../services/searchService', { spy: true })

const classEnrollment = {
  semesterId: 'hk1',
  lecturerId: 'lecturer',
  room: null,
  maxStudents: 60,
  effectiveVisibility: 'PRIVATE',
  visibilityOverride: 'AUTO',
  enrollmentOpenAt: null,
  enrollmentCloseAt: null,
  inheritsSemesterWindow: true,
} as const

afterEach(() => setSession(null))

it('bỏ gợi ý đến trễ sau đăng xuất', async () => {
  const { searchAdmin } = await import('../services/searchService')
  let finish!: (value: Awaited<ReturnType<typeof searchAdmin>>) => void
  vi.mocked(searchAdmin).mockReturnValueOnce(new Promise(done => { finish = done }))
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  setSession({ token: 'demo', user: { id: 'a', role: 'ROLE_ADMIN', fullName: 'Admin', email: 'a@test' } })
  vi.mocked(listUsers).mockResolvedValue({ items: [], page: 0, size: 20, totalElements: 0 })
  render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/users']}><App /></MemoryRouter></QueryClientProvider>)
  await userEvent.type(screen.getByRole('combobox', { name: 'Tìm trong UniClass' }), 'NT118')
  await waitFor(() => expect(searchAdmin).toHaveBeenCalled())
  act(() => setSession(null))
  await act(async () => finish({ items: [{ id: 'a', type: 'CLASS', title: 'Gợi ý riêng', subtitle: 'HK1' }] }))
  expect(screen.queryByText('Gợi ý riêng')).toBeNull()
  expect(client.getQueryCache().findAll({ queryKey: ['admin-search'] })).toHaveLength(0)
})

it('xóa dữ liệu quản trị khi hết phiên dù yêu cầu lưu trữ trả kết quả sau đó', async () => {
  const actor = userEvent.setup()
  const course = {
    ...classEnrollment,
    id: 'a',
    code: 'NT118',
    name: 'Phát triển ứng dụng',
    semester: 'HK1',
    lecturerName: 'Minh An',
    memberCount: 0,
    status: 'ACTIVE',
  } as const
  vi.mocked(getClassDetail).mockResolvedValue({
    ...course,
    room: null,
    inviteCode: 'NT118X',
    createdAt: '2026-09-01T00:00:00Z',
    assignmentCount: 0,
    materialCount: 0,
    openSessionCount: 0,
    schedules: [],
    members: [],
    attendance: {
      classId: 'a',
      classCode: 'NT118',
      className: 'Phát triển ứng dụng',
      closedSessionCount: 0,
      presentCount: 0,
      expectedCount: 0,
      attendanceRate: null,
    },
  })

  let respond!: (value: AdminClass) => void
  const inFlight = new Promise<AdminClass>(resolve => { respond = resolve })
  vi.mocked(archiveClass).mockReturnValue(inFlight)
  setSession({
    token: 'local-session',
    user: { id: 'admin', email: 'admin@example.test', fullName: 'Quản trị', role: 'ROLE_ADMIN' },
  })
  const client = new QueryClient()
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/classes/a']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )

  await actor.click(await screen.findByRole('button', { name: 'Lưu trữ lớp' }))
  await actor.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xác nhận lưu trữ' }))
  await waitFor(() => expect(archiveClass).toHaveBeenCalled())
  act(() => setSession(null))
  expect(await screen.findByRole('heading', { name: 'Đăng nhập quản trị viên' })).toBeInTheDocument()
  await act(async () => {
    respond({ ...course, status: 'ARCHIVED' })
    await inFlight
  })
  expect(client.getQueryData(['class', 'a'])).toBeUndefined()
})

it('không ghi ngược dữ liệu tài khoản vào cache khi khóa tài khoản trả về sau khi đăng xuất', async () => {
  const actor = userEvent.setup()
  const account: AdminUser = {
    id: 'u1',
    fullName: 'Nguyễn Gia An',
    email: 'an@uniclass.app',
    studentId: '24520118',
    lecturerId: null,
    role: 'ROLE_STUDENT',
    status: 'ACTIVE',
  }
  const detail: AdminUserDetail = {
    ...account,
    phone: '0909000111',
    faculty: 'CNPM',
    cohort: 'K19',
    educationProgram: 'Chính quy',
    academicDegree: null,
    academicRank: null,
    position: null,
    createdAt: '2026-09-01T00:00:00Z',
    enrolledClassCount: 1,
    teachingClassCount: 0,
  }
  vi.mocked(listUsers).mockResolvedValue({ page: 0, size: 20, totalElements: 1, items: [account] })
  vi.mocked(getUserDetail).mockResolvedValue(detail)

  let respond!: (value: AdminUser) => void
  const inFlight = new Promise<AdminUser>(resolve => { respond = resolve })
  vi.mocked(setUserStatus).mockReturnValue(inFlight)

  setSession({
    token: 'local-session',
    user: { id: 'admin', email: 'admin@example.test', fullName: 'Quản trị', role: 'ROLE_ADMIN' },
  })
  const client = new QueryClient()
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/users']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )

  await actor.click(await screen.findByRole('button', { name: 'Chi tiết' }))
  const drawer = await screen.findByRole('dialog', { name: /Hồ sơ tài khoản/i })
  await within(drawer).findByText('CNPM')

  await actor.click(within(drawer).getByRole('button', { name: 'Khóa tài khoản' }))
  const confirmDialog = screen.getByRole('dialog', { name: 'Khóa tài khoản' })
  await actor.click(within(confirmDialog).getByRole('button', { name: 'Xác nhận khóa' }))
  await waitFor(() => expect(setUserStatus).toHaveBeenCalled())

  act(() => setSession(null))
  expect(await screen.findByRole('heading', { name: 'Đăng nhập quản trị viên' })).toBeInTheDocument()

  await act(async () => {
    respond({ ...account, status: 'LOCKED' })
    await inFlight
  })

  expect(client.getQueryData(['user', 'u1'])).toBeUndefined()
  expect(client.getQueryCache().findAll({ queryKey: ['users'] })).toHaveLength(0)
})

it('không ghi đè cache hoặc hiển thị thông báo của phiên cũ nếu admin đăng xuất rồi đăng nhập lại khi archiveClass còn đang chạy', async () => {
  const actor = userEvent.setup()
  const course: AdminClass = {
    ...classEnrollment,
    id: 'a',
    code: 'NT118',
    name: 'Phát triển ứng dụng',
    semester: 'HK1',
    lecturerName: 'Minh An',
    memberCount: 0,
    status: 'ACTIVE',
  }
  const activeDetail = {
    ...course,
    room: null,
    inviteCode: 'NT118X',
    createdAt: '2026-09-01T00:00:00Z',
    assignmentCount: 0,
    materialCount: 0,
    openSessionCount: 0,
    schedules: [],
    members: [],
    attendance: {
      classId: 'a',
      classCode: 'NT118',
      className: 'Phát triển ứng dụng',
      closedSessionCount: 0,
      presentCount: 0,
      expectedCount: 0,
      attendanceRate: null,
    },
  }
  vi.mocked(getClassDetail).mockResolvedValue(activeDetail)

  let respond!: (value: AdminClass) => void
  const inFlight = new Promise<AdminClass>(resolve => { respond = resolve })
  vi.mocked(archiveClass).mockReturnValue(inFlight)

  setSession({
    token: 'old-session',
    user: { id: 'admin', email: 'admin@example.test', fullName: 'Quản trị', role: 'ROLE_ADMIN' },
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const invalidateSpy = vi.spyOn(client, 'invalidateQueries')

  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/classes/a']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )

  await actor.click(await screen.findByRole('button', { name: 'Lưu trữ lớp' }))
  await actor.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xác nhận lưu trữ' }))
  await waitFor(() => expect(archiveClass).toHaveBeenCalled())

  act(() => {
    setSession(null)
    setSession({
      token: 'new-session',
      user: { id: 'admin', email: 'admin@example.test', fullName: 'Quản trị', role: 'ROLE_ADMIN' },
    })
  })
  invalidateSpy.mockClear()

  await act(async () => {
    respond({ ...course, status: 'ARCHIVED' })
    await inFlight
  })

  expect(invalidateSpy).not.toHaveBeenCalled()
})

it('chỉ render đúng một thẻ h1 trên route 404 bên trong AdminLayout', async () => {
  setSession({
    token: 'local-session',
    user: { id: 'admin', email: 'admin@example.test', fullName: 'Quản trị', role: 'ROLE_ADMIN' },
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/khong-ton-tai']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )

  const headings = await screen.findAllByRole('heading', { level: 1 })
  expect(headings).toHaveLength(1)
  expect(screen.getByRole('heading', { level: 2, name: 'Không tìm thấy trang' })).toBeInTheDocument()
})

function mockAttendanceMocks() {
  const openSession: AdminAttendanceSessionItem = {
    sessionId: 'sess-1',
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
    stale: false,
  }
  vi.mocked(getAttendanceSummary).mockResolvedValue({
    openSessionCount: 1,
    staleOpenSessionCount: 0,
    closedSessionCount: 0,
    overallPresentCount: 0,
    overallExpectedCount: 0,
    overallAttendanceRate: null,
    lowAttendanceClassCount: 0,
    highAbsenceStudentCount: 0,
    availableSemesters: ['HK1'],
  })
  vi.mocked(listAttendanceSessions).mockResolvedValue({
    page: 0,
    size: 20,
    totalElements: 1,
    availableSemesters: ['HK1'],
    items: [openSession],
  })
  vi.mocked(getAttendanceSessionDetail).mockResolvedValue({
    ...openSession,
    room: 'B3.04',
    absentCount: 1,
    wifiBssid: '00:11:22:33:44:55',
    latitude: 10.87,
    longitude: 106.8031,
    radiusMeters: 50,
    attendees: [],
  })
  vi.mocked(listClassAbsenceAlerts).mockResolvedValue({
    page: 0,
    size: 20,
    totalElements: 0,
    availableSemesters: ['HK1'],
    items: [],
  })
  vi.mocked(listStudentAbsenceAlerts).mockResolvedValue({
    page: 0,
    size: 20,
    totalElements: 0,
    availableSemesters: ['HK1'],
    items: [],
  })
  return openSession
}

it('không ghi thông báo hoặc làm mới cache phiên mới khi closeAttendanceSession trả thành công muộn sau đăng xuất/đăng nhập lại', async () => {
  const actor = userEvent.setup()
  const openSession = mockAttendanceMocks()

  let respond!: (val: AdminAttendanceSessionItem) => void
  const inFlight = new Promise<AdminAttendanceSessionItem>(resolve => { respond = resolve })
  vi.mocked(closeAttendanceSession).mockReturnValue(inFlight)

  setSession({
    token: 'old-session',
    user: { id: 'admin', email: 'admin@example.test', fullName: 'Quản trị', role: 'ROLE_ADMIN' },
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const invalidateSpy = vi.spyOn(client, 'invalidateQueries')

  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/attendance']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )

  const liveRow = await screen.findByRole('row', { name: /LIVE/ })
  await actor.click(within(liveRow).getByRole('button', { name: 'Đóng phiên' }))
  await actor.click(within(screen.getByRole('dialog', { name: 'Đóng phiên điểm danh' })).getByRole('button', { name: 'Xác nhận đóng phiên' }))
  await waitFor(() => expect(closeAttendanceSession).toHaveBeenCalled())

  act(() => {
    setSession(null)
    setSession({
      token: 'new-session',
      user: { id: 'admin', email: 'admin@example.test', fullName: 'Quản trị', role: 'ROLE_ADMIN' },
    })
  })
  invalidateSpy.mockClear()

  await act(async () => {
    respond({ ...openSession, status: 'CLOSED', closedAt: '2026-11-30T10:00:00Z' })
    await inFlight
  })

  expect(invalidateSpy).not.toHaveBeenCalled()
  expect(screen.queryByText(/Đã đóng phiên điểm danh/)).not.toBeInTheDocument()
})

it('không bật banner 504 hay khóa nút của phiên mới nếu lỗi 504 từ closeAttendanceSession phiên cũ trả về muộn sau đăng nhập lại', async () => {
  const actor = userEvent.setup()
  mockAttendanceMocks()

  let rejectInFlight!: (err: unknown) => void
  const inFlight = new Promise<AdminAttendanceSessionItem>((_res, rej) => { rejectInFlight = rej })
  vi.mocked(closeAttendanceSession).mockReturnValue(inFlight)

  setSession({
    token: 'old-session',
    user: { id: 'admin', email: 'admin@example.test', fullName: 'Quản trị', role: 'ROLE_ADMIN' },
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const invalidateSpy = vi.spyOn(client, 'invalidateQueries')

  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/attendance']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )

  const liveRow = await screen.findByRole('row', { name: /LIVE/ })
  await actor.click(within(liveRow).getByRole('button', { name: 'Đóng phiên' }))
  await actor.click(within(screen.getByRole('dialog', { name: 'Đóng phiên điểm danh' })).getByRole('button', { name: 'Xác nhận đóng phiên' }))
  await waitFor(() => expect(closeAttendanceSession).toHaveBeenCalled())

  act(() => {
    setSession(null)
    setSession({
      token: 'new-session',
      user: { id: 'admin', email: 'admin@example.test', fullName: 'Quản trị', role: 'ROLE_ADMIN' },
    })
  })
  invalidateSpy.mockClear()

  const timeoutFailure = new AxiosError('Gateway timeout')
  timeoutFailure.response = { status: 504, data: {} } as typeof timeoutFailure.response

  await act(async () => {
    rejectInFlight(timeoutFailure)
    await inFlight.catch(() => {})
  })

  expect(invalidateSpy).not.toHaveBeenCalled()
  expect(screen.queryByRole('button', { name: 'Tải lại trạng thái' })).not.toBeInTheDocument()
  const newLiveRow = await screen.findByRole('row', { name: /LIVE/ })
  expect(within(newLiveRow).getByRole('button', { name: 'Đóng phiên' })).toBeEnabled()
})

it('không ghi thông báo hoặc lỗi xuất CSV phiên cũ sang phiên đăng nhập mới', async () => {
  const actor = userEvent.setup()
  vi.mocked(listUsers).mockResolvedValue({
    page: 0,
    size: 20,
    totalElements: 1,
    items: [
      {
        id: 'u1',
        fullName: 'Nguyễn Gia An',
        email: 'an@uit.vn',
        studentId: '24520118',
        lecturerId: null,
        role: 'ROLE_STUDENT',
        status: 'ACTIVE',
      },
    ],
  })

  let rejectExport!: (err: unknown) => void
  const inFlight = new Promise<string | null>((_res, rej) => { rejectExport = rej })
  vi.mocked(downloadAdminCsv).mockReturnValue(inFlight)

  setSession({
    token: 'old-session',
    user: { id: 'admin', email: 'admin@example.test', fullName: 'Quản trị', role: 'ROLE_ADMIN' },
  })
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/users']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )

  await screen.findByText('Nguyễn Gia An')
  await actor.click(screen.getByRole('button', { name: /Xuất CSV/i }))
  await waitFor(() => expect(downloadAdminCsv).toHaveBeenCalled())

  act(() => {
    setSession(null)
    setSession({
      token: 'new-session',
      user: { id: 'admin', email: 'admin@example.test', fullName: 'Quản trị', role: 'ROLE_ADMIN' },
    })
  })

  await act(async () => {
    rejectExport(new Error('Lỗi phiên cũ vượt 10.000 dòng'))
    await inFlight.catch(() => {})
  })

  expect(screen.queryByText(/Lỗi phiên cũ/)).not.toBeInTheDocument()
})
