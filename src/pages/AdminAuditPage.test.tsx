import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { listAuditEvents } from '../services/auditService'
import { AdminAuditPage } from './AdminAuditPage'

vi.mock('../services/auditService', () => ({ listAuditEvents: vi.fn() }))

it('lọc theo giờ Việt Nam, hiển thị metadata và cho tải trang tiếp', async () => {
  const actor = userEvent.setup()
  const event = { id: '1', actorId: 'admin-id', targetId: 'user-id', resourceType: 'USER',
    action: 'UPDATE', occurredAt: '2026-12-14T01:00:00Z', changedFields: ['fullName'] }
  vi.mocked(listAuditEvents).mockImplementation(async ({ page, from }) => ({
    page, size: 20, totalElements: from && page === 0 ? 21 : page === 1 ? 21 : 1,
    items: page === 1 ? [] : [event],
  }))
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <AdminAuditPage />
  </QueryClientProvider>)
  expect(await screen.findByText('14/12/2026 08:00')).toBeInTheDocument()
  expect(screen.getByText('Họ tên')).toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('Từ giờ Việt Nam'), { target: { value: '2026-12-14T08:00' } })
  fireEvent.change(screen.getByLabelText('Đến giờ Việt Nam'), { target: { value: '2026-12-14T09:00' } })
  await actor.click(screen.getByRole('combobox', { name: 'Loại dữ liệu' }))
  await actor.click(screen.getByRole('option', { name: 'Tài khoản' }))
  await actor.click(screen.getByRole('combobox', { name: 'Hành động' }))
  await actor.keyboard('{ArrowDown}{ArrowDown}{Enter}')
  expect(screen.getByRole('combobox', { name: 'Hành động' })).toHaveTextContent('Cập nhật')
  expect(listAuditEvents).toHaveBeenCalledTimes(1)
  await actor.click(screen.getByRole('button', { name: 'Áp dụng' }))
  await waitFor(() => expect(listAuditEvents).toHaveBeenLastCalledWith(expect.objectContaining({
    from: '2026-12-14T01:00:00.000Z', to: '2026-12-14T02:00:00.000Z', resourceType: 'USER', action: 'UPDATE', page: 0,
  }), expect.anything()))
  await actor.click(await screen.findByRole('button', { name: 'Trang sau' }))
  expect(await screen.findByText('Chưa có sự kiện phù hợp.')).toBeInTheDocument()
  expect(listAuditEvents).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, resourceType: 'USER', action: 'UPDATE' }), expect.anything())
})
