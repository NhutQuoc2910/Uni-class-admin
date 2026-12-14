import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useNavigate } from 'react-router-dom'
import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { listAcademicUnits } from '../services/academicUnitService'
import { downloadAdminCsv } from '../services/exportService'
import { setSession } from '../services/session'
import {
  deleteUser,
  getUserDetail,
  createUser,
  updateUser,
  setUserArchived,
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
  deleteUser: vi.fn(),
  listUsers: vi.fn(),
  getUserDetail: vi.fn(),
  setUserStatus: vi.fn(),
  createUser: vi.fn(),
  updateUser: vi.fn(),
  setUserArchived: vi.fn(),
}))

vi.mock('../services/academicUnitService', () => ({ listAcademicUnits: vi.fn() }))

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

it('xóa tài khoản giảng viên sau khi xác nhận giữ lại lớp', async () => {
  const actor = userEvent.setup()
  vi.mocked(listUsers).mockResolvedValue({ page: 0, size: 20, totalElements: 1, items: [lecturerAccount] })
  vi.mocked(deleteUser).mockImplementation(async () => {
    vi.mocked(listUsers).mockResolvedValue({ page: 0, size: 20, totalElements: 0, items: [] })
  })
  showUsers()
  await actor.click(await screen.findByRole('button', { name: 'Xóa tài khoản' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Xóa tài khoản' }))
  expect(dialog.getByText(/Chưa phân công/)).toBeInTheDocument()
  await actor.click(dialog.getByRole('button', { name: 'Hủy' }))
  expect(deleteUser).not.toHaveBeenCalled()
  await actor.click(screen.getByRole('button', { name: 'Xóa tài khoản' }))
  await actor.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xóa vĩnh viễn' }))
  expect(await screen.findByText('Đã xóa tài khoản.')).toBeInTheDocument()
  expect(deleteUser).toHaveBeenCalledExactlyOnceWith(lecturerAccount.id)
})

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

function mockCatalog() {
  vi.mocked(listAcademicUnits).mockImplementation(async ({ role }) => ({
    page: 0, size: 100, totalElements: 1,
    items: [{
      key: role === 'ROLE_STUDENT' ? 'major-it' : 'faculty-it', code: '01',
      name: role === 'ROLE_STUDENT' ? 'Kỹ thuật phần mềm' : 'Khoa Công nghệ thông tin',
      role: role === 'ROLE_STUDENT' ? 'ROLE_STUDENT' : 'ROLE_LECTURER', lifecycleStatus: 'ACTIVE',
    }],
  }))
}

async function enterAccount(actor: ReturnType<typeof userEvent.setup>, email: string) {
  await actor.click(await screen.findByRole('button', { name: 'Tạo tài khoản' }))
  const dialog = screen.getByRole('dialog')
  await actor.type(within(dialog).getByLabelText('Họ tên'), 'Nguyễn Minh')
  await actor.type(within(dialog).getByLabelText('Gmail'), email)
  await actor.type(within(dialog).getByLabelText('Mật khẩu'), '  secure-pass  ')
  await within(dialog).findByRole('option', { name: '01 · Kỹ thuật phần mềm' })
  await actor.selectOptions(within(dialog).getByLabelText('Ngành học'), 'major-it')
  return dialog
}

it.each(['ROLE_STUDENT', 'ROLE_LECTURER'] as const)('cấp tài khoản %s trực tiếp sau khi xác nhận địa chỉ', async role => {
  const actor = userEvent.setup()
  mockCatalog()
  vi.mocked(createUser).mockResolvedValue(studentDetail)
  showUsers()
  const dialog = await enterAccount(actor, 'newuser@gmail.com')
  if (role === 'ROLE_LECTURER') {
    await actor.selectOptions(within(dialog).getByLabelText('Vai trò'), role)
    const unit = within(dialog).getByLabelText('Khoa hoặc bộ môn')
    expect(unit).toHaveValue('')
    await within(dialog).findByRole('option', { name: '01 · Khoa Công nghệ thông tin' })
    await actor.selectOptions(unit, 'faculty-it')
  }
  await actor.click(within(dialog).getByRole('button', { name: 'Tiếp tục' }))
  expect(within(dialog).getByText('newuser@gmail.com')).toBeInTheDocument()
  expect(createUser).not.toHaveBeenCalled()
  await actor.click(within(dialog).getByRole('button', { name: 'Xác nhận tạo' }))
  expect(createUser).toHaveBeenCalledExactlyOnceWith({
    fullName: 'Nguyễn Minh', email: 'newuser@gmail.com', role,
    academicUnitKey: role === 'ROLE_STUDENT' ? 'major-it' : 'faculty-it', password: '  secure-pass  ',
  })
  expect(await screen.findByText('Đã tạo tài khoản.')).toBeInTheDocument()
})

it('tra đúng Gmail sau timeout, xóa mật khẩu và không tự gửi lại', async () => {
  const actor = userEvent.setup()
  mockCatalog()
  vi.mocked(createUser).mockRejectedValue(new AxiosError('Timeout', 'ECONNABORTED'))
  vi.mocked(listUsers).mockImplementation(async ({ q }) => ({
    page: 0, size: 20, totalElements: 1,
    items: q ? [{ ...account, email: 'not-the-same@gmail.com', fullName: q }] : [account],
  }))
  showUsers()
  const dialog = await enterAccount(actor, 'timeout@gmail.com')
  await actor.click(within(dialog).getByRole('button', { name: 'Tiếp tục' }))
  await actor.click(within(dialog).getByRole('button', { name: 'Xác nhận tạo' }))
  expect(await within(dialog).findByLabelText('Gmail')).toHaveValue('timeout@gmail.com')
  expect(within(dialog).getByLabelText('Mật khẩu')).toHaveValue('')
  expect(within(dialog).getByRole('button', { name: 'Tiếp tục' })).toBeDisabled()
  await actor.click(within(dialog).getByRole('button', { name: 'Tra lại Gmail' }))
  expect(await within(dialog).findByText(/Chưa tìm thấy tài khoản/)).toBeInTheDocument()
  expect(listUsers).toHaveBeenCalledWith(expect.objectContaining({ q: 'timeout@gmail.com' }), expect.anything())
  expect(createUser).toHaveBeenCalledTimes(1)
})

it('gửi riêng trường đã sửa và cho khôi phục tài khoản lưu trữ về trạng thái khóa', async () => {
  const actor = userEvent.setup()
  vi.mocked(updateUser).mockResolvedValue({ ...studentDetail, phone: null })
  showUsers()
  await actor.click(await screen.findByRole('button', { name: 'Chi tiết' }))
  await actor.click(await screen.findByRole('button', { name: 'Sửa hồ sơ' }))
  const dialog = screen.getByRole('dialog', { name: 'Sửa hồ sơ' })
  await actor.clear(within(dialog).getByLabelText('Số điện thoại'))
  await actor.click(within(dialog).getByRole('button', { name: 'Lưu thay đổi' }))
  expect(updateUser).toHaveBeenCalledExactlyOnceWith('u1', { phone: null })
  expect(await screen.findByText('Đã cập nhật hồ sơ.')).toBeInTheDocument()

  vi.mocked(setUserArchived).mockImplementation(async () => {
    vi.mocked(getUserDetail).mockResolvedValue({ ...studentDetail, status: 'LOCKED', lifecycleStatus: 'ARCHIVED' })
    return { ...account, status: 'LOCKED', lifecycleStatus: 'ARCHIVED' }
  })
  await actor.click(await screen.findByRole('button', { name: 'Lưu trữ tài khoản' }))
  await actor.click(screen.getByRole('button', { name: 'Xác nhận lưu trữ' }))
  expect(await screen.findByRole('button', { name: 'Khôi phục tài khoản' })).toBeInTheDocument()
  expect(within(screen.getByRole('dialog', { name: 'Hồ sơ tài khoản' })).queryByRole('button', {name: 'Mở khóa tài khoản'})).not.toBeInTheDocument()
  vi.mocked(setUserArchived).mockImplementation(async () => {
    vi.mocked(getUserDetail).mockResolvedValue({ ...studentDetail, status: 'LOCKED', lifecycleStatus: 'LOCKED' })
    return { ...account, status: 'LOCKED', lifecycleStatus: 'LOCKED' }
  })
  await actor.click(screen.getByRole('button', { name: 'Khôi phục tài khoản' }))
  await actor.click(screen.getByRole('button', { name: 'Xác nhận khôi phục' }))
  expect(vi.mocked(setUserArchived).mock.calls).toEqual([['u1', true], ['u1', false]])
  expect(await within(screen.getByRole('dialog', { name: 'Hồ sơ tài khoản' })).findByRole('button', { name: 'Mở khóa tài khoản' })).toBeInTheDocument()
})
