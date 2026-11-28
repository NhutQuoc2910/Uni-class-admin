import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'
import { beforeEach, expect, it, vi } from 'vitest'
import { UsersPage } from './UsersPage'
import { listUsers, setUserStatus } from '../services/userService'

const account = { id: 'u1', fullName: 'Nguyễn Gia An', email: 'an@example.test',
  studentId: '24520118', role: 'ROLE_STUDENT', status: 'ACTIVE' } as const

vi.mock('../services/userService', () => ({
  listUsers: vi.fn(),
  setUserStatus: vi.fn(),
}))

function showUsers() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <UsersPage />
  </QueryClientProvider>)
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(listUsers).mockResolvedValue({ page: 0, size: 20, totalElements: 1, items: [account] })
})

it('đổi trạng thái tài khoản sau xác nhận và tải lại danh sách', async () => {
  const actor = userEvent.setup()
  const locked = { ...account, status: 'LOCKED' } as const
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
