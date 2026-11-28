import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { App } from '../App'
import { archiveClass, getClassDetail, type AdminClass } from '../services/classService'
import { setSession } from '../services/session'

vi.mock('../services/classService', () => ({ archiveClass: vi.fn(), getClassDetail: vi.fn() }))
afterEach(() => setSession(null))

it('xóa dữ liệu quản trị khi hết phiên dù yêu cầu lưu trữ trả kết quả sau đó', async () => {
  const actor = userEvent.setup()
  const course = { id: 'a', code: 'NT118', name: 'Phát triển ứng dụng', semester: 'HK1',
    lecturerName: 'Minh An', memberCount: 0, status: 'ACTIVE' } as const
  vi.mocked(getClassDetail).mockResolvedValue({ ...course, room: null, attendance: {
    classId: 'a', classCode: 'NT118', className: 'Phát triển ứng dụng', closedSessionCount: 0,
    presentCount: 0, expectedCount: 0, attendanceRate: null,
  } })

  let respond!: (value: AdminClass) => void
  const inFlight = new Promise<AdminClass>(resolve => { respond = resolve })
  vi.mocked(archiveClass).mockReturnValue(inFlight)
  setSession({ token: 'local-session', user: { id: 'admin', email: 'admin@example.test',
    fullName: 'Quản trị', role: 'ROLE_ADMIN' } })
  const client = new QueryClient()
  render(<QueryClientProvider client={client}>
    <MemoryRouter initialEntries={['/classes/a']}><App /></MemoryRouter>
  </QueryClientProvider>)

  await actor.click(await screen.findByRole('button', { name: 'Lưu trữ lớp' }))
  await actor.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xác nhận lưu trữ' }))
  await waitFor(() => expect(archiveClass).toHaveBeenCalled())
  act(() => setSession(null))
  expect(await screen.findByRole('heading', { name: 'Đăng nhập quản trị' })).toBeInTheDocument()
  await act(async () => { respond({ ...course, status: 'ARCHIVED' }); await inFlight })
  expect(client.getQueryData(['class', 'a'])).toBeUndefined()
})
