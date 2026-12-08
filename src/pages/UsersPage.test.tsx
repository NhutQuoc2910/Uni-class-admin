import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useNavigate } from 'react-router-dom'
import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { downloadAdminCsv } from '../services/exportService'
import { setSession } from '../services/session'
import {
  getUserDetail,
  listUsers,
  setUserStatus,
  type AdminUser,
  type AdminUserDetail,
} from '../services/userService'
import { UsersPage } from './UsersPage'

const account: AdminUser = {
  id: 'u1',
  fullName: 'Nguyễn Gia An',
  email: 'an@example.test',
  studentId: '24520118',
  lecturerId: null,
  role: 'ROLE_STUDENT',
  status: 'ACTIVE',
}

const lecturerAccount: AdminUser = {
  id: 'u2',
  fullName: 'TS. Trần Minh',
  email: 'minh@uniclass.app',
  studentId: null,
  lecturerId: 'GV009',
  role: 'ROLE_LECTURER',
  status: 'ACTIVE',
}

const studentDetail: AdminUserDetail = {
  ...account,
  phone: '0909123456',
  faculty: 'Kỹ thuật Phần mềm',
  cohort: 'K19',
  educationProgram: 'Chính quy',
  academicDegree: null,
  academicRank: null,
  position: null,
  createdAt: '2026-09-01T00:00:00Z',
  enrolledClassCount: 4,
  teachingClassCount: 0,
}

vi.mock('../services/userService', () => ({
  listUsers: vi.fn(),
  getUserDetail: vi.fn(),
  setUserStatus: vi.fn(),
}))

vi.mock('../services/exportService', () => ({
  downloadAdminCsv: vi.fn(),
}))

function showUsers() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter><UsersPage /></MemoryRouter>
    </QueryClientProvider>,
  )
  return client
}

beforeEach(() => {
  vi.resetAllMocks()
  setSession({
    token: 'local-session',
    user: { id: 'admin', email: 'admin@uniclass.app', fullName: 'Quản trị', role: 'ROLE_ADMIN' },
  })
  vi.mocked(listUsers).mockResolvedValue({ page: 0, size: 20, totalElements: 1, items: [account] })
  vi.mocked(getUserDetail).mockResolvedValue(studentDetail)
})

afterEach(() => setSession(null))

it('đổi trạng thái tài khoản sau xác nhận và tải lại danh sách', async () => {
  const actor = userEvent.setup()
  const locked: AdminUser = { ...account, status: 'LOCKED' }
  vi.mocked(setUserStatus).mockImplementation(async () => {
    vi.mocked(listUsers).mockResolvedValue({ page: 0, size: 20, totalElements: 1, items: [locked] })
    return locked
  })

  showUsers()
  await actor.click(await screen.findByRole('button', { name: 'Khóa tài khoản' }))
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByText(/Nguyễn Gia An/)).toBeInTheDocument()
  expect(setUserStatus).not.toHaveBeenCalled()
  await actor.click(within(dialog).getByRole('button', { name: 'Xác nhận khóa' }))
  expect(setUserStatus).toHaveBeenCalledExactlyOnceWith('u1', 'LOCKED')
  expect(await screen.findByRole('button', { name: 'Mở khóa tài khoản' })).toBeInTheDocument()
})

it('cho tải lại để kiểm tra kết quả ghi khi mất kết nối', async () => {
  const actor = userEvent.setup()
  vi.mocked(setUserStatus).mockRejectedValue(new Error('Mất kết nối'))
  showUsers()

  await actor.click(await screen.findByRole('button', { name: 'Khóa tài khoản' }))
  await actor.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xác nhận khóa' }))
  await actor.click(await screen.findByRole('button', { name: 'Tải lại trạng thái' }))
  expect(listUsers).toHaveBeenCalledTimes(2)
  expect(setUserStatus).toHaveBeenCalledTimes(1)
})

it('buộc tải lại trạng thái sau lỗi proxy dù đã đóng hộp xác nhận', async () => {
  const actor = userEvent.setup()
  const failure = new AxiosError('Gateway timeout')
  failure.response = { status: 504, data: {} } as typeof failure.response
  vi.mocked(setUserStatus).mockRejectedValue(failure)
  showUsers()

  await actor.click(await screen.findByRole('button', { name: 'Khóa tài khoản' }))
  const dialog = screen.getByRole('dialog')
  await actor.click(within(dialog).getByRole('button', { name: 'Xác nhận khóa' }))
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('Chưa xác nhận được kết quả')
  await actor.click(within(dialog).getByRole('button', { name: 'Hủy' }))
  expect(screen.getByRole('button', { name: 'Khóa tài khoản' })).toBeDisabled()
  await actor.click(screen.getByRole('button', { name: 'Tải lại trạng thái' }))
  expect(listUsers).toHaveBeenCalledTimes(2)
  expect(setUserStatus).toHaveBeenCalledTimes(1)
  expect(await screen.findByRole('button', { name: 'Khóa tài khoản' })).toBeEnabled()
})

it('hiển thị MGV trực tiếp từ danh sách, mở Drawer Digital ID và đồng bộ khi khóa', async () => {
  const actor = userEvent.setup()
  vi.mocked(listUsers).mockResolvedValue({
    page: 0,
    size: 20,
    totalElements: 2,
    items: [account, lecturerAccount],
  })
  const lockedStudent: AdminUser = { ...account, status: 'LOCKED' }
  vi.mocked(setUserStatus).mockImplementation(async () => {
    vi.mocked(listUsers).mockResolvedValue({
      page: 0,
      size: 20,
      totalElements: 2,
      items: [lockedStudent, lecturerAccount],
    })
    vi.mocked(getUserDetail).mockResolvedValue({ ...studentDetail, status: 'LOCKED' })
    return lockedStudent
  })

  showUsers()

  expect(await screen.findByText('GV009')).toBeInTheDocument()
  expect(screen.getByPlaceholderText('Tên, email, MSSV hoặc MGV')).toBeInTheDocument()
  expect(getUserDetail).not.toHaveBeenCalled()

  const detailButtons = screen.getAllByRole('button', { name: 'Chi tiết' })
  await actor.click(detailButtons[0])

  const drawer = await screen.findByRole('dialog', { name: /Hồ sơ tài khoản/i })
  expect(await within(drawer).findByText('Kỹ thuật Phần mềm')).toBeInTheDocument()
  expect(within(drawer).getByText('0909123456')).toBeInTheDocument()

  await actor.click(within(drawer).getByRole('button', { name: 'Khóa tài khoản' }))
  const confirmDialog = screen.getByRole('dialog', { name: 'Khóa tài khoản' })
  await actor.click(within(confirmDialog).getByRole('button', { name: 'Xác nhận khóa' }))

  expect(await within(drawer).findByText('Đã khóa')).toBeInTheDocument()
  expect(within(drawer).getByRole('button', { name: 'Mở khóa tài khoản' })).toBeInTheDocument()
})

it('tải lại cả danh sách và Drawer đang mở khi isUncertainWrite xảy ra', async () => {
  const actor = userEvent.setup()
  const failure = new AxiosError('Gateway timeout')
  failure.response = { status: 504, data: {} } as typeof failure.response
  vi.mocked(setUserStatus).mockRejectedValue(failure)

  showUsers()

  await actor.click(await screen.findByRole('button', { name: 'Chi tiết' }))
  const drawer = await screen.findByRole('dialog', { name: /Hồ sơ tài khoản/i })
  await within(drawer).findByText('Kỹ thuật Phần mềm')

  await actor.click(within(drawer).getByRole('button', { name: 'Khóa tài khoản' }))
  const confirmDialog = screen.getByRole('dialog', { name: 'Khóa tài khoản' })
  await actor.click(within(confirmDialog).getByRole('button', { name: 'Xác nhận khóa' }))
  await actor.click(within(confirmDialog).getByRole('button', { name: 'Tải lại trạng thái' }))

  expect(listUsers).toHaveBeenCalledTimes(2)
  expect(getUserDetail).toHaveBeenCalledTimes(2)
})

it('không đóng Drawer khi nhấn Escape lúc ConfirmAction đang mở và khôi phục focus khi đóng Drawer', async () => {
  const actor = userEvent.setup()
  showUsers()

  const trigger = await screen.findByRole('button', { name: 'Chi tiết' })
  await actor.click(trigger)

  const drawer = await screen.findByRole('dialog', { name: /Hồ sơ tài khoản/i })
  await within(drawer).findByText('Kỹ thuật Phần mềm')
  expect(within(drawer).getByRole('button', { name: 'Đóng hồ sơ' })).toHaveFocus()

  await actor.click(within(drawer).getByRole('button', { name: 'Khóa tài khoản' }))
  expect(screen.getByRole('dialog', { name: 'Khóa tài khoản' })).toBeInTheDocument()

  await actor.keyboard('{Escape}')
  expect(screen.getByRole('dialog', { name: /Hồ sơ tài khoản/i })).toBeInTheDocument()

  await actor.click(within(drawer).getByRole('button', { name: 'Đóng hồ sơ' }))
  expect(screen.queryByRole('dialog', { name: /Hồ sơ tài khoản/i })).not.toBeInTheDocument()
  await waitFor(() => expect(trigger).toHaveFocus())
})

it('hiển thị nút tải lại trạng thái ngay trong Drawer khi hủy hộp xác nhận sau lỗi 504 và làm mới cache overview', async () => {
  const actor = userEvent.setup()
  const failure = new AxiosError('Gateway timeout')
  failure.response = { status: 504, data: {} } as typeof failure.response
  vi.mocked(setUserStatus)
    .mockRejectedValueOnce(failure)
    .mockResolvedValueOnce({ ...account, status: 'LOCKED' })

  const client = showUsers()
  const invalidateSpy = vi.spyOn(client, 'invalidateQueries')

  await actor.click(await screen.findByRole('button', { name: 'Chi tiết' }))
  const drawer = await screen.findByRole('dialog', { name: /Hồ sơ tài khoản/i })
  await within(drawer).findByText('Kỹ thuật Phần mềm')

  await actor.click(within(drawer).getByRole('button', { name: 'Khóa tài khoản' }))
  const confirmDialog = screen.getByRole('dialog', { name: 'Khóa tài khoản' })
  await actor.click(within(confirmDialog).getByRole('button', { name: 'Xác nhận khóa' }))
  await within(confirmDialog).findByRole('alert')

  await actor.click(within(confirmDialog).getByRole('button', { name: 'Hủy' }))
  const inlineReload = await within(drawer).findByRole('button', { name: 'Tải lại trạng thái' })
  await actor.click(inlineReload)

  expect(listUsers).toHaveBeenCalledTimes(2)
  expect(getUserDetail).toHaveBeenCalledTimes(2)
  await waitFor(() => expect(within(drawer).getByRole('button', { name: 'Khóa tài khoản' })).toBeEnabled())

  await actor.click(within(drawer).getByRole('button', { name: 'Khóa tài khoản' }))
  await actor.click(within(screen.getByRole('dialog', { name: 'Khóa tài khoản' })).getByRole('button', { name: 'Xác nhận khóa' }))
  await waitFor(() => expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['overview'] }))
})

it('tải lại đúng tài khoản đã gửi dù Back mở hồ sơ khác khi lỗi 504 trả về', async () => {
  const actor = userEvent.setup()
  const timeout = new AxiosError('Gateway timeout')
  timeout.response = { status: 504, data: {} } as typeof timeout.response
  let rejectStatusChange!: (error: unknown) => void
  vi.mocked(setUserStatus).mockReturnValue(new Promise((_resolve, reject) => {
    rejectStatusChange = reject
  }))
  vi.mocked(getUserDetail).mockImplementation(async id => ({
    ...studentDetail, ...(id === account.id ? account : lecturerAccount),
  }))

  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } })
  const invalidate = vi.spyOn(client, 'invalidateQueries')
  let back!: () => void
  function HistoryControls() {
    const navigate = useNavigate()
    back = () => navigate(-1)
    return null
  }
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/users?userId=u2', '/users?userId=u1']} initialIndex={1}>
        <HistoryControls />
        <UsersPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )

  const drawer = await screen.findByRole('dialog', { name: /Hồ sơ tài khoản/i })
  await actor.click(await within(drawer).findByRole('button', { name: 'Khóa tài khoản' }))
  const confirm = screen.getByRole('dialog', { name: 'Khóa tài khoản' })
  await actor.click(within(confirm).getByRole('button', { name: 'Xác nhận khóa' }))
  expect(setUserStatus).toHaveBeenCalledExactlyOnceWith('u1', 'LOCKED')
  await act(async () => { back() })
  await waitFor(() => expect(getUserDetail).toHaveBeenCalledWith('u2', expect.anything()))

  await act(async () => { rejectStatusChange(timeout) })
  const reload = await within(confirm).findByRole('button', { name: 'Tải lại trạng thái' })
  vi.mocked(getUserDetail).mockClear()
  vi.mocked(getUserDetail).mockResolvedValueOnce({ ...studentDetail, status: 'LOCKED' })
  await actor.click(reload)

  await screen.findByText('Đã tải lại trạng thái tài khoản.')
  expect(getUserDetail).toHaveBeenCalledExactlyOnceWith('u1', expect.anything())
  expect(invalidate.mock.calls.some(([filters]) => JSON.stringify(filters?.queryKey) === '["user","u1"]')).toBe(true)
  expect(client.getQueryData<AdminUserDetail>(['user', 'u1'])?.status).toBe('LOCKED')
  expect(client.getQueryData<AdminUserDetail>(['user', 'u2'])?.id).toBe('u2')
})

it('xuất CSV tài khoản theo bộ lọc đã áp dụng và hiển thị lỗi khi vượt giới hạn', async () => {
  const actor = userEvent.setup()
  vi.mocked(downloadAdminCsv)
    .mockResolvedValueOnce('uniclass-users-20261130-2100.csv')
    .mockRejectedValueOnce(new Error('Số lượng bản ghi vượt quá giới hạn 10.000 dòng khi xuất CSV.'))

  showUsers()
  await screen.findByText('Nguyễn Gia An')

  await actor.type(screen.getByLabelText('Tìm tài khoản'), 'gia an')
  await actor.click(screen.getByRole('button', { name: 'Tìm kiếm' }))
  await actor.click(screen.getByRole('combobox', { name: 'Vai trò' }))
  await actor.click(screen.getByRole('option', { name: 'Sinh viên' }))
  await actor.type(screen.getByLabelText('Tìm tài khoản'), ' chưa submit')

  await actor.click(screen.getByRole('button', { name: /Xuất CSV/i }))
  expect(downloadAdminCsv).toHaveBeenCalledWith({
    url: '/admin/exports/users',
    params: { q: 'gia an', role: 'ROLE_STUDENT', status: '' },
    fallbackFileName: 'uniclass-users.csv',
  })
  expect(await screen.findByRole('status')).toHaveTextContent('uniclass-users-20261130-2100.csv')

  await actor.click(screen.getByRole('button', { name: /Xuất CSV/i }))
  expect(await screen.findByRole('alert')).toHaveTextContent('10.000')
})
