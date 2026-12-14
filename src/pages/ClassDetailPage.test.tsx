import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { api } from '../services/api'
import {
  addClassMember, archiveClass, cancelClassWrite, deleteClass, getClassDetail, removeClassMember, restoreClass, updateClass,
  type AdminClassDetail,
} from '../services/classService'
import { setSession } from '../services/session'
import { listUsers } from '../services/userService'
import { classAttendanceSummary, studentAttendanceSummary } from '../test/attendanceFixtures'
import { FIRST_SEMESTER_ID, SECOND_SEMESTER_ID } from '../test/semesterFixtures'
import { ClassDetailPage } from './ClassDetailPage'

const info: AdminClassDetail = {
  id: 'one',
  code: 'NT118',
  name: 'Phát triển ứng dụng',
  lecturerName: 'Minh An',
  memberCount: 2,
  status: 'ACTIVE',
  semester: 'HK1',
  semesterId: 'term-1',
  lecturerId: 'lecturer-1',
  room: 'B305',
  maxStudents: 1,
  visibilityOverride: 'FORCE_PRIVATE',
  effectiveVisibility: 'PRIVATE',
  enrollmentOpenAt: null,
  enrollmentCloseAt: null,
  inheritsSemesterWindow: true,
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
      absenceWarning: true,
      attendanceSummary: studentAttendanceSummary,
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
      absenceWarning: false,
      attendanceSummary: {
        ...studentAttendanceSummary,
        plannedLessonCount: 504,
        completedLessonCount: 300,
        closedSessionCount: 275,
        presentCount: 171,
        expectedCount: 300,
        recordedAbsentCount: 101,
        plannedExpectedCount: 504,
        rate: 57,
      },
    },
  ],
  attendance: {
    classId: 'one',
    classCode: 'NT118',
    className: 'Phát triển ứng dụng',
    closedSessionCount: 5,
    presentCount: 1,
    expectedCount: 2,
    attendanceRate: 50,
    attendanceSummary: classAttendanceSummary,
  },
}

vi.mock('../services/classService', async importOriginal => ({
  ...await importOriginal<typeof import('../services/classService')>(),
  addClassMember: vi.fn(),
  archiveClass: vi.fn(),
  cancelClassWrite: vi.fn(),
  deleteClass: vi.fn(),
  getClassDetail: vi.fn(),
  removeClassMember: vi.fn(),
  restoreClass: vi.fn(),
  updateClass: vi.fn(),
}))

vi.mock('../services/userService', () => ({ listUsers: vi.fn() }))

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(api, 'request').mockResolvedValue({
    data: { success: true, data: { items: [], page: 0, size: 20, totalElements: 0 } },
  })
  setSession({
    token: 'local-session',
    user: { id: 'admin', email: 'admin@uniclass.app', fullName: 'Quản trị', role: 'ROLE_ADMIN' },
  })
})

afterEach(() => {
  vi.restoreAllMocks()
  setSession(null)
})

function renderDetail(entry = '/classes/one', client = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/classes/:id" element={<ClassDetailPage />} />
          <Route path="/classes" element={<h1>Danh sách sau khi xóa</h1>} />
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
  expect(archiveClass).toHaveBeenCalledExactlyOnceWith('one', expect.any(String))
  expect(screen.getByText('Đang hoạt động')).toBeInTheDocument()
})

it.each([
  ['đã học chưa điểm danh', { ...classAttendanceSummary, presentCount: 0, closedSessionCount: 0, rate: 0 }, '0%'],
  ['chưa có buổi đã học', { ...classAttendanceSummary, presentCount: 0, expectedCount: 0, completedLessonCount: 0, closedSessionCount: 0, rate: null }, '—'],
  ['API cũ', undefined, '—'],
] as const)('hiển thị chuyên cần lớp khi %s', async (_scenario, attendanceSummary, expected) => {
  vi.mocked(getClassDetail).mockResolvedValue({
    ...info,
    attendance: { ...info.attendance, attendanceSummary },
  })

  renderDetail()

  const attendance = within(await screen.findByRole('region', { name: 'Chuyên cần' }))
  expect(attendance.getByText('Tỷ lệ chuyên cần').nextElementSibling).toHaveTextContent(expected)
})

it('hiển thị skeleton, tab thành viên cảnh báo vắng > 20% và lịch học 1..7 sang T2..CN', async () => {
  const actor = userEvent.setup()
  let resolveDetail!: (value: AdminClassDetail) => void
  vi.mocked(getClassDetail).mockReturnValueOnce(new Promise(res => { resolveDetail = res }))

  renderDetail()
  expect(screen.getByRole('status', { name: 'Đang tải dữ liệu' })).toHaveAttribute('aria-busy', 'true')

  resolveDetail(info)

  expect(await screen.findByText('NT118X')).toBeInTheDocument()
  const attendance = within(screen.getByRole('region', { name: 'Chuyên cần' }))
  expect(attendance.getByText('57,1%')).toBeVisible()
  expect(attendance.getByText('140')).toBeVisible()
  expect(attendance.getByText('80')).toBeVisible()
  expect(attendance.getByText('5')).toBeVisible()

  await actor.click(screen.getByRole('tab', { name: /Thành viên/i }))
  const exact = within(screen.getByRole('row', { name: /Nguyễn An/ }))
  expect(exact.getByText('57,1%')).toBeVisible()
  expect(exact.getByText('4/7')).toBeVisible()
  expect(exact.getByText('20%')).toBeVisible()
  expect(exact.queryByText(/Vắng > 20%/)).not.toBeInTheDocument()

  const warned = within(screen.getByRole('row', { name: /Trần Bình/ }))
  expect(warned.getByText('20%')).toBeVisible()
  expect(warned.getByText('Vắng > 20%')).toBeVisible()
  expect(warned.getByText('101/504 buổi vắng đã ghi nhận / theo lịch cả khóa')).toBeVisible()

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

it.each([
  {
    statusBefore: 'ARCHIVED', statusAfter: 'ACTIVE', write: restoreClass, button: 'Khôi phục lớp',
    confirm: 'Xác nhận khôi phục', before: 'Lớp vẫn đang lưu trữ. Chưa xác nhận được kết quả khôi phục.',
    observed: 'Lớp đang hoạt động. Chưa xác nhận được kết quả khôi phục.', done: 'Đã khôi phục lớp học.',
  },
  {
    statusBefore: 'ACTIVE', statusAfter: 'ARCHIVED', write: archiveClass, button: 'Lưu trữ lớp',
    confirm: 'Xác nhận lưu trữ', before: 'Lớp vẫn đang hoạt động. Chưa xác nhận được kết quả lưu trữ.',
    observed: 'Lớp hiện ở trạng thái lưu trữ. Chưa xác nhận được kết quả lưu trữ.', done: 'Đã lưu trữ lớp học.',
  },
] as const)('giữ khóa và chỉ báo hoàn tất sau khi yêu cầu $button được xác nhận', async ({
  statusBefore, statusAfter, write, button, confirm, before, observed, done,
}) => {
  const actor = userEvent.setup()
  vi.mocked(getClassDetail).mockResolvedValue({ ...info, status: statusBefore })
  const timeoutFailure = new AxiosError('Gateway timeout')
  timeoutFailure.response = { status: 504, data: {} } as typeof timeoutFailure.response
  vi.mocked(write).mockRejectedValueOnce(timeoutFailure)
  vi.mocked(cancelClassWrite).mockResolvedValueOnce('APPLIED')

  renderDetail('/classes/one', new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 15_000 } } }))

  await actor.click(await screen.findByRole('button', { name: button }))
  const dialog = within(screen.getByRole('dialog'))
  expect(dialog.getByText(/NT118/)).toBeInTheDocument()
  await actor.click(dialog.getByRole('button', { name: confirm }))

  expect(await dialog.findByRole('alert')).toHaveTextContent('Chưa xác nhận được kết quả')
  await actor.click(dialog.getByRole('button', { name: 'Tải lại trạng thái' }))
  expect(await dialog.findByText(before)).toBeVisible()
  expect(dialog.queryByRole('button', { name: confirm })).not.toBeInTheDocument()
  vi.mocked(getClassDetail).mockResolvedValue({ ...info, status: statusAfter })
  await actor.click(dialog.getByRole('button', { name: 'Tải lại trạng thái' }))
  expect(await dialog.findByText(observed)).toBeVisible()
  expect(screen.queryByText(done)).not.toBeInTheDocument()
  await actor.click(dialog.getByRole('button', { name: 'Hủy yêu cầu chưa xác nhận' }))
  expect(await screen.findByText(done)).toBeVisible()
  expect(write).toHaveBeenCalledTimes(1)
  expect(cancelClassWrite).toHaveBeenCalledExactlyOnceWith(vi.mocked(write).mock.calls[0][1])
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

it('giữ kỳ cũ không còn selectable và giữ trần khi lớp vượt sĩ số, hoặc đổi sang kỳ đang chọn được', async () => {
  const actor = userEvent.setup()
  vi.mocked(getClassDetail).mockResolvedValue(info)
  vi.mocked(updateClass).mockResolvedValue(info)
  vi.spyOn(api, 'request').mockResolvedValue({
    data: { success: true, data: [{
      id: 'term-2', name: 'HK2', defaultSelected: true, enrollmentOpenAt: '2026-12-01T01:00:00Z',
      enrollmentCloseAt: '2027-01-01T01:00:00Z', autoArchiveAt: '2027-01-20T17:00:00Z',
    }] },
  })

  renderDetail()
  const edit = await screen.findByRole('button', { name: 'Chỉnh sửa lớp' })
  expect(screen.getByText('2/1')).toBeInTheDocument()
  expect(screen.getByText('Riêng tư')).toBeInTheDocument()
  await actor.click(edit)
  const dialog = within(screen.getByRole('dialog', { name: 'Chỉnh sửa lớp' }))
  expect(dialog.getByRole('combobox', { name: 'Học kỳ' })).toHaveValue('term-1')
  await actor.click(dialog.getByRole('button', { name: 'Lưu thay đổi' }))
  expect(updateClass).toHaveBeenNthCalledWith(1, 'one', expect.objectContaining({
    semesterId: 'term-1', lecturerId: 'lecturer-1', maxStudents: 1, enrollmentOpenAt: null, enrollmentCloseAt: null,
  }), expect.any(String))
  await screen.findByText('Đã cập nhật lớp học.')
  await actor.click(edit)
  await actor.selectOptions(dialogForEdit().getByRole('combobox', { name: 'Học kỳ' }), 'term-2')
  await actor.click(dialogForEdit().getByRole('button', { name: 'Lưu thay đổi' }))
  expect(updateClass).toHaveBeenNthCalledWith(2, 'one', expect.objectContaining({
    semesterId: 'term-2', maxStudents: 1, enrollmentOpenAt: null, enrollmentCloseAt: null,
  }), expect.any(String))
})

it.each(['AUTO', 'FORCE_PUBLIC'] as const)('chỉ giữ Mở ngay ở kỳ hiện tại không còn selectable khi lớp đã lưu %s', async savedVisibility => {
  const actor = userEvent.setup()
  vi.mocked(getClassDetail).mockResolvedValue({ ...info, visibilityOverride: savedVisibility })
  vi.mocked(updateClass).mockResolvedValue(info)
  vi.spyOn(api, 'request').mockResolvedValue({
    data: { success: true, data: [{ id: 'term-2', name: 'HK2', defaultSelected: true }] },
  })
  renderDetail()
  await actor.click(await screen.findByRole('button', { name: 'Chỉnh sửa lớp' }))
  const dialog = dialogForEdit()
  const semester = dialog.getByRole('combobox', { name: 'Học kỳ' })
  const visibility = dialog.getByRole('combobox', { name: 'Chế độ đăng ký' })
  await dialog.findByRole('option', { name: 'HK2' })
  await actor.selectOptions(semester, 'term-2')
  await actor.selectOptions(visibility, 'FORCE_PUBLIC')
  await actor.selectOptions(semester, 'term-1')
  expect(visibility).toHaveValue(savedVisibility)
  await actor.click(dialog.getByRole('button', { name: 'Lưu thay đổi' }))
  expect(updateClass).toHaveBeenCalledExactlyOnceWith('one', expect.objectContaining({
    semesterId: 'term-1',
    visibilityOverride: savedVisibility,
  }), expect.any(String))
})

function dialogForEdit() {
  return within(screen.getByRole('dialog', { name: 'Chỉnh sửa lớp' }))
}

it('yêu cầu chọn giảng viên lại sau khi bắt đầu tìm tài khoản khác', async () => {
  const actor = userEvent.setup()
  vi.mocked(getClassDetail).mockResolvedValue(info)
  vi.spyOn(api, 'request').mockResolvedValue({ data: { success: true, data: [] } })
  vi.mocked(listUsers).mockResolvedValue({ items: [], page: 0, size: 20, totalElements: 0 })
  renderDetail()

  await actor.click(await screen.findByRole('button', { name: 'Chỉnh sửa lớp' }))
  const dialog = dialogForEdit()
  const lecturer = dialog.getByRole('combobox', { name: 'Giảng viên phụ trách' })
  const save = dialog.getByRole('button', { name: 'Lưu thay đổi' })
  expect(lecturer).toHaveValue('Minh An')
  expect(save).toBeEnabled()
  await actor.clear(lecturer)
  await actor.type(lecturer, 'Cường')
  await actor.tab()
  expect(save).toBeDisabled()
  expect(lecturer).toHaveValue('')
  expect(updateClass).not.toHaveBeenCalled()
})

it('giữ hộp thoại sửa lớp đến khi tải lại thành công đúng lớp đã gửi', async () => {
  const actor = userEvent.setup()
  vi.mocked(getClassDetail).mockResolvedValueOnce(info)
    .mockRejectedValueOnce(new Error('Chưa đọc được cấu hình lớp.'))
    .mockResolvedValue({ ...info, room: 'B306' })
  vi.mocked(updateClass).mockRejectedValue(new AxiosError('Timeout'))
  vi.spyOn(api, 'request').mockResolvedValue({ data: { success: true, data: [] } })
  renderDetail()

  await actor.click(await screen.findByRole('button', { name: 'Chỉnh sửa lớp' }))
  const dialog = dialogForEdit()
  await actor.clear(dialog.getByLabelText('Phòng học'))
  await actor.type(dialog.getByLabelText('Phòng học'), 'B306')
  await actor.click(dialog.getByRole('button', { name: 'Lưu thay đổi' }))
  const refresh = await dialog.findByRole('button', { name: 'Tải lại dữ liệu' })
  expect(dialog.getByRole('button', { name: 'Hủy' })).toBeDisabled()
  await actor.click(refresh)
  expect(await dialog.findByText(/Chưa đọc được cấu hình lớp/)).toBeInTheDocument()
  await actor.click(refresh)
  expect(await dialog.findByText('Lớp NT118 đã có cấu hình vừa gửi.')).toBeInTheDocument()
  vi.mocked(cancelClassWrite).mockResolvedValueOnce('APPLIED')
  await actor.click(dialog.getByRole('button', { name: 'Hủy yêu cầu chưa xác nhận' }))
  expect(await screen.findByText('Đã cập nhật lớp học.')).toBeVisible()
  expect(getClassDetail).toHaveBeenNthCalledWith(3, 'one', expect.any(AbortSignal))
  expect(updateClass).toHaveBeenCalledTimes(1)
})

it('giữ chi tiết mới hơn trong cache khi lượt đọc đối soát chậm hơn', async () => {
  const actor = userEvent.setup()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const submitted = { ...info, room: 'B306' }
  const newer = { ...info, room: 'B307' }
  const latest = { ...info, room: 'B308' }
  let finishRecovery!: (data: AdminClassDetail) => void
  let finishCanonical!: (data: AdminClassDetail) => void
  let canonicalSignal!: AbortSignal
  const getDetail = vi.mocked(getClassDetail)
  getDetail.mockResolvedValueOnce(info)
    .mockImplementationOnce(() => new Promise(resolve => { finishRecovery = resolve }))
    .mockResolvedValueOnce(newer)
    .mockImplementationOnce((_classId, signal) => {
      canonicalSignal = signal!
      return new Promise(resolve => { finishCanonical = resolve })
    })
  vi.mocked(updateClass).mockRejectedValue(new AxiosError('Timeout'))
  vi.spyOn(api, 'request').mockResolvedValue({ data: { success: true, data: [] } })
  renderDetail('/classes/one', client)
  await actor.click(await screen.findByRole('button', { name: 'Chỉnh sửa lớp' }))
  const dialog = dialogForEdit()
  await actor.clear(dialog.getByLabelText('Phòng học'))
  await actor.type(dialog.getByLabelText('Phòng học'), 'B306')
  await actor.click(dialog.getByRole('button', { name: 'Lưu thay đổi' }))
  await actor.click(await dialog.findByRole('button', { name: 'Tải lại dữ liệu' }))
  await waitFor(() => expect(finishRecovery).toBeDefined())

  const detailKey = ['class', 'one']
  await act(() => client.refetchQueries({ queryKey: detailKey, exact: true }))
  expect(client.getQueryData(detailKey)).toEqual(newer)
  const canonicalUpdatedAt = client.getQueryState(detailKey)?.dataUpdatedAt

  let canonicalRead!: Promise<void>
  act(() => { canonicalRead = client.refetchQueries({ queryKey: detailKey, exact: true }) })
  await waitFor(() => expect(finishCanonical).toBeDefined())
  await act(async () => finishRecovery(submitted))

  expect(await dialog.findByText('Lớp NT118 đã có cấu hình vừa gửi.')).toBeVisible()
  expect(canonicalSignal.aborted).toBe(false)
  expect(client.getQueryData(detailKey)).toEqual(newer)
  expect(client.getQueryState(detailKey)?.dataUpdatedAt).toBe(canonicalUpdatedAt)
  await act(async () => {
    finishCanonical(latest)
    await canonicalRead
  })
  expect(client.getQueryData(detailKey)).toEqual(latest)
})

it('đối chiếu danh sách sinh viên của đúng lớp sau khi thao tác thêm mất phản hồi', async () => {
  const actor = userEvent.setup()
  const course = { ...info, maxStudents: 60, memberCount: 0, members: [] }
  vi.mocked(getClassDetail).mockResolvedValueOnce(course)
    .mockResolvedValueOnce(course)
    .mockResolvedValue({ ...course, memberCount: 1, members: [info.members![0]] })
  vi.mocked(addClassMember).mockRejectedValue(new AxiosError('Timeout'))
  vi.mocked(listUsers).mockResolvedValue({
    items: [{ id: 'st-1', fullName: 'Nguyễn An', email: 'an@uniclass.app', role: 'ROLE_STUDENT', status: 'ACTIVE' }],
    page: 0, size: 20, totalElements: 1,
  })
  renderDetail()

  await actor.click(await screen.findByRole('tab', { name: /Thành viên/i }))
  await actor.click(screen.getByRole('button', { name: 'Thêm sinh viên' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Thêm sinh viên' }))
  await actor.type(dialog.getByRole('combobox', { name: 'Sinh viên' }), 'Nguyễn An')
  await actor.click(await dialog.findByRole('option', { name: /Nguyễn An/ }))
  await actor.click(dialog.getByRole('button', { name: 'Thêm sinh viên' }))
  const refresh = await dialog.findByRole('button', { name: 'Tải lại dữ liệu' })
  expect(dialog.getByRole('button', { name: 'Hủy' })).toBeDisabled()
  await actor.click(refresh)
  expect(await dialog.findByText('Chưa tìm thấy sinh viên đã chọn trong danh sách lớp vừa tải.')).toBeInTheDocument()
  expect(dialog.queryByRole('button', { name: 'Thêm sinh viên' })).not.toBeInTheDocument()
  await actor.click(refresh)
  expect(await dialog.findByText('Sinh viên đã có trong lớp.')).toBeInTheDocument()
  vi.mocked(cancelClassWrite).mockResolvedValueOnce('APPLIED')
  await actor.click(dialog.getByRole('button', { name: 'Hủy yêu cầu chưa xác nhận' }))
  expect(await screen.findByText('Đã thêm sinh viên vào lớp.')).toBeVisible()
  expect(getClassDetail).toHaveBeenNthCalledWith(3, 'one', expect.any(AbortSignal))
  expect(addClassMember).toHaveBeenCalledTimes(1)
})

it('đối soát lệnh xóa lớp sau khi mở lại trang và tải lại lần nữa sau lỗi đọc', async () => {
  const actor = userEvent.setup()
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  vi.mocked(getClassDetail).mockResolvedValue(info)
  vi.mocked(deleteClass).mockRejectedValue(new AxiosError('Timeout'))
  const first = renderDetail('/classes/one', client)
  await actor.click(await screen.findByRole('button', { name: 'Xóa lớp' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Xóa lớp' }))
  await actor.click(dialog.getByRole('button', { name: 'Xác nhận xóa lớp' }))
  await dialog.findByText(/Chưa xác nhận được kết quả/)
  first.unmount()

  vi.mocked(getClassDetail).mockRejectedValue(new Error('Chưa đọc được lớp.'))
  renderDetail('/classes/one', client)
  expect(await screen.findByRole('button', { name: 'Tải lại trạng thái' })).toBeInTheDocument()
  await screen.findByText('Chưa đọc được lớp.')
  const notFound = new AxiosError('Not found')
  notFound.response = { status: 404, data: {} } as typeof notFound.response
  vi.mocked(getClassDetail).mockRejectedValue(notFound)
  await actor.click(screen.getByRole('button', { name: 'Thử lại' }))
  expect(await screen.findByText('Không còn tìm thấy lớp học.')).toBeVisible()
  expect(screen.queryByRole('heading', { name: 'Danh sách sau khi xóa' })).not.toBeInTheDocument()
  vi.mocked(cancelClassWrite).mockResolvedValueOnce('APPLIED')
  await actor.click(screen.getByRole('button', { name: 'Hủy yêu cầu chưa xác nhận' }))
  expect(await screen.findByRole('heading', { name: 'Danh sách sau khi xóa' })).toBeVisible()
  expect(deleteClass).toHaveBeenCalledExactlyOnceWith('one', expect.any(String))
  expect(cancelClassWrite).toHaveBeenCalledExactlyOnceWith(vi.mocked(deleteClass).mock.calls[0][1])
})

it.each([40904, 40903])('chỉ yêu cầu xác nhận vượt sĩ số sau mã nghiệp vụ 40904 (%s)', async code => {
  const actor = userEvent.setup()
  vi.mocked(getClassDetail).mockResolvedValue({ ...info, maxStudents: 60 })
  vi.mocked(listUsers).mockResolvedValue({
    items: [{ id: 'st-3', fullName: 'Trần Cường', email: 'cuong@uit.edu.vn', studentId: '24520003', role: 'ROLE_STUDENT', status: 'ACTIVE' }],
    page: 0, size: 20, totalElements: 1,
  })
  const failure = new AxiosError('Conflict')
  failure.response = { status: 409, data: { code, message: 'Lỗi kiểm tra thành viên.' } } as typeof failure.response
  vi.mocked(addClassMember).mockRejectedValueOnce(failure).mockResolvedValueOnce(undefined)
  renderDetail()

  await actor.click(await screen.findByRole('tab', { name: /Thành viên/i }))
  await actor.click(screen.getByRole('button', { name: 'Thêm sinh viên' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Thêm sinh viên' }))
  await actor.type(dialog.getByRole('combobox', { name: 'Sinh viên' }), '24520003')
  await actor.click(await dialog.findByRole('option', { name: /Trần Cường/ }))
  expect(listUsers).toHaveBeenLastCalledWith({
    q: '24520003', role: 'ROLE_STUDENT', status: 'ACTIVE', page: 0,
  }, expect.any(AbortSignal))
  const submit = dialog.getByRole('button', { name: 'Thêm sinh viên' })
  await actor.click(submit)
  expect(addClassMember).toHaveBeenNthCalledWith(1, 'one', { studentId: 'st-3', allowOverCapacity: false }, expect.any(String))
  await dialog.findByRole('alert')
  const confirmation = dialog.queryByRole('checkbox', { name: 'Cho phép vượt sĩ số tối đa' })
  if (code === 40904) {
    expect(confirmation).toBeInTheDocument()
    expect(submit).toBeDisabled()
    await actor.click(confirmation!)
    await actor.click(submit)
    expect(addClassMember).toHaveBeenNthCalledWith(2, 'one', { studentId: 'st-3', allowOverCapacity: true }, expect.any(String))
    expect(await screen.findByText('Đã thêm sinh viên vào lớp.')).toBeInTheDocument()
    expect(getClassDetail).toHaveBeenCalledTimes(2)
  } else {
    expect(confirmation).not.toBeInTheDocument()
    expect(dialog.getByRole('alert')).toHaveTextContent('Lỗi kiểm tra thành viên.')
  }
})

it('cho chọn vượt sĩ số khi dữ liệu lớp PRIVATE đã đầy và xác nhận gỡ sinh viên', async () => {
  const actor = userEvent.setup()
  vi.mocked(getClassDetail).mockResolvedValue(info)
  renderDetail()

  await actor.click(await screen.findByRole('tab', { name: /Thành viên/i }))
  await actor.click(screen.getByRole('button', { name: 'Thêm sinh viên' }))
  let dialog = within(screen.getByRole('dialog', { name: 'Thêm sinh viên' }))
  expect(dialog.getByRole('checkbox', { name: 'Cho phép vượt sĩ số tối đa' })).not.toBeChecked()
  await actor.click(dialog.getByRole('button', { name: 'Hủy' }))
  await actor.click(within(screen.getByRole('row', { name: /Nguyễn An/ })).getByRole('button', { name: /Xóa khỏi lớp/ }))
  dialog = within(screen.getByRole('dialog', { name: 'Xóa khỏi lớp' }))
  expect(dialog.getByText(/Nguyễn An/)).toBeInTheDocument()
  expect(removeClassMember).not.toHaveBeenCalled()
  await actor.click(dialog.getByRole('button', { name: 'Xác nhận gỡ sinh viên' }))
  expect(removeClassMember).toHaveBeenCalledExactlyOnceWith('one', 'st-1', expect.any(String))
  expect(await screen.findByText('Đã gỡ sinh viên khỏi lớp.')).toBeInTheDocument()
  expect(getClassDetail).toHaveBeenCalledTimes(2)
})

it.each(['ACTIVE', 'ARCHIVED'] as const)('xác nhận xóa lớp trống %s rồi về danh sách', async status => {
  const actor = userEvent.setup()
  vi.mocked(getClassDetail).mockResolvedValue({
    ...info, status, memberCount: 0, members: [], assignmentCount: 0, materialCount: 0, openSessionCount: 0,
  })
  renderDetail()

  await actor.click(await screen.findByRole('button', { name: 'Xóa lớp' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Xóa lớp' }))
  expect(deleteClass).not.toHaveBeenCalled()
  await actor.click(dialog.getByRole('button', { name: 'Xác nhận xóa lớp' }))
  expect(deleteClass).toHaveBeenCalledExactlyOnceWith('one', expect.any(String))
  expect(await screen.findByRole('heading', { name: 'Danh sách sau khi xóa' })).toBeInTheDocument()
})

it('hướng dẫn lưu trữ khi máy chủ từ chối xóa lớp có dữ liệu', async () => {
  const actor = userEvent.setup()
  vi.mocked(getClassDetail).mockResolvedValue(info)
  const failure = new AxiosError('Bad Request')
  failure.response = {
    status: 400, data: { code: 40000, message: 'Không thể xóa lớp đã có dữ liệu học tập. Vui lòng sử dụng tính năng Lưu trữ lớp.' },
  } as typeof failure.response
  vi.mocked(deleteClass).mockRejectedValue(failure)
  renderDetail()

  await actor.click(await screen.findByRole('button', { name: 'Xóa lớp' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Xóa lớp' }))
  await actor.click(dialog.getByRole('button', { name: 'Xác nhận xóa lớp' }))
  expect(await dialog.findByRole('alert')).toHaveTextContent('Vui lòng sử dụng tính năng Lưu trữ lớp')
  await actor.click(dialog.getByRole('button', { name: 'Hủy' }))
  expect(screen.getByRole('button', { name: 'Lưu trữ lớp' })).toBeEnabled()
})

it('tắt sửa lớp và quản lý sinh viên khi lớp đã lưu trữ', async () => {
  const actor = userEvent.setup()
  vi.mocked(getClassDetail).mockResolvedValue({ ...info, status: 'ARCHIVED' })
  renderDetail()

  await actor.click(await screen.findByRole('tab', { name: /Thành viên/i }))
  expect(screen.queryByRole('button', { name: 'Chỉnh sửa lớp' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Thêm sinh viên' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Xóa khỏi lớp/ })).not.toBeInTheDocument()
})

it.each(['Chỉnh sửa lớp', 'Thêm sinh viên'] as const)(
  'giữ đối soát yêu cầu %s khi lớp chuyển sang lưu trữ và sau khi mở lại trang',
  async title => {
    const actor = userEvent.setup()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const course = { ...info, maxStudents: 60 }
    const editing = title === 'Chỉnh sửa lớp'
    const write = editing ? updateClass : addClassMember
    let rejectWrite!: (error: AxiosError) => void
    vi.mocked(updateClass).mockImplementation(() => new Promise((_resolve, reject) => { rejectWrite = reject }))
    vi.mocked(addClassMember).mockImplementation(() => new Promise((_resolve, reject) => { rejectWrite = reject }))
    vi.mocked(getClassDetail).mockResolvedValue(course)
    vi.mocked(listUsers).mockResolvedValue({
      items: [{ id: 'st-3', fullName: 'Trần Cường', email: 'cuong@uit.edu.vn', role: 'ROLE_STUDENT', status: 'ACTIVE' }],
      page: 0, size: 20, totalElements: 1,
    })
    vi.spyOn(api, 'request').mockResolvedValue({ data: { success: true, data: [] } })
    vi.mocked(cancelClassWrite).mockResolvedValue('CANCELLED')
    const first = renderDetail('/classes/one', client)

    if (!editing) await actor.click(await screen.findByRole('tab', { name: /Thành viên/ }))
    await actor.click(await screen.findByRole('button', { name: title }))
    const dialog = within(screen.getByRole('dialog', { name: title }))
    if (!editing) {
      await actor.type(dialog.getByRole('combobox', { name: 'Sinh viên' }), 'Cường')
      await actor.click(await dialog.findByRole('option', { name: /Trần Cường/ }))
    }
    const submitLabel = editing ? 'Lưu thay đổi' : 'Thêm sinh viên'
    await actor.click(dialog.getByRole('button', { name: submitLabel }))
    await waitFor(() => expect(write).toHaveBeenCalledTimes(1))

    vi.mocked(getClassDetail).mockResolvedValue({ ...course, status: 'ARCHIVED' })
    await act(() => client.refetchQueries({ queryKey: ['class', 'one'], exact: true }))
    await screen.findByText('Đã lưu trữ')
    await act(async () => rejectWrite(new AxiosError('Timeout')))
    expect(await screen.findByRole('button', { name: 'Tải lại dữ liệu' })).toBeVisible()
    first.unmount()

    renderDetail('/classes/one', client)
    const reopened = within(await screen.findByRole('dialog', { name: title }))
    expect(reopened.queryByRole('button', { name: submitLabel })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Khôi phục lớp' })).toBeDisabled()
    await actor.click(reopened.getByRole('button', { name: 'Tải lại dữ liệu' }))
    expect(await reopened.findByRole('status')).toBeVisible()
    await actor.click(reopened.getByRole('button', { name: 'Hủy yêu cầu chưa xác nhận' }))
    expect(await screen.findByText('Đã hủy yêu cầu trước đó.')).toBeVisible()
    expect(cancelClassWrite).toHaveBeenCalledExactlyOnceWith(vi.mocked(write).mock.calls[0][2])
    expect(write).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Khôi phục lớp' })).toBeEnabled())
  },
)

it('giữ bộ lọc của danh sách và dùng kỳ hiện tại của lớp khi chuyển sang báo cáo', async () => {
  const actor = userEvent.setup()
  vi.mocked(getClassDetail).mockResolvedValue({ ...info, semesterId: SECOND_SEMESTER_ID })
  renderDetail(`/classes/one?semesterId=${FIRST_SEMESTER_ID}`)

  expect(await screen.findByRole('link', { name: /điểm danh của lớp/i })).toHaveAttribute(
    'href', `/attendance?classId=one&semesterId=${SECOND_SEMESTER_ID}`,
  )
  expect(screen.getByRole('link', { name: /danh sách lớp học/i })).toHaveAttribute(
    'href', `/classes?semesterId=${FIRST_SEMESTER_ID}`,
  )
  await actor.click(screen.getByRole('tab', { name: /Lịch học & Học vụ/i }))
  expect(screen.getByRole('link', { name: /Bài tập của lớp/i })).toHaveAttribute(
    'href', `/academics?tab=assignments&classId=one&semesterId=${SECOND_SEMESTER_ID}`,
  )
})

it('chỉ cho gửi lại yêu cầu khôi phục sau khi chọn giảng viên đang hoạt động', async () => {
  const actor = userEvent.setup()
  const archived = { ...info, status: 'ARCHIVED' } as const
  vi.mocked(getClassDetail).mockResolvedValue(archived)
  const failure = new AxiosError('Conflict')
  failure.response = { status: 409, data: { code: 40918 } } as typeof failure.response
  vi.mocked(restoreClass).mockRejectedValueOnce(failure).mockImplementationOnce(async () => {
    const restored = { ...info, lecturerId: 'lecturer-new' }
    vi.mocked(getClassDetail).mockResolvedValue(restored)
    return restored
  })
  const lecturer = { id: 'lecturer-new', role: 'ROLE_LECTURER', fullName: 'Mai Lan',
    email: 'mai@example.test', status: 'ACTIVE' } as const
  vi.mocked(listUsers).mockResolvedValue({
    page: 0, size: 20, totalElements: 2, items: [lecturer, { ...lecturer, id: 'locked', status: 'LOCKED' }],
  })
  renderDetail()
  await actor.click(await screen.findByRole('button', { name: 'Khôi phục lớp' }))
  await actor.click(screen.getByRole('button', { name: 'Xác nhận khôi phục' }))
  const picker = await screen.findByRole('combobox', { name: 'Giảng viên phụ trách' })
  const confirm = screen.getByRole('button', { name: 'Xác nhận khôi phục' })
  expect(confirm).toBeDisabled()
  await actor.type(picker, 'Mai')
  await actor.click(await screen.findByRole('option', { name: /Mai Lan/ }))
  await actor.click(confirm)
  expect(await screen.findByText('Đã khôi phục lớp học.')).toBeInTheDocument()
  const [first, second] = vi.mocked(restoreClass).mock.calls
  expect(first).toEqual(['one', expect.any(String)])
  expect(second).toEqual(['one', expect.any(String), 'lecturer-new'])
  expect(first[1]).not.toBe(second[1])
})

it('cho tra cứu lịch ngoại lệ và lọc, phân trang điểm đã công bố của lớp lưu trữ', async () => {
  const actor = userEvent.setup()
  vi.mocked(getClassDetail).mockResolvedValue({ ...info, status: 'ARCHIVED' })
  const visited: Array<{ url?: string; params: unknown }> = []
  vi.spyOn(api, 'request').mockImplementation(async config => {
    const params = config.params as { page: number; q?: string }
    visited.push({ url: config.url, params })
    if (config.url?.endsWith('/schedule-exceptions')) {
      const { page } = params
      return { data: { success: true, data: { page, size: 1, totalElements: 2, items: [{
        id: 'exception-' + page, originalDate: '2026-12-10', occurrenceDate: page ? null : '2026-12-12',
        exceptionType: page ? 'CANCELLED' : 'MAKEUP', room: 'B3.14',
        startTime: '08:00:00', endTime: '09:30:00', reason: 'Thông tin buổi học',
      }] } } }
    }
    const { page, q } = params
    return { data: { success: true, data: { page, size: 1, totalElements: q ? 2 : 1, items: [{
      assignmentId: 'a1', assignmentTitle: 'Bài thực hành', studentId: 'student-' + page, studentCode: '24667788',
      fullName: page ? 'Trần Bình' : 'Nguyễn An', score: page ? 8.5 : 0,
      feedback: 'Nhận xét đã công bố', submittedAt: '2026-12-09T10:00:00Z',
    }] } } }
  })

  renderDetail()
  await actor.click(await screen.findByRole('tab', { name: /Lịch học & Học vụ/i }))
  const schedules = within(screen.getByRole('region', { name: 'Lịch ngoại lệ đã công bố' }))
  const grades = within(screen.getByRole('region', { name: 'Điểm đã công bố' }))
  expect(await schedules.findByText('Học bù')).toBeInTheDocument()
  expect(schedules.getByText('12/12/2026')).toBeInTheDocument()
  await actor.click(schedules.getByRole('button', { name: 'Trang sau' }))
  expect(await schedules.findByText('Nghỉ học')).toBeInTheDocument()

  expect(await grades.findByText('Nguyễn An')).toBeInTheDocument()
  expect(grades.getByText('0')).toBeInTheDocument()
  await actor.type(grades.getByLabelText('Tìm theo tên hoặc MSSV'), '24667788')
  await actor.click(grades.getByRole('button', { name: 'Tìm kiếm' }))
  await actor.click(await grades.findByRole('button', { name: 'Trang sau' }))
  expect(await grades.findByText('Trần Bình')).toBeInTheDocument()
  expect(grades.getByText('Nhận xét đã công bố')).toBeInTheDocument()
  expect(grades.getByText('09/12/2026 17:00')).toBeInTheDocument()
  expect(grades.queryByRole('button', { name: /chấm|sửa|xóa/i })).not.toBeInTheDocument()
  expect(visited).toContainEqual({ url: '/admin/classes/one/schedule-exceptions', params: { page: 1 } })
  expect(visited).toContainEqual({ url: '/admin/classes/one/published-grades', params: { page: 1, q: '24667788' } })
})
