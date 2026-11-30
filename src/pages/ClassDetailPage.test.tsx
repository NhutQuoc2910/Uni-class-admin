import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { archiveClass, getClassDetail, restoreClass, type AdminClassDetail } from '../services/classService'
import { setSession } from '../services/session'
import { ClassDetailPage } from './ClassDetailPage'

const info: AdminClassDetail = {
  id: 'one',
  code: 'NT118',
  name: 'Phát triển ứng dụng',
  lecturerName: 'Minh An',
  memberCount: 2,
  status: 'ACTIVE',
  semester: 'HK1',
  room: 'B305',
  inviteCode: 'NT118X',
  createdAt: '2026-09-01T00:00:00Z',
  assignmentCount: 3,
  materialCount: 4,
  openSessionCount: 1,
  schedules: [
    {
      id: 's1',
      dayOfWeek: 1,
      startTime: '07:30:00',
      endTime: '10:00:00',
      room: 'B3.04',
      startDate: '2026-09-01',
      endDate: '2026-12-31',
    },
    {
      id: 's2',
      dayOfWeek: 7,
      startTime: '13:30:00',
      endTime: '16:00:00',
      room: 'C1.02',
      startDate: '2026-09-01',
      endDate: '2026-12-31',
    },
  ],
  members: [
    {
      studentId: 'st-1',
      fullName: 'Nguyễn An',
      email: 'an@uniclass.app',
      studentCode: '24520001',
      joinedAt: '2026-09-02T00:00:00Z',
      presentCount: 4,
      eligibleSessionCount: 5,
      absenceRate: 20.0,
      absenceWarning: false,
    },
    {
      studentId: 'st-2',
      fullName: 'Trần Bình',
      email: 'binh@uniclass.app',
      studentCode: '24520002',
      joinedAt: '2026-09-02T00:00:00Z',
      presentCount: 7999,
      eligibleSessionCount: 10000,
      absenceRate: 20.0,
      absenceWarning: true,
    },
  ],
  attendance: {
    classId: 'one',
    classCode: 'NT118',
    className: 'Phát triển ứng dụng',
    closedSessionCount: 1,
    presentCount: 1,
    expectedCount: 2,
    attendanceRate: 50,
  },
}

vi.mock('../services/classService', () => ({
  archiveClass: vi.fn(),
  getClassDetail: vi.fn(),
  restoreClass: vi.fn(),
}))

beforeEach(() => {
  vi.resetAllMocks()
  setSession({
    token: 'local-session',
    user: { id: 'admin', email: 'admin@uniclass.app', fullName: 'Quản trị', role: 'ROLE_ADMIN' },
  })
})

afterEach(() => setSession(null))

function renderDetail() {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/classes/one']}>
        <Routes>
          <Route path="/classes/:id" element={<ClassDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

it('giữ trạng thái hoạt động khi vẫn còn phiên mở', async () => {
  const actor = userEvent.setup()
  vi.mocked(getClassDetail).mockResolvedValue(info)
  const failure = new AxiosError('Conflict')
  failure.response = { status: 409, data: {} } as typeof failure.response
  vi.mocked(archiveClass).mockRejectedValue(failure)

  renderDetail()

  await actor.click(await screen.findByRole('button', { name: 'Lưu trữ lớp' }))
  const dialog = screen.getByRole('dialog')
  expect(within(dialog).getByText(/NT118/)).toBeInTheDocument()
  await actor.click(within(dialog).getByRole('button', { name: 'Xác nhận lưu trữ' }))
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('chốt phiên điểm danh')
  expect(archiveClass).toHaveBeenCalledExactlyOnceWith('one')
  expect(screen.getByText('Đang hoạt động')).toBeInTheDocument()
})

it('hiển thị skeleton, tab thành viên cảnh báo vắng > 20% và lịch học 1..7 sang T2..CN', async () => {
  const actor = userEvent.setup()
  let resolveDetail!: (value: AdminClassDetail) => void
  vi.mocked(getClassDetail).mockReturnValueOnce(new Promise(res => { resolveDetail = res }))

  renderDetail()
  expect(screen.getByRole('status', { name: 'Đang tải dữ liệu' })).toHaveAttribute('aria-busy', 'true')

  resolveDetail(info)

  expect(await screen.findByText('NT118X')).toBeInTheDocument()
  expect(screen.getByText('50%')).toBeInTheDocument()

  await actor.click(screen.getByRole('tab', { name: /Thành viên/i }))
  expect(screen.getByText('Trần Bình')).toBeInTheDocument()
  expect(screen.getByText(/Vắng > 20%/)).toBeInTheDocument()
  expect(screen.getByText(/2\.001\/10\.000|2001\/10000/)).toBeInTheDocument()

  await actor.click(screen.getByRole('tab', { name: /Lịch học & Học vụ/i }))
  expect(screen.getByText('Thứ 2')).toBeInTheDocument()
  expect(screen.getByText('Chủ nhật')).toBeInTheDocument()
  expect(screen.getByText('07:30 – 10:00')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /Bài tập của lớp/i })).toHaveAttribute(
    'href',
    '/academics?tab=assignments&classId=one',
  )
  expect(screen.getByRole('link', { name: /Học liệu của lớp/i })).toHaveAttribute(
    'href',
    '/academics?tab=materials&classId=one',
  )
})

it('cho phép khôi phục lớp đã lưu trữ và xử lý isUncertainWrite', async () => {
  const actor = userEvent.setup()
  const archivedInfo: AdminClassDetail = { ...info, status: 'ARCHIVED' }
  const activeInfo: AdminClassDetail = { ...info, status: 'ACTIVE' }

  vi.mocked(getClassDetail).mockResolvedValue(archivedInfo)
  const timeoutFailure = new AxiosError('Gateway timeout')
  timeoutFailure.response = { status: 504, data: {} } as typeof timeoutFailure.response
  vi.mocked(restoreClass)
    .mockRejectedValueOnce(timeoutFailure)
    .mockImplementationOnce(async () => {
      vi.mocked(getClassDetail).mockResolvedValue(activeInfo)
      return activeInfo
    })

  renderDetail()

  await actor.click(await screen.findByRole('button', { name: 'Khôi phục lớp' }))
  let dialog = screen.getByRole('dialog')
  expect(within(dialog).getByText(/NT118/)).toBeInTheDocument()
  await actor.click(within(dialog).getByRole('button', { name: 'Xác nhận khôi phục' }))

  expect(await within(dialog).findByRole('alert')).toHaveTextContent('Chưa xác nhận được kết quả')
  await actor.click(within(dialog).getByRole('button', { name: 'Tải lại trạng thái' }))
  expect(getClassDetail).toHaveBeenCalledTimes(2)

  await actor.click(await screen.findByRole('button', { name: 'Khôi phục lớp' }))
  dialog = screen.getByRole('dialog')
  await actor.click(within(dialog).getByRole('button', { name: 'Xác nhận khôi phục' }))

  expect(restoreClass).toHaveBeenCalledTimes(2)
  expect(await screen.findByText('Đang hoạt động')).toBeInTheDocument()
})

it('hỗ trợ điều hướng bàn phím ArrowRight/End/Home và liên kết ARIA trên Tabs', async () => {
  const actor = userEvent.setup()
  vi.mocked(getClassDetail).mockResolvedValue(info)

  renderDetail()

  const overviewTab = await screen.findByRole('tab', { name: /Tổng quan/i })
  const membersTab = screen.getByRole('tab', { name: /Thành viên/i })
  const scheduleTab = screen.getByRole('tab', { name: /Lịch học & Học vụ/i })

  expect(overviewTab).toHaveAttribute('tabindex', '0')
  expect(membersTab).toHaveAttribute('tabindex', '-1')
  expect(overviewTab).toHaveAttribute('aria-controls')

  overviewTab.focus()
  await actor.keyboard('{ArrowRight}')
  expect(membersTab).toHaveFocus()
  expect(membersTab).toHaveAttribute('aria-selected', 'true')
  expect(membersTab).toHaveAttribute('tabindex', '0')
  expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', membersTab.id)

  await actor.keyboard('{End}')
  expect(scheduleTab).toHaveFocus()
  expect(scheduleTab).toHaveAttribute('aria-selected', 'true')

  await actor.keyboard('{Home}')
  expect(overviewTab).toHaveFocus()
  expect(overviewTab).toHaveAttribute('aria-selected', 'true')
})
