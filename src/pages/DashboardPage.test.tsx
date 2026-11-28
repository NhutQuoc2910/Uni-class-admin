import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import { DashboardPage } from './DashboardPage'
import { getAttendanceByClass, getOverview } from '../services/dashboardService'

vi.mock('../services/dashboardService', () => ({
  getOverview: vi.fn().mockResolvedValue({ userCount: 12, classCount: 3, assignmentCount: 4, submissionCount: 5 }),
  getAttendanceByClass: vi.fn().mockResolvedValue({
    page: 0, size: 10, totalElements: 1, availableSemesters: ['HK1'],
    items: [{
      classId: 'one', classCode: 'NT118', className: 'Phát triển ứng dụng',
      closedSessionCount: 0, presentCount: 0, expectedCount: 0, attendanceRate: null,
    }],
  }),
}))

it('hiển thị số liệu và trạng thái chưa có chuyên cần theo lớp', async () => {
  render(<MemoryRouter><QueryClientProvider client={new QueryClient()}>
    <DashboardPage />
  </QueryClientProvider></MemoryRouter>)

  expect(await screen.findByText('12')).toBeInTheDocument()
  expect(await screen.findByText('Chưa có dữ liệu')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /NT118/ })).toHaveAttribute('href', '/classes/one')
  expect(getOverview).toHaveBeenCalled()
  expect(getAttendanceByClass).toHaveBeenCalledWith({ semester: '', page: 0, size: 10 }, expect.any(AbortSignal))
})
