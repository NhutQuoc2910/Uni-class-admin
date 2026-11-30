import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { listClasses } from '../services/classService'
import { downloadAdminCsv } from '../services/exportService'
import { setSession } from '../services/session'
import { ClassesPage } from './ClassesPage'

vi.mock('../services/classService', () => ({
  listClasses: vi.fn(),
}))

vi.mock('../services/exportService', () => ({
  downloadAdminCsv: vi.fn(),
}))

beforeEach(() => {
  vi.resetAllMocks()
  setSession({
    token: 'local-session',
    user: { id: 'admin', email: 'admin@uniclass.app', fullName: 'Quản trị', role: 'ROLE_ADMIN' },
  })
  vi.mocked(listClasses).mockResolvedValue({
    page: 0,
    size: 20,
    totalElements: 1,
    availableSemesters: ['2026-2027 HK1'],
    items: [
      {
        id: 'cls-1',
        code: 'NT118',
        name: 'Phát triển ứng dụng trên thiết bị di động',
        semester: '2026-2027 HK1',
        lecturerName: 'TS. Trần Minh',
        status: 'ACTIVE',
        memberCount: 45,
      },
    ],
  })
  vi.mocked(downloadAdminCsv).mockResolvedValue('uniclass-classes-20261130-2100.csv')
})

afterEach(() => setSession(null))

it('xuất CSV danh sách lớp học theo bộ lọc tìm kiếm, học kỳ và trạng thái', async () => {
  const actor = userEvent.setup()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/classes']}>
        <Routes>
          <Route path="/classes" element={<ClassesPage />} />
          <Route path="/classes/:id" element={<div>Chi tiết lớp</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )

  expect(await screen.findByText('NT118')).toBeInTheDocument()

  await actor.type(screen.getByLabelText('Tìm lớp'), 'NT118')
  await actor.click(screen.getByRole('button', { name: 'Tìm kiếm' }))
  await actor.click(screen.getByRole('combobox', { name: 'Học kỳ' }))
  await actor.click(screen.getByRole('option', { name: '2026-2027 HK1' }))
  await actor.click(screen.getByRole('combobox', { name: 'Trạng thái' }))
  await actor.click(screen.getByRole('option', { name: 'Đang hoạt động' }))

  await actor.click(screen.getByRole('button', { name: /Xuất CSV/i }))
  expect(downloadAdminCsv).toHaveBeenCalledWith({
    url: '/admin/exports/classes',
    params: { q: 'NT118', semester: '2026-2027 HK1', status: 'ACTIVE' },
    fallbackFileName: 'uniclass-classes.csv',
  })
  expect(await screen.findByRole('status')).toHaveTextContent('uniclass-classes-20261130-2100.csv')
})
