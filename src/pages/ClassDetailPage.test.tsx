import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import { ClassDetailPage } from './ClassDetailPage'
import { archiveClass, getClassDetail } from '../services/classService'

const info = {
  id: 'one', code: 'NT118', name: 'Phát triển ứng dụng', lecturerName: 'Minh An',
  memberCount: 2, status: 'ACTIVE', semester: 'HK1', room: 'B305',
  attendance: {
    classId: 'one', classCode: 'NT118', className: 'Phát triển ứng dụng', closedSessionCount: 1,
    presentCount: 1, expectedCount: 2, attendanceRate: 50,
  },
} as const

vi.mock('../services/classService', () => ({ archiveClass: vi.fn(), getClassDetail: vi.fn() }))

it('giữ trạng thái hoạt động khi vẫn còn phiên mở', async () => {
  const actor = userEvent.setup()
  vi.mocked(getClassDetail).mockResolvedValue(info)
  const failure = new AxiosError('Conflict')
  failure.response = { status: 409, data: {} } as typeof failure.response
  vi.mocked(archiveClass).mockRejectedValue(failure)

  render(<QueryClientProvider client={new QueryClient()}>
    <MemoryRouter initialEntries={['/classes/one']}>
      <Routes><Route path="/classes/:id" element={<ClassDetailPage />} /></Routes>
    </MemoryRouter>
  </QueryClientProvider>)

  await actor.click(await screen.findByRole('button', { name: 'Lưu trữ lớp' }))
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByText(/NT118/)).toBeInTheDocument()
  await actor.click(within(dialog).getByRole('button', { name: 'Xác nhận lưu trữ' }))
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('chốt phiên điểm danh')
  expect(archiveClass).toHaveBeenCalledExactlyOnceWith('one')
  expect(screen.getByText('Đang hoạt động')).toBeInTheDocument()
})
