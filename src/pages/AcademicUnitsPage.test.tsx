import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { createAcademicUnit, listAcademicUnits, setUnitArchived, updateAcademicUnit } from '../services/academicUnitService'
import { AcademicUnitsPage } from './AcademicUnitsPage'

vi.mock('../services/academicUnitService', () => ({
  createAcademicUnit: vi.fn(), listAcademicUnits: vi.fn(), setUnitArchived: vi.fn(), updateAcademicUnit: vi.fn(),
}))

const item = { key: 'major1', code: '24', role: 'ROLE_STUDENT', name: 'Ngành mới', facultyName: 'Khoa mẫu',
  educationProgram: 'Đại học chính quy', lifecycleStatus: 'ACTIVE' } as const
const page = { page: 0, size: 20, totalElements: 1, items: [item] }

beforeEach(() => { vi.resetAllMocks(); vi.mocked(listAcademicUnits).mockResolvedValue(page) })

it('thêm, sửa và ngừng/khôi phục danh mục mà vẫn giữ nguyên mã', async () => {
  const actor = userEvent.setup()
  const query = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  vi.mocked(createAcademicUnit).mockResolvedValue(item)
  vi.mocked(updateAcademicUnit).mockResolvedValue({ ...item, name: 'Ngành sửa' })
  vi.mocked(setUnitArchived).mockImplementation(async (_key, archive) => {
    const updated = { ...item, lifecycleStatus: archive ? 'ARCHIVED' : 'ACTIVE' } as const
    vi.mocked(listAcademicUnits).mockResolvedValue({ ...page, items: [updated] })
    return updated
  })
  render(<QueryClientProvider client={query}><AcademicUnitsPage /></QueryClientProvider>)
  await actor.click(screen.getByRole('button', { name: 'Thêm danh mục' }))
  let dialog = screen.getByRole('dialog')
  await actor.type(within(dialog).getByLabelText('Tên ngành'), 'Ngành mới')
  await actor.type(within(dialog).getByLabelText('Khoa phụ trách'), 'Khoa mẫu')
  const program = within(dialog).getByRole('combobox', { name: 'Hệ đào tạo' })
  expect(within(dialog).getByRole('button', { name: 'Lưu danh mục' })).toBeDisabled()
  await actor.click(program)
  expect(within(dialog).getByRole('listbox', { name: 'Hệ đào tạo' })).toBeInTheDocument()
  await actor.keyboard('{Escape}')
  expect(within(dialog).queryByRole('listbox')).not.toBeInTheDocument()
  await actor.click(program)
  await actor.click(within(dialog).getByRole('option', { name: 'Đại học chính quy' }))
  await actor.click(within(dialog).getByRole('button', { name: 'Lưu danh mục' }))
  expect(createAcademicUnit).toHaveBeenCalledExactlyOnceWith({
    name: 'Ngành mới', role: 'ROLE_STUDENT', facultyName: 'Khoa mẫu', educationProgram: 'Đại học chính quy',
  })
  await actor.click(await screen.findByRole('button', { name: 'Sửa' }))
  dialog = screen.getByRole('dialog')
  expect(within(dialog).queryByRole('textbox', { name: 'Mã' })).not.toBeInTheDocument()
  expect(within(dialog).getByRole('combobox', { name: 'Hệ đào tạo' })).toHaveTextContent('Đại học chính quy')
  await actor.clear(within(dialog).getByLabelText('Tên ngành'))
  await actor.type(within(dialog).getByLabelText('Tên ngành'), 'Ngành sửa')
  await actor.click(within(dialog).getByRole('button', { name: 'Lưu danh mục' }))
  expect(updateAcademicUnit).toHaveBeenCalledExactlyOnceWith('major1', { name: 'Ngành sửa' })
  await actor.click(await screen.findByRole('button', { name: 'Ngừng sử dụng' }))
  await actor.click(screen.getByRole('button', { name: 'Xác nhận ngừng sử dụng' }))
  await actor.click(await screen.findByRole('button', { name: 'Khôi phục' }))
  await actor.click(screen.getByRole('button', { name: 'Xác nhận khôi phục' }))
  expect(vi.mocked(setUnitArchived).mock.calls).toEqual([['major1', true], ['major1', false]])
  expect(screen.getByText('24')).toBeInTheDocument()
})

it('dùng dropdown chung để lọc danh mục và đổi loại trong form', async () => {
  const actor = userEvent.setup()
  const query = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={query}><AcademicUnitsPage /></QueryClientProvider>)

  await actor.click(screen.getByRole('combobox', { name: 'Vai trò' }))
  await actor.click(screen.getByRole('option', { name: 'Giảng viên' }))
  await actor.click(screen.getByRole('combobox', { name: 'Trạng thái' }))
  await actor.keyboard('{End}{Enter}')
  await waitFor(() => expect(listAcademicUnits).toHaveBeenLastCalledWith(
    { role: 'ROLE_LECTURER', lifecycleStatus: 'ARCHIVED', page: 0 }, expect.anything(),
  ))

  await actor.click(screen.getByRole('button', { name: 'Thêm danh mục' }))
  const dialog = within(screen.getByRole('dialog'))
  await actor.click(dialog.getByRole('combobox', { name: 'Loại danh mục' }))
  await actor.click(dialog.getByRole('option', { name: 'Khoa hoặc bộ môn giảng viên' }))
  expect(dialog.queryByRole('combobox', { name: 'Hệ đào tạo' })).not.toBeInTheDocument()
  expect(dialog.getByLabelText('Tên khoa hoặc bộ môn')).toBeInTheDocument()
})
