import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { App } from '../App'
import { ThemeProvider } from '../context/ThemeContext'
import { loginAdmin } from '../services/authService'
import { setSession } from '../services/session'
import { SemestersPage } from './SemestersPage'

vi.mock('../services/authService', () => ({ loginAdmin: vi.fn() }))
import { archiveSemester, createSemester, deleteSemester, listSemesters, updateSemester, type AdminSemester } from '../services/semesterService'
import { fromVietnamInstant, toVietnamInstant } from '../lib/semesterDateTime'

vi.mock('../services/semesterService', () => ({
  archiveSemester: vi.fn(), createSemester: vi.fn(), deleteSemester: vi.fn(),
  listSemesters: vi.fn(), updateSemester: vi.fn(),
}))

const current: AdminSemester = {
  id: 'active', name: 'HK1 2026-2027', startDate: '2026-12-01', endDate: '2027-03-01',
  enrollmentOpenAt: '2026-12-08T01:00:00Z', enrollmentCloseAt: '2026-12-20T01:00:00Z',
  autoArchiveAt: '2027-03-03T01:00:00Z', status: 'ACTIVE', effectiveStatus: 'ACTIVE',
  classCount: 4, activeClassCount: 3, archivedAt: null, requiresConfiguration: false, defaultSelected: true,
}

const legacy: AdminSemester = {
  ...current, id: 'legacy', name: 'Học kỳ cũ', startDate: null, endDate: null,
  enrollmentOpenAt: null, enrollmentCloseAt: null, autoArchiveAt: null,
  classCount: 0, activeClassCount: 0, requiresConfiguration: true, defaultSelected: false,
}

function renderPage(queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  return render(<QueryClientProvider client={queryClient}><SemestersPage /></QueryClientProvider>)
}

function row(name: string) {
  return screen.getByRole('row', { name: new RegExp(name) })
}

it('allows deleting a semester that still has classes', async () => {
  vi.mocked(listSemesters).mockResolvedValue([current])
  const user = userEvent.setup()
  renderPage()
  await screen.findByText(current.name)
  await user.click(within(row(current.name)).getByRole('button', { name: 'Xóa' }))
  expect(screen.getByRole('dialog')).toHaveTextContent(/4 lớp/)
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Hủy' }))
  expect(deleteSemester).not.toHaveBeenCalled()
})

function fill(dialog: HTMLElement) {
  for (const [label, value] of Object.entries({
    'Ngày bắt đầu': '2026-12-01',
    'Ngày kết thúc': '2027-03-01',
    'Mở đăng ký': '2026-12-08T08:00',
    'Đóng đăng ký': '2026-12-20T08:00',
    'Tự lưu trữ': '2027-03-03T08:00',
  })) fireEvent.change(within(dialog).getByLabelText(label), { target: { value } })
}

describe('SemestersPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(listSemesters).mockImplementation(async ({ status } = {}) => status === 'ARCHIVED' ? [] : [current, legacy])
    vi.mocked(updateSemester).mockResolvedValue(current)
  })

  afterEach(() => {
    setSession(null)
    vi.useRealTimers()
  })

  it('returns to the protected semester route after signing in', async () => {
    vi.mocked(loginAdmin).mockResolvedValue({
      token: 'fixture', user: { id: 'admin', fullName: 'Admin', role: 'ROLE_ADMIN', email: 'admin@uit.edu.vn' },
    })
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={['/semesters']}>
      <ThemeProvider><App /></ThemeProvider>
    </MemoryRouter></QueryClientProvider>)
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('Email'), 'admin@uit.edu.vn')
    await user.type(screen.getByPlaceholderText('Nhập mật khẩu quản trị'), 'fixture')
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
    expect(await screen.findByRole('heading', { name: 'Quản lý học kỳ' })).toBeInTheDocument()
  })

  it('shows only terms in their teaching dates in the current filter', async () => {
    vi.setSystemTime(new Date('2026-12-15T00:00:00Z'))
    const ended: AdminSemester = { ...current, id: 'ended', name: 'Học kỳ đã kết thúc', endDate: '2026-12-10' }
    vi.mocked(listSemesters).mockResolvedValue([current, legacy, ended])
    renderPage()
    await screen.findByText(ended.name)
    fireEvent.click(screen.getByRole('combobox', { name: 'Trạng thái' }))
    fireEvent.mouseDown(screen.getByRole('option', { name: 'Đang diễn ra' }))
    await waitFor(() => expect(listSemesters).toHaveBeenCalledWith({ status: 'ACTIVE' }, expect.any(AbortSignal)))
    expect(await screen.findByText(current.name)).toBeInTheDocument()
    expect(screen.queryByText(legacy.name)).not.toBeInTheDocument()
    expect(screen.queryByText(ended.name)).not.toBeInTheDocument()
  })

  it('requests the selected status and shows legacy dates as blank', async () => {
    renderPage()
    await screen.findByText(legacy.name)
    expect(within(row(legacy.name)).getByText('Cần xác nhận')).toBeInTheDocument()
    expect(within(row(legacy.name)).getAllByRole('cell').slice(0, 3).every(cell => cell.textContent === '')).toBe(true)
    fireEvent.click(screen.getByRole('combobox', { name: 'Trạng thái' }))
    fireEvent.mouseDown(screen.getByRole('option', { name: 'Đã lưu trữ' }))
    await waitFor(() => expect(listSemesters).toHaveBeenCalledWith({ status: 'ARCHIVED' }, expect.any(AbortSignal)))
    expect(await screen.findByText('Chưa có học kỳ phù hợp.')).toBeInTheDocument()
  })

  it('edits a legacy semester with five dates and shows stored UTC times in Vietnam time', async () => {
    renderPage()
    await screen.findByText(legacy.name)
    fireEvent.click(within(row(legacy.name)).getByRole('button', { name: 'Sửa' }))
    let dialog = screen.getByRole('dialog')
    expect(within(dialog).getByLabelText('Mở đăng ký')).toHaveValue('')
    fill(dialog)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu học kỳ' }))
    await waitFor(() => expect(updateSemester).toHaveBeenCalledWith('legacy', {
      name: legacy.name, startDate: '2026-12-01', endDate: '2027-03-01',
      enrollmentOpenAt: '2026-12-08T01:00:00.000Z',
      enrollmentCloseAt: '2026-12-20T01:00:00.000Z',
      autoArchiveAt: '2027-03-03T01:00:00.000Z',
    }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    fireEvent.click(within(row(current.name)).getByRole('button', { name: 'Sửa' }))
    dialog = screen.getByRole('dialog')
    expect(within(dialog).getByLabelText('Mở đăng ký')).toHaveValue('2026-12-08T08:00')
  })

  it.each([40905, 40902])('blocks invalid schedules and shows the duplicate-name conflict (%i)', async code => {
    const conflict = { isAxiosError: true, response: { status: 409, data: { code } } }
    vi.mocked(createSemester).mockRejectedValue(conflict)
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Tạo học kỳ' }))
    const dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Tên học kỳ'), { target: { value: current.name } })
    fill(dialog)
    fireEvent.change(within(dialog).getByLabelText('Đóng đăng ký'), { target: { value: '2026-12-07T08:00' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu học kỳ' }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/giờ đóng/i)
    expect(createSemester).not.toHaveBeenCalled()
    fill(dialog)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu học kỳ' }))
    expect(await within(dialog).findByText('Tên học kỳ đã tồn tại.')).toBeInTheDocument()
  })

  it('confirms archive counts and allows deletion with existing classes', async () => {
    vi.mocked(archiveSemester).mockResolvedValue({ archivedClassCount: 3, closedSessionCount: 2 })
    vi.mocked(deleteSemester).mockImplementation(async () => {
      vi.mocked(listSemesters).mockResolvedValue([legacy])
    })
    renderPage()
    await screen.findByText(current.name)
    fireEvent.click(within(row(current.name)).getByRole('button', { name: 'Lưu trữ ngay' }))
    let dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText(/3 lớp đang hoạt động/i)).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu trữ' }))
    expect(await screen.findByText(/Đã lưu trữ 3 lớp.*chốt 2 phiên/i)).toBeInTheDocument()
    fireEvent.click(within(row(current.name)).getByRole('button', { name: 'Xóa' }))
    dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Xóa học kỳ' }))
    expect(await screen.findByText('Đã xóa học kỳ.')).toBeInTheDocument()
    expect(deleteSemester).toHaveBeenCalledWith(current.id)
    await waitFor(() => expect(screen.queryByText(current.name)).not.toBeInTheDocument())
  })

  it('does not repeat an uncertain write before reloading its catalog', async () => {
    vi.mocked(archiveSemester).mockRejectedValue({ isAxiosError: true })
    renderPage()
    await screen.findByText(current.name)
    fireEvent.click(within(row(current.name)).getByRole('button', { name: 'Lưu trữ ngay' }))
    const dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu trữ' }))
    const refresh = await within(dialog).findByRole('button', { name: 'Tải lại trạng thái' })
    expect(within(dialog).queryByRole('button', { name: 'Lưu trữ' })).not.toBeInTheDocument()
    fireEvent.click(refresh)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(archiveSemester).toHaveBeenCalledTimes(1)
    expect(listSemesters).toHaveBeenCalledTimes(2)
  })

  it('requires a refresh after leaving and returning to an uncertain write', async () => {
    vi.mocked(archiveSemester).mockRejectedValue({ isAxiosError: true })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const { unmount } = renderPage(client)
    await screen.findByText(current.name)
    fireEvent.click(within(row(current.name)).getByRole('button', { name: 'Lưu trữ ngay' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Lưu trữ' }))
    await screen.findByRole('button', { name: 'Tải lại trạng thái' })

    unmount()
    renderPage(client)
    expect(screen.getByRole('button', { name: 'Tạo học kỳ' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Tải lại trạng thái' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Tạo học kỳ' })).toBeEnabled())
  })

  it('rejects invalid local dates and preserves sub-minute times when editing', () => {
    expect(() => toVietnamInstant('2026-02-30T08:00')).toThrow()
    expect(() => toVietnamInstant('2026-12-08T24:00')).toThrow()
    expect(toVietnamInstant('2026-12-08T08:00')).toBe('2026-12-08T01:00:00.000Z')
    expect(fromVietnamInstant('2026-12-08T01:00:02.300Z')).toBe('2026-12-08T08:00:02.300')
  })
})
