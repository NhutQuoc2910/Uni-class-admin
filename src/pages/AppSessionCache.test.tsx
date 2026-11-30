import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { App } from '../App'
import { archiveClass, getClassDetail, type AdminClass } from '../services/classService'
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

afterEach(() => setSession(null))

it('xóa dữ liệu quản trị khi hết phiên dù yêu cầu lưu trữ trả kết quả sau đó', async () => {
  const actor = userEvent.setup()
  const course = {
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
  expect(await screen.findByRole('heading', { name: 'Đăng nhập quản trị' })).toBeInTheDocument()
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
  expect(await screen.findByRole('heading', { name: 'Đăng nhập quản trị' })).toBeInTheDocument()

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
