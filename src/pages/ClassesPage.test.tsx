import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError } from 'axios'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { api } from '../services/api'
import { cancelClassWrite, createClass, listClasses } from '../services/classService'
import { downloadAdminCsv } from '../services/exportService'
import { setSession } from '../services/session'
import { listUsers } from '../services/userService'
import { FIRST_SEMESTER_ID, semesterFixture } from '../test/semesterFixtures'
import { ClassesPage } from './ClassesPage'

vi.mock(import('../services/semesterService'), async importOriginal => {
  const original = await importOriginal()
  return {
    ...original,
    listSemesters: (...args: Parameters<typeof original.listSemesters>) => args[0]?.selectableOnly
      ? original.listSemesters(...args)
      : Promise.resolve([semesterFixture(FIRST_SEMESTER_ID, '2026-2027 HK1')]),
  }
})

vi.mock('../services/classService', () => ({
  cancelClassWrite: vi.fn(),
  createClass: vi.fn(),
  listClasses: vi.fn(),
}))

vi.mock('../services/userService', () => ({ listUsers: vi.fn() }))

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
        semesterId: 'current-term',
        lecturerId: 'lecturer-1',
        room: null,
        maxStudents: 60,
        effectiveVisibility: 'PRIVATE',
        visibilityOverride: 'AUTO',
        enrollmentOpenAt: null,
        enrollmentCloseAt: null,
        inheritsSemesterWindow: true,
      },
    ],
  })
  vi.mocked(downloadAdminCsv).mockResolvedValue('uniclass-classes-20261130-2100.csv')
})

afterEach(() => {
  vi.restoreAllMocks()
  setSession(null)
})

function ClassesLocation() {
  return <div data-testid="classes-location">{useLocation().search}</div>
}

function renderClasses(entry = '/classes') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[entry]}>
        <ClassesLocation />
        <Routes>
          <Route path="/classes" element={<ClassesPage />} />
          <Route path="/classes/:id" element={<div>Chi tiết lớp</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

it('xuất CSV danh sách lớp học theo bộ lọc tìm kiếm, học kỳ và trạng thái', async () => {
  const actor = userEvent.setup()
  renderClasses()
  expect(await screen.findByText('NT118')).toBeInTheDocument()

  await actor.type(screen.getByLabelText('Tìm lớp'), 'NT118')
  await actor.click(screen.getByRole('button', { name: 'Tìm kiếm' }))
  await actor.click(screen.getByRole('combobox', { name: 'Học kỳ' }))
  await actor.click(screen.getByRole('option', { name: '2026-2027 HK1' }))
  await actor.click(screen.getByRole('combobox', { name: 'Trạng thái' }))
  await actor.click(screen.getByRole('option', { name: 'Đang hoạt động' }))

  await actor.click(screen.getByRole('button', { name: /Xuất CSV/i }))
  expect(listClasses).toHaveBeenCalledWith(
    { q: 'NT118', semesterId: FIRST_SEMESTER_ID, status: 'ACTIVE', page: 0 },
    expect.any(AbortSignal),
  )
  expect(screen.getByTestId('classes-location')).toHaveTextContent(`semesterId=${FIRST_SEMESTER_ID}`)
  expect(downloadAdminCsv).toHaveBeenCalledWith({
    url: '/admin/exports/classes',
    params: { q: 'NT118', semesterId: FIRST_SEMESTER_ID, status: 'ACTIVE' },
    fallbackFileName: 'uniclass-classes.csv',
  })
  expect(await screen.findByRole('status')).toHaveTextContent('uniclass-classes-20261130-2100.csv')
})

it.each([false, true])('tạo lớp trong kỳ mặc định với tùy chỉnh giờ đăng ký = %s', async custom => {
  const actor = userEvent.setup()
  const semesterRequest = vi.spyOn(api, 'request').mockResolvedValue({
    data: {
      success: true,
      data: [
        { id: 'upcoming-term', name: 'Kỳ tiếp theo', defaultSelected: false },
        {
          id: 'current-term', name: '2026-2027 HK1', defaultSelected: true,
          enrollmentOpenAt: '2026-08-01T01:00:00Z', enrollmentCloseAt: '2026-09-01T10:00:00Z',
          autoArchiveAt: '2026-12-31T17:00:00Z',
        },
      ],
    },
  })
  vi.mocked(listUsers).mockResolvedValue({
    items: [{ id: 'lecturer-1', fullName: 'Minh An', email: 'minh@uit.edu.vn', role: 'ROLE_LECTURER', status: 'ACTIVE' }],
    page: 0, size: 20, totalElements: 1,
  })
  renderClasses()

  expect(await screen.findByText('45/60')).toBeInTheDocument()
  expect(screen.getByText('Riêng tư')).toBeInTheDocument()
  await actor.click(screen.getByRole('button', { name: 'Tạo lớp học' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Tạo lớp học' }))
  await dialog.findByRole('option', { name: '2026-2027 HK1' })
  expect(dialog.getByRole('combobox', { name: 'Học kỳ' })).toHaveValue('current-term')
  expect(dialog.getByRole('spinbutton', { name: 'Sĩ số tối đa' })).toHaveValue(60)
  expect(dialog.getByText(/08:00.*01\/08\/2026|01\/08\/2026.*08:00/)).toBeInTheDocument()
  expect(dialog.getByText(/17:00.*01\/09\/2026|01\/09\/2026.*17:00/)).toBeInTheDocument()
  expect(semesterRequest).toHaveBeenCalledWith(expect.objectContaining({
    url: '/admin/semesters',
    params: expect.objectContaining({ selectableOnly: true }),
  }))

  const lecturer = dialog.getByRole('combobox', { name: 'Giảng viên phụ trách' })
  await actor.type(lecturer, 'minh@uit.edu.vn')
  await dialog.findByRole('option', { name: /Minh An/ })
  expect(listUsers).toHaveBeenLastCalledWith({
    q: 'minh@uit.edu.vn', role: 'ROLE_LECTURER', status: 'ACTIVE', page: 0,
  }, expect.any(AbortSignal))
  await actor.keyboard('{ArrowDown}{Enter}')
  expect(lecturer).toHaveValue('Minh An')
  await actor.type(dialog.getByLabelText('Mã lớp'), 'NT119')
  await actor.type(dialog.getByLabelText('Tên môn học'), 'Lập trình Web')
  await actor.type(dialog.getByLabelText('Phòng học'), 'B205')
  if (custom) {
    await actor.click(dialog.getByLabelText('Tùy chỉnh cho lớp này'))
    fireEvent.change(dialog.getByLabelText('Giờ mở đăng ký'), { target: { value: '2026-08-08T08:30' } })
    fireEvent.change(dialog.getByLabelText('Giờ đóng đăng ký'), { target: { value: '2026-08-08T08:00' } })
    await actor.click(dialog.getByRole('button', { name: 'Tạo lớp học' }))
    expect(await dialog.findByRole('alert')).toHaveTextContent('Giờ mở đăng ký phải trước giờ đóng')
    expect(createClass).not.toHaveBeenCalled()
    fireEvent.change(dialog.getByLabelText('Giờ đóng đăng ký'), { target: { value: '2026-08-10T17:00' } })
    await actor.selectOptions(dialog.getByRole('combobox', { name: 'Chế độ đăng ký' }), 'FORCE_PRIVATE')
  }
  await actor.click(dialog.getByRole('button', { name: 'Tạo lớp học' }))
  expect(createClass).toHaveBeenCalledExactlyOnceWith({
    code: 'NT119',
    name: 'Lập trình Web',
    room: 'B205',
    semesterId: 'current-term',
    lecturerId: 'lecturer-1',
    maxStudents: 60,
    enrollmentOpenAt: custom ? '2026-08-08T01:30:00.000Z' : null,
    enrollmentCloseAt: custom ? '2026-08-10T10:00:00.000Z' : null,
    visibilityOverride: custom ? 'FORCE_PRIVATE' : 'AUTO',
  }, expect.any(String))
  expect(await screen.findByText('Đã tạo lớp học.')).toBeInTheDocument()
  expect(listClasses).toHaveBeenCalledTimes(2)
})

it('khóa tạo lớp sau mất phản hồi cho đến khi máy chủ hủy yêu cầu gốc', async () => {
  const actor = userEvent.setup()
  const page = await listClasses({ q: '', semester: '', page: 0, status: '' })
  vi.mocked(listClasses).mockClear()
  vi.spyOn(api, 'request').mockResolvedValue({
    data: { success: true, data: [{ id: 'current-term', name: 'HK1', defaultSelected: true }] },
  })
  vi.mocked(listUsers).mockResolvedValue({
    items: [{ id: 'lecturer-1', fullName: 'Minh An', email: 'minh@uit.edu.vn', role: 'ROLE_LECTURER', status: 'ACTIVE' }],
    page: 0, size: 20, totalElements: 1,
  })
  vi.mocked(createClass).mockRejectedValue(new AxiosError('Timeout'))
  let lookups = 0
  vi.mocked(listClasses).mockImplementation(async filters => {
    if (filters.q !== 'NT119') return page
    if (++lookups === 1) throw new Error('Đọc lớp tạm thời thất bại.')
    if (lookups === 2) return page
    return {
      ...page,
      items: [{ ...page.items[0], code: 'NT119', name: 'Lập trình Web', maxStudents: 60 }],
    }
  })
  vi.mocked(cancelClassWrite)
    .mockRejectedValueOnce(new Error('Chưa thể xác nhận hủy yêu cầu.'))
    .mockResolvedValueOnce('CANCELLED')
  renderClasses()

  async function openForm() {
    await actor.click(screen.getByRole('button', { name: 'Tạo lớp học' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Tạo lớp học' }))
    await dialog.findByRole('option', { name: 'HK1' })
    await actor.type(dialog.getByRole('combobox', { name: 'Giảng viên phụ trách' }), 'minh')
    await actor.click(await dialog.findByRole('option', { name: /Minh An/ }))
    await actor.type(dialog.getByLabelText('Mã lớp'), 'NT119')
    await actor.type(dialog.getByLabelText('Tên môn học'), 'Lập trình Web')
    return dialog
  }

  const dialog = await openForm()
  await actor.click(dialog.getByRole('button', { name: 'Tạo lớp học' }))
  const refresh = await dialog.findByRole('button', { name: 'Tải lại dữ liệu' })
  expect(dialog.getByRole('button', { name: 'Hủy' })).toBeDisabled()
  await actor.click(refresh)
  expect(await dialog.findByText(/Đọc lớp tạm thời thất bại/)).toBeInTheDocument()
  expect(dialog.queryByRole('button', { name: 'Tạo lớp học' })).not.toBeInTheDocument()
  expect(listClasses).toHaveBeenCalledWith({
    q: 'NT119', semesterId: 'current-term', page: 0, status: '',
  }, expect.any(AbortSignal))
  await actor.click(refresh)
  expect(await dialog.findByText(/Chưa tìm thấy lớp NT119/)).toBeVisible()
  expect(dialog.queryByRole('button', { name: 'Tạo lớp học' })).not.toBeInTheDocument()
  await actor.click(refresh)
  expect(await dialog.findByText(/Tìm thấy lớp NT119 có cấu hình vừa gửi/)).toBeInTheDocument()
  expect(dialog.queryByRole('button', { name: 'Tạo lớp học' })).not.toBeInTheDocument()

  const cancel = dialog.getByRole('button', { name: 'Hủy yêu cầu chưa xác nhận' })
  await actor.click(cancel)
  expect(await dialog.findByText('Chưa thể xác nhận hủy yêu cầu.')).toBeVisible()
  expect(dialog.queryByRole('button', { name: 'Tạo lớp học' })).not.toBeInTheDocument()
  await actor.click(cancel)
  expect(await screen.findByText('Đã hủy yêu cầu trước đó.')).toBeVisible()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

  const key = vi.mocked(createClass).mock.calls[0][1]
  expect(key).toMatch(/^[0-9a-f-]{36}$/)
  expect(cancelClassWrite).toHaveBeenNthCalledWith(1, key)
  expect(cancelClassWrite).toHaveBeenNthCalledWith(2, key)
  expect(createClass).toHaveBeenCalledTimes(1)

  vi.mocked(createClass).mockResolvedValueOnce(page.items[0])
  const freshForm = await openForm()
  await actor.click(freshForm.getByRole('button', { name: 'Tạo lớp học' }))
  expect(await screen.findByText('Đã tạo lớp học.')).toBeVisible()
  const freshKey = vi.mocked(createClass).mock.calls[1][1]
  expect(freshKey).toMatch(/^[0-9a-f-]{36}$/)
  expect(freshKey).not.toBe(key)
})

it('chặn danh sách và CSV khi tên kỳ cũ không khớp cho đến khi chọn lại', async () => {
  const actor = userEvent.setup()
  renderClasses('/classes?semester=Kỳ+không+còn')
  expect(await screen.findByText(/Vui lòng chọn lại học kỳ/)).toBeInTheDocument()
  expect(listClasses).not.toHaveBeenCalled()
  expect(screen.getByRole('button', { name: /Xuất CSV/i })).toBeDisabled()
  await actor.click(screen.getByRole('button', { name: /Xuất CSV/i }))
  expect(downloadAdminCsv).not.toHaveBeenCalled()

  await actor.click(screen.getByRole('combobox', { name: 'Học kỳ' }))
  await actor.click(screen.getByRole('option', { name: 'Tất cả học kỳ' }))
  await waitFor(() => expect(listClasses).toHaveBeenCalledWith(
    { q: '', semesterId: undefined, status: '', page: 0 },
    expect.any(AbortSignal),
  ))
  expect(screen.getByTestId('classes-location')).toBeEmptyDOMElement()
})
